import { Pool } from 'pg';
import type { DbAdapter, QueryFilter, QueryRequest, QueryResponse } from '../types';
import {
  assertIdentifier,
  formatQueryResult,
  parseOrExpression,
  parseSelectColumns,
} from '../query-utils';
import { STANDALONE_POSTGRES_STATEMENTS } from '../schema-sql';

const poolCache = new Map<string, Pool>();

function getPool(uri: string): Pool {
  let pool = poolCache.get(uri);
  if (!pool) {
    pool = new Pool({
      connectionString: uri,
      max: 10,
      ssl: uri.includes('localhost') || uri.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false },
    });
    poolCache.set(uri, pool);
  }
  return pool;
}

function buildWhereClause(
  filters: QueryFilter[] = [],
  startIndex = 1
): { sql: string; values: unknown[]; nextIndex: number } {
  if (filters.length === 0) return { sql: '', values: [], nextIndex: startIndex };

  const clauses: string[] = [];
  const values: unknown[] = [];
  let idx = startIndex;

  for (const f of filters) {
    if (f.op === 'or' && f.rawOr) {
      const parts = parseOrExpression(f.rawOr);
      if (parts.length > 0) {
        const sub: string[] = [];
        for (const p of parts) {
          const col = `"${assertIdentifier(p.column)}"`;
          if (p.op === 'eq') {
            sub.push(`${col} = $${idx++}`);
            values.push(p.value);
          } else if (p.op === 'ilike') {
            sub.push(`${col}::text ILIKE $${idx++}`);
            values.push(p.value);
          }
        }
        if (sub.length > 0) clauses.push(`(${sub.join(' OR ')})`);
      }
      continue;
    }

    if (!f.column) continue;
    const col = `"${assertIdentifier(f.column)}"`;
    switch (f.op) {
      case 'eq':
        clauses.push(`${col} = $${idx++}`);
        values.push(f.value);
        break;
      case 'neq':
        clauses.push(`${col} <> $${idx++}`);
        values.push(f.value);
        break;
      case 'gt':
        clauses.push(`${col} > $${idx++}`);
        values.push(f.value);
        break;
      case 'gte':
        clauses.push(`${col} >= $${idx++}`);
        values.push(f.value);
        break;
      case 'lt':
        clauses.push(`${col} < $${idx++}`);
        values.push(f.value);
        break;
      case 'lte':
        clauses.push(`${col} <= $${idx++}`);
        values.push(f.value);
        break;
      case 'ilike':
        clauses.push(`${col}::text ILIKE $${idx++}`);
        values.push(String(f.value ?? ''));
        break;
      case 'like':
        clauses.push(`${col}::text LIKE $${idx++}`);
        values.push(String(f.value ?? ''));
        break;
      case 'in': {
        const arr = Array.isArray(f.value) ? f.value : [];
        if (arr.length === 0) {
          clauses.push('FALSE');
        } else {
          clauses.push(`${col} = ANY($${idx++})`);
          values.push(arr);
        }
        break;
      }
      case 'is':
        if (f.value === null) clauses.push(`${col} IS NULL`);
        else {
          clauses.push(`${col} IS NOT DISTINCT FROM $${idx++}`);
          values.push(f.value);
        }
        break;
      case 'not_is':
        if (f.value === null) clauses.push(`${col} IS NOT NULL`);
        else {
          clauses.push(`${col} IS DISTINCT FROM $${idx++}`);
          values.push(f.value);
        }
        break;
    }
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    values,
    nextIndex: idx,
  };
}

export class PostgresAdapter implements DbAdapter {
  readonly engine = 'postgres' as const;
  private readonly uri: string;

  constructor(uri: string) {
    this.uri = uri;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const pool = getPool(this.uri);
      await pool.query('SELECT 1');
      return { ok: true, message: 'PostgreSQL connection verified.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'PostgreSQL connection failed' };
    }
  }

