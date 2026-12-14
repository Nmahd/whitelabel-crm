import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { Client as PgClient } from 'pg';
import type { DbAdapter, QueryFilter, QueryRequest, QueryResponse } from '../types';
import { formatQueryResult } from '../query-utils';

export class SupabaseAdapter implements DbAdapter {
  readonly engine = 'supabase' as const;
  private readonly url: string;
  private readonly serviceRoleKey: string;
  private readonly postgresUri?: string;

  constructor(url: string, serviceRoleKey: string, postgresUri?: string) {
    this.url = url;
    this.serviceRoleKey = serviceRoleKey;
    this.postgresUri = postgresUri;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const client = createClient(this.url, this.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await client.from('profiles').select('id').limit(1);
      if (error && !error.message.includes('does not exist')) {
        return { ok: false, message: error.message };
      }
      return { ok: true, message: 'Supabase connection verified.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Supabase connection failed',
      };
    }
  }

  async initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }> {
    if (!this.postgresUri) {
      throw new Error('Postgres Connection URI is required to run Supabase SQL migrations.');
    }
    const migrationsDir = path.join(process.cwd(), 'src', 'lib', 'db', 'migrations', 'supabase');
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    const pg = new PgClient({
      connectionString: this.postgresUri,
      ssl: this.postgresUri.includes('localhost') ? undefined : { rejectUnauthorized: false },
    });

    try {
      await pg.connect();
      for (const file of files) {
        const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
        await pg.query(sql);
      }
      return {
        ok: true,
        tablesInitialized: files.length,
        message: `Executed ${files.length} Supabase SQL migrations.`,
      };
    } finally {
      await pg.end().catch(() => undefined);
    }
  }

  async execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>> {
    const client = createClient(this.url, this.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any;
    const tbl = client.from(req.table);

    if (req.action === 'select') {
      q = tbl.select(req.columns || '*', {
        ...(req.count ? { count: req.count } : {}),
        ...(req.head ? { head: true } : {}),
      });
    } else if (req.action === 'insert') {
      q = tbl.insert(req.data || {}).select(req.columns || '*');
    } else if (req.action === 'upsert') {
      q = tbl
        .upsert(req.data || {}, req.onConflict ? { onConflict: req.onConflict } : undefined)
        .select(req.columns || '*');
    } else if (req.action === 'update') {
      q = tbl.update(req.data || {}).select(req.columns || '*');
    } else if (req.action === 'delete') {
      q = tbl.delete().select(req.columns || '*');
    }

    for (const f of (req.filters || []) as QueryFilter[]) {
      if (f.op === 'or' && f.rawOr) q = q.or(f.rawOr);
      else if (f.column) {
        if (f.op === 'not_is') q = q.not(f.column, 'is', f.value);
        else q = q[f.op](f.column, f.value);
      }
    }

    if (req.action === 'select') {
      for (const o of req.order || []) {
        q = q.order(o.column, { ascending: o.ascending });
      }
      if (req.range) q = q.range(req.range.from, req.range.to);
      else if (req.limit) q = q.limit(req.limit);
    }

    const { data, error, count } = await q;
    if (error) {
      return { data: null, error: { message: error.message, code: error.code }, count };
    }
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    return formatQueryResult<T>(rows as T[], req, count ?? rows.length);
  }
}
