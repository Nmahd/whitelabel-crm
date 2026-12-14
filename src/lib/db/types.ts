export type DbEngine = 'supabase' | 'postgres' | 'mariadb' | 'mongodb' | 'firebase';

export interface DbConnectionConfig {
  engine: DbEngine;
  // Supabase
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  // PostgreSQL / Supabase Postgres URI
  postgresUri?: string;
  // MariaDB / MySQL
  mariadbUri?: string;
  // MongoDB
  mongoUri?: string;
  mongoDbName?: string;
  // Firebase Firestore (Service Account JSON string)
  firebaseServiceAccountJson?: string;
}

export type FilterOp =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'ilike'
  | 'like'
  | 'in'
  | 'is'
  | 'not_is'
  | 'or';

export interface QueryFilter {
  op: FilterOp;
  column?: string;
  value?: unknown;
  rawOr?: string;
}

export interface QueryOrder {
  column: string;
  ascending: boolean;
}

export interface QueryRequest {
  table: string;
  action: 'select' | 'insert' | 'update' | 'upsert' | 'delete';
  columns?: string;
  filters?: QueryFilter[];
  order?: QueryOrder[];
  limit?: number;
  range?: { from: number; to: number };
  data?: Record<string, unknown> | Array<Record<string, unknown>>;
  onConflict?: string;
  count?: 'exact' | 'planned' | 'estimated' | null;
  head?: boolean;
  single?: boolean;
  maybeSingle?: boolean;
  returning?: boolean;
}

export interface QueryResponse<T = Record<string, unknown>> {
  data: T | T[] | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
}

export interface DbAdapter {
  readonly engine: DbEngine;
  testConnection(): Promise<{ ok: boolean; message: string }>;
  initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }>;
  execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>>;
}