  async initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }> {
    const pool = getPool(this.uri);
    for (const stmt of STANDALONE_POSTGRES_STATEMENTS) {
      await pool.query(stmt);
    }
    return {
      ok: true,
      tablesInitialized: STANDALONE_POSTGRES_STATEMENTS.length,
      message: 'PostgreSQL CRM schema initialized.',
    };
  }

  async execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>> {
    try {
      const pool = getPool(this.uri);
      const table = `"${assertIdentifier(req.table)}"`;

      if (req.action === 'select') {
        const { baseColumns, relations } = parseSelectColumns(req.columns);
        const colSql = baseColumns.includes('*')
          ? '*'
          : baseColumns.map((c) => `"${assertIdentifier(c)}"`).join(', ');

        const where = buildWhereClause(req.filters, 1);
        const orderSql =
          req.order && req.order.length > 0
            ? `ORDER BY ${req.order
                .map((o) => `"${assertIdentifier(o.column)}" ${o.ascending ? 'ASC' : 'DESC'}`)
                .join(', ')}`
            : '';

        let limitSql = '';
        if (req.range) {
          const take = Math.max(1, req.range.to - req.range.from + 1);
          limitSql = `LIMIT ${take} OFFSET ${Math.max(0, req.range.from)}`;
        } else if (req.limit) {
          limitSql = `LIMIT ${Math.max(1, req.limit)}`;
        }

        let totalCount: number | null = null;
        if (req.count) {
          const countRes = await pool.query(
            `SELECT COUNT(*)::int AS cnt FROM ${table} ${where.sql}`,
            where.values
          );
          totalCount = Number(countRes.rows[0]?.cnt ?? 0);
        }

        if (req.head) {
          return formatQueryResult<T>([], req, totalCount);
        }

        const res = await pool.query(
          `SELECT ${colSql} FROM ${table} ${where.sql} ${orderSql} ${limitSql}`,
          where.values
        );
        const rows = res.rows as Array<Record<string, unknown>>;

        // Hydrate requested relations (e.g. team:teams(allowed_modules))
        for (const rel of relations) {
          const fkCol = `${rel.alias}_id`;
          const targetTbl = `"${assertIdentifier(rel.targetTable)}"`;
          const relCols = rel.fields.includes('*')
            ? '*'
            : Array.from(new Set(['id', ...rel.fields]))
                .map((f) => `"${assertIdentifier(f)}"`)
                .join(', ');

          const ids = Array.from(
            new Set(rows.map((r) => r[fkCol]).filter((v): v is string => typeof v === 'string'))
          );
          if (ids.length === 0) {
            for (const r of rows) r[rel.alias] = null;
            continue;
          }
          const relRes = await pool.query(`SELECT ${relCols} FROM ${targetTbl} WHERE id = ANY($1)`, [
            ids,
          ]);
          const map = new Map(relRes.rows.map((rr) => [String(rr.id), rr]));
          for (const r of rows) {
            r[rel.alias] = r[fkCol] ? map.get(String(r[fkCol])) ?? null : null;
          }
        }

        return formatQueryResult<T>(rows as T[], req, totalCount ?? rows.length);
      }

      if (req.action === 'insert' || req.action === 'upsert') {
        const items = Array.isArray(req.data) ? req.data : req.data ? [req.data] : [];
        if (items.length === 0) return formatQueryResult<T>([], req, 0);

        const inserted: Array<Record<string, unknown>> = [];
        for (const item of items) {
          const entries = Object.entries(item).filter(([, v]) => v !== undefined);
          const cols = entries.map(([k]) => `"${assertIdentifier(k)}"`);
          const vals = entries.map(([, v]) =>
            v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v
          );
          const placeholders = vals.map((_, i) => `$${i + 1}`);

          let conflictSql = '';
          if (req.action === 'upsert') {
            const conflictCol = `"${assertIdentifier(req.onConflict || 'id')}"`;
            const updates = entries
              .filter(([k]) => k !== (req.onConflict || 'id'))
              .map(([k]) => `"${assertIdentifier(k)}" = EXCLUDED."${assertIdentifier(k)}"`);
            conflictSql =
              updates.length > 0
                ? `ON CONFLICT (${conflictCol}) DO UPDATE SET ${updates.join(', ')}`
                : `ON CONFLICT (${conflictCol}) DO NOTHING`;
          }

          const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders.join(
            ', '
          )}) ${conflictSql} RETURNING *`;
          const res = await pool.query(sql, vals);
          if (res.rows[0]) inserted.push(res.rows[0]);
        }

        return formatQueryResult<T>(inserted as T[], req, inserted.length);
      }

      if (req.action === 'update') {
        const patch = (Array.isArray(req.data) ? req.data[0] : req.data) || {};
        const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
        if (entries.length === 0) return formatQueryResult<T>([], req, 0);

        const setParts = entries.map(([k], i) => `"${assertIdentifier(k)}" = $${i + 1}`);
        const setVals = entries.map(([, v]) =>
          v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v
        );
        const where = buildWhereClause(req.filters, entries.length + 1);
        const sql = `UPDATE ${table} SET ${setParts.join(', ')} ${where.sql} RETURNING *`;
        const res = await pool.query(sql, [...setVals, ...where.values]);
        return formatQueryResult<T>(res.rows as T[], req, res.rowCount);
      }

      if (req.action === 'delete') {
        const where = buildWhereClause(req.filters, 1);
        const sql = `DELETE FROM ${table} ${where.sql} RETURNING *`;
        const res = await pool.query(sql, where.values);
        return formatQueryResult<T>(res.rows as T[], req, res.rowCount);
      }

      return { data: null, error: { message: 'Unsupported action' } };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'PostgreSQL query error' },
      };
    }
  }
}
