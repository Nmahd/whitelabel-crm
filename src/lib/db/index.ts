import { loadDbConfig } from './config-store';
import type { DbAdapter, DbConnectionConfig } from './types';
import { PostgresAdapter } from './adapters/postgres';
import { MariaDbAdapter } from './adapters/mariadb';
import { MongoAdapter } from './adapters/mongodb';
import { FirebaseAdapter } from './adapters/firebase';
import { SupabaseAdapter } from './adapters/supabase';

export type { DbAdapter, DbConnectionConfig, DbEngine, QueryRequest, QueryResponse } from './types';
export { loadDbConfig, saveDbConfig } from './config-store';

export function createDbAdapterFromConfig(cfg: DbConnectionConfig): DbAdapter {
  switch (cfg.engine) {
    case 'postgres':
      if (!cfg.postgresUri) throw new Error('Missing PostgreSQL Connection URI');
      return new PostgresAdapter(cfg.postgresUri);
    case 'mariadb':
      if (!cfg.mariadbUri) throw new Error('Missing MariaDB / MySQL Connection URI');
      return new MariaDbAdapter(cfg.mariadbUri);
    case 'mongodb':
      if (!cfg.mongoUri) throw new Error('Missing MongoDB Connection URI');
      return new MongoAdapter(cfg.mongoUri, cfg.mongoDbName || 'whitelabel_crm');
    case 'firebase':
      if (!cfg.firebaseServiceAccountJson) {
        throw new Error('Missing Firebase Service Account JSON');
      }
      return new FirebaseAdapter(cfg.firebaseServiceAccountJson);
    case 'supabase':
    default:
      if (!cfg.supabaseUrl || !(cfg.supabaseServiceRoleKey || cfg.supabaseAnonKey)) {
        throw new Error('Missing Supabase URL or Keys');
      }
      return new SupabaseAdapter(
        cfg.supabaseUrl,
        cfg.supabaseServiceRoleKey || cfg.supabaseAnonKey || '',
        cfg.postgresUri
      );
  }
}

export async function getDbAdapter(): Promise<DbAdapter | null> {
  const cfg = await loadDbConfig();
  if (!cfg) return null;
  return createDbAdapterFromConfig(cfg);
}
