import crypto from 'node:crypto';
import mysql from 'mysql2/promise';
import type { DbAdapter, QueryFilter, QueryRequest, QueryResponse } from '../types';
import {
  assertIdentifier,
  formatQueryResult,
  parseOrExpression,
  parseSelectColumns,
} from '../query-utils';
import { STANDALONE_MARIADB_STATEMENTS } from '../schema-sql';

const poolCache = new Map<string, mysql.Pool>();

function getPool(uri: string): mysql.Pool {
  let pool = poolCache.get(uri);
  if (!pool) {
    pool = mysql.createPool({
      uri,
      connectionLimit: 10,
      waitForConnections: true,
    });
    poolCache.set(uri, pool);
  }
  return pool;
}

function normalizeMysqlValue(v: unknown): unknown {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v;
}

function buildWhereClause(filters: QueryFilter[] = []): { sql: string; values: unknown[] } {
  if (filters.length === 0) return { sql: '', values: [] };
  const clauses: string[] = [];
  const values: unknown[] = [];

  for (const f of filters) {
    if (f.op === 'or' && f.rawOr) {
      const parts = parseOrExpression(f.rawOr);
      const sub: string[] = [];
      for (const p of parts) {
        const col = `\`${assertIdentifier(p.column)}\``;
        if (p.op === 'eq') {
          sub.push(`${col} = ?`);
          values.push(p.value);
        } else if (p.op === 'ilike') {
          sub.push(`LOWER(CAST(${col} AS CHAR)) LIKE LOWER(?)`);
          values.push(p.value);
        }
      }
      if (sub.length > 0) clauses.push(`(${sub.join(' OR ')})`);
      continue;
    }

    if (!f.column) continue;
    const col = `\`${assertIdentifier(f.column)}\``;
    switch (f.op) {
      case 'eq':
        clauses.push(`${col} = ?`);
        values.push(normalizeMysqlValue(f.value));
        break;
      case 'neq':
        clauses.push(`${col} <> ?`);
        values.push(normalizeMysqlValue(f.value));
        break;
      case 'gt':
        clauses.push(`${col} > ?`);
        values.push(f.value);
        break;
      case 'gte':
        clauses.push(`${col} >= ?`);
        values.push(f.value);
        break;
      case 'lt':
        clauses.push(`${col} < ?`);
        values.push(f.value);
        break;
      case 'lte':
        clauses.push(`${col} <= ?`);
        values.push(f.value);
        break;
      case 'ilike':
        clauses.push(`LOWER(CAST(${col} AS CHAR)) LIKE LOWER(?)`);
        values.push(String(f.value ?? ''));
        break;
      case 'like':
        clauses.push(`CAST(${col} AS CHAR) LIKE ?`);
        values.push(String(f.value ?? ''));
        break;
      case 'in': {
        const arr = Array.isArray(f.value) ? f.value : [];
        if (arr.length === 0) {
          clauses.push('1 = 0');
        } else {
          clauses.push(`${col} IN (${arr.map(() => '?').join(', ')})`);
          values.push(...arr);
        }
        break;
      }
      case 'is':
        if (f.value === null) clauses.push(`${col} IS NULL`);
        else {
          clauses.push(`${col} <=> ?`);
          values.push(normalizeMysqlValue(f.value));
        }
        break;
      case 'not_is':
        if (f.value === null) clauses.push(`${col} IS NOT NULL`);
        else {
          clauses.push(`NOT (${col} <=> ?)`);
          values.push(normalizeMysqlValue(f.value));
        }
        break;
    }
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    values,
  };
}

export class MariaDbAdapter implements DbAdapter {
  readonly engine = 'mariadb' as const;
  private readonly uri: string;

  constructor(uri: string) {
    this.uri = uri;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const pool = getPool(this.uri);
      await pool.query('SELECT 1');
      return { ok: true, message: 'MariaDB / MySQL connection verified.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'MariaDB connection failed' };
    }
  }

