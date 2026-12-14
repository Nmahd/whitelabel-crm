import type { QueryFilter, QueryRequest, QueryResponse } from './types';

const IDENTIFIER_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function assertIdentifier(name: string): string {
  const clean = name.trim();
  if (!IDENTIFIER_REGEX.test(clean)) {
    throw new Error(`Invalid SQL/collection identifier: ${name}`);
  }
  return clean;
}

/**
 * Parses Supabase `.or("col1.ilike.%q%,col2.eq.val")` strings into structured predicates.
 */
export function parseOrExpression(
  rawOr: string
): Array<{ column: string; op: string; value: string }> {
  const results: Array<{ column: string; op: string; value: string }> = [];
  for (const part of rawOr.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const firstDot = trimmed.indexOf('.');
    if (firstDot === -1) continue;
    const column = trimmed.slice(0, firstDot).trim();
    const rest = trimmed.slice(firstDot + 1);
    const secondDot = rest.indexOf('.');
    if (secondDot === -1) continue;
    const op = rest.slice(0, secondDot).trim().toLowerCase();
    const value = rest.slice(secondDot + 1);
    if (IDENTIFIER_REGEX.test(column)) {
      results.push({ column, op, value });
    }
  }
  return results;
}

/**
 * Parses simple Supabase relational select hints like `*, team:teams(allowed_modules)`
 * so non-Supabase adapters can hydrate nested objects cleanly.
 */
export interface RelationHint {
  alias: string;
  targetTable: string;
  fields: string[];
}

export function parseSelectColumns(columns?: string): {
  baseColumns: string[];
  relations: RelationHint[];
} {
  if (!columns || columns.trim() === '*') {
    return { baseColumns: ['*'], relations: [] };
  }

  const relations: RelationHint[] = [];
  const baseColumns: string[] = [];

  // Extract relation blocks like `team:teams(allowed_modules)` or `account:accounts(id, name)`
  const relRegex = /([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]+)\)/g;
  let stripped = columns;
  let match: RegExpExecArray | null;
  while ((match = relRegex.exec(columns)) !== null) {
    relations.push({
      alias: match[1],
      targetTable: match[2],
      fields: match[3]
        .split(',')
        .map((f) => f.trim())
        .filter((f) => f === '*' || IDENTIFIER_REGEX.test(f)),
    });
    stripped = stripped.replace(match[0], '');
  }

  for (const col of stripped.split(',')) {
    const c = col.trim();
    if (!c) continue;
    if (c === '*' || IDENTIFIER_REGEX.test(c)) {
      baseColumns.push(c);
    }
  }

  if (baseColumns.length === 0) baseColumns.push('*');
  return { baseColumns, relations };
}

/**
 * Normalizes array result according to `single` / `maybeSingle` / `head`.
 */
export function formatQueryResult<T = Record<string, unknown>>(
  rows: T[],
  req: QueryRequest,
  totalCount?: number | null
): QueryResponse<T> {
  if (req.head) {
    return { data: null, error: null, count: totalCount ?? rows.length };
  }
  if (req.single) {
    if (rows.length === 0) {
      return {
        data: null,
        error: { message: 'Row not found', code: 'PGRST116' },
        count: totalCount ?? 0,
      };
    }
    return { data: rows[0], error: null, count: totalCount ?? rows.length };
  }
  if (req.maybeSingle) {
    return { data: rows[0] ?? null, error: null, count: totalCount ?? rows.length };
  }
  return { data: rows, error: null, count: totalCount ?? rows.length };
}

/**
 * In-memory filter & sort evaluator used by NoSQL/Document adapters (Firestore / fallback).
 */
export function matchesFilters(
  row: Record<string, unknown>,
  filters: QueryFilter[] = []
): boolean {
  for (const f of filters) {
    if (f.op === 'or' && f.rawOr) {
      const orParts = parseOrExpression(f.rawOr);
      const matched = orParts.some((p) => {
        const val = row[p.column];
        if (p.op === 'eq') return String(val ?? '') === p.value;
        if (p.op === 'ilike') {
          const pattern = p.value.replace(/%/g, '').toLowerCase();
          return String(val ?? '').toLowerCase().includes(pattern);
        }
        return false;
      });
      if (!matched) return false;
      continue;
    }

    if (!f.column) continue;
    const cell = row[f.column];
    switch (f.op) {
      case 'eq':
        if (cell !== f.value) return false;
        break;
      case 'neq':
        if (cell === f.value) return false;
        break;
      case 'gt':
        if (!(Number(cell) > Number(f.value) || String(cell ?? '') > String(f.value ?? ''))) return false;
        break;
      case 'gte':
        if (!(Number(cell) >= Number(f.value) || String(cell ?? '') >= String(f.value ?? ''))) return false;
        break;
      case 'lt':
        if (!(Number(cell) < Number(f.value) || String(cell ?? '') < String(f.value ?? ''))) return false;
        break;
      case 'lte':
        if (!(Number(cell) <= Number(f.value) || String(cell ?? '') <= String(f.value ?? ''))) return false;
        break;
      case 'ilike': {
        const needle = String(f.value ?? '').replace(/%/g, '').toLowerCase();
        if (!String(cell ?? '').toLowerCase().includes(needle)) return false;
        break;
      }
      case 'like': {
        const needle = String(f.value ?? '').replace(/%/g, '');
        if (!String(cell ?? '').includes(needle)) return false;
        break;
      }
      case 'in': {
        const list = Array.isArray(f.value) ? f.value : [];
        if (!list.includes(cell)) return false;
        break;
      }
      case 'is':
        if (f.value === null && cell !== null && cell !== undefined) return false;
        if (f.value !== null && cell !== f.value) return false;
        break;
      case 'not_is':
        if (f.value === null && (cell === null || cell === undefined)) return false;
        break;
    }
  }
  return true;
}