  async initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }> {
    const pool = getPool(this.uri);
    for (const stmt of STANDALONE_MARIADB_STATEMENTS) {
      await pool.query(stmt);
    }
    return {
      ok: true,
      tablesInitialized: STANDALONE_MARIADB_STATEMENTS.length,
      message: 'MariaDB / MySQL CRM schema initialized.',
    };
  }

  async execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>> {
    try {
      const pool = getPool(this.uri);
      const table = `\`${assertIdentifier(req.table)}\``;

      if (req.action === 'select') {
        const { baseColumns, relations } = parseSelectColumns(req.columns);
        const colSql = baseColumns.includes('*')
          ? '*'
          : baseColumns.map((c) => `\`${assertIdentifier(c)}\``).join(', ');

        const where = buildWhereClause(req.filters);
        const orderSql =
          req.order && req.order.length > 0
            ? `ORDER BY ${req.order
                .map((o) => `\`${assertIdentifier(o.column)}\` ${o.ascending ? 'ASC' : 'DESC'}`)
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
          const [countRows] = await pool.query<mysql.RowDataPacket[]>(
            `SELECT COUNT(*) AS cnt FROM ${table} ${where.sql}`,
            where.values
          );
          totalCount = Number(countRows[0]?.cnt ?? 0);
        }

        if (req.head) return formatQueryResult<T>([], req, totalCount);

        const [rows] = await pool.query<mysql.RowDataPacket[]>(
          `SELECT ${colSql} FROM ${table} ${where.sql} ${orderSql} ${limitSql}`,
          where.values
        );

        for (const rel of relations) {
          const fkCol = `${rel.alias}_id`;
          const targetTbl = `\`${assertIdentifier(rel.targetTable)}\``;
          const relCols = rel.fields.includes('*')
            ? '*'
            : Array.from(new Set(['id', ...rel.fields]))
                .map((f) => `\`${assertIdentifier(f)}\``)
                .join(', ');

          const ids = Array.from(
            new Set(rows.map((r) => r[fkCol]).filter((v): v is string => typeof v === 'string'))
          );
          if (ids.length === 0) {
            for (const r of rows) r[rel.alias] = null;
            continue;
          }
          const [relRows] = await pool.query<mysql.RowDataPacket[]>(
            `SELECT ${relCols} FROM ${targetTbl} WHERE id IN (${ids.map(() => '?').join(', ')})`,
            ids
          );
          const map = new Map(relRows.map((rr) => [String(rr.id), rr]));
          for (const r of rows) {
            r[rel.alias] = r[fkCol] ? map.get(String(r[fkCol])) ?? null : null;
          }
        }

        return formatQueryResult<T>(rows as unknown as T[], req, totalCount ?? rows.length);
      }

      if (req.action === 'insert' || req.action === 'upsert') {
        const items = Array.isArray(req.data) ? req.data : req.data ? [req.data] : [];
        if (items.length === 0) return formatQueryResult<T>([], req, 0);

        const inserted: Array<Record<string, unknown>> = [];
        for (const rawItem of items) {
          const item: Record<string, unknown> = { ...rawItem };
          if (!item.id && req.table !== 'organization_settings') {
            item.id = crypto.randomUUID();
          }
          const entries = Object.entries(item).filter(([, v]) => v !== undefined);
          const cols = entries.map(([k]) => `\`${assertIdentifier(k)}\``);
          const vals = entries.map(([, v]) => normalizeMysqlValue(v));
          const placeholders = vals.map(() => '?');

          let dupSql = '';
          if (req.action === 'upsert') {
            const updates = entries
              .filter(([k]) => k !== (req.onConflict || 'id'))
              .map(([k]) => `\`${assertIdentifier(k)}\` = VALUES(\`${assertIdentifier(k)}\`)`);
            if (updates.length > 0) {
              dupSql = `ON DUPLICATE KEY UPDATE ${updates.join(', ')}`;
            }
          }

          await pool.query(
            `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) ${dupSql}`,
            vals
          );

          if (item.id !== undefined) {
            const [fetched] = await pool.query<mysql.RowDataPacket[]>(
              `SELECT * FROM ${table} WHERE id = ? LIMIT 1`,
              [item.id]
            );
            if (fetched[0]) inserted.push(fetched[0]);
          } else {
            inserted.push(item);
          }
        }

        return formatQueryResult<T>(inserted as T[], req, inserted.length);
      }

      if (req.action === 'update') {
        const patch = (Array.isArray(req.data) ? req.data[0] : req.data) || {};
        const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
        if (entries.length === 0) return formatQueryResult<T>([], req, 0);

        const setParts = entries.map(([k]) => `\`${assertIdentifier(k)}\` = ?`);
        const setVals = entries.map(([, v]) => normalizeMysqlValue(v));
        const where = buildWhereClause(req.filters);

        await pool.query(`UPDATE ${table} SET ${setParts.join(', ')} ${where.sql}`, [
          ...setVals,
          ...where.values,
        ]);

        const [rows] = await pool.query<mysql.RowDataPacket[]>(
          `SELECT * FROM ${table} ${where.sql}`,
          where.values
        );
        return formatQueryResult<T>(rows as unknown as T[], req, rows.length);
      }

      if (req.action === 'delete') {
        const where = buildWhereClause(req.filters);
        const [rows] = await pool.query<mysql.RowDataPacket[]>(
          `SELECT * FROM ${table} ${where.sql}`,
          where.values
        );
        await pool.query(`DELETE FROM ${table} ${where.sql}`, where.values);
        return formatQueryResult<T>(rows as unknown as T[], req, rows.length);
      }

      return { data: null, error: { message: 'Unsupported action' } };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'MariaDB query error' },
      };
    }
  }
}
