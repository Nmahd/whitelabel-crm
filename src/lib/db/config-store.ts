import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { DbConnectionConfig, DbEngine } from './types';

const CONFIG_DIR = path.join(process.cwd(), '.crm-data');
const CONFIG_FILE = path.join(CONFIG_DIR, 'db-config.enc');

function getConfigKey(): Buffer {
  const secret =
    process.env.APP_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.AUTH_JWT_SECRET?.trim() ||
    'whitelabel-crm-default-local-key';
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptConfig(cfg: DbConnectionConfig): string {
  const key = getConfigKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(cfg), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

function decryptConfig(raw: string): DbConnectionConfig | null {
  const parts = raw.trim().split('.');
  if (parts.length !== 3) return null;
  try {
    const key = getConfigKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(parts[0], 'base64')
    );
    decipher.setAuthTag(Buffer.from(parts[1], 'base64'));
    const out = Buffer.concat([
      decipher.update(Buffer.from(parts[2], 'base64')),
      decipher.final(),
    ]).toString('utf8');
    return JSON.parse(out) as DbConnectionConfig;
  } catch {
    return null;
  }
}

export async function saveDbConfig(cfg: DbConnectionConfig): Promise<boolean> {
  try {
    await fs.mkdir(CONFIG_DIR, { recursive: true });
    await fs.writeFile(CONFIG_FILE, encryptConfig(cfg), 'utf8');
    return true;
  } catch {
    return false;
  }
}

export async function loadDbConfig(): Promise<DbConnectionConfig | null> {
  // 1. Check encrypted runtime config file first (created by /setup wizard)
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf8');
    const parsed = decryptConfig(raw);
    if (parsed?.engine) return parsed;
  } catch {
    // File not present yet
  }

  // 2. Fallback to environment variables
  const envEngine = (process.env.CRM_DB_ENGINE?.trim().toLowerCase() || '') as DbEngine;
  if (envEngine === 'postgres' && process.env.DATABASE_URL) {
    return { engine: 'postgres', postgresUri: process.env.DATABASE_URL.trim() };
  }
  if (envEngine === 'mariadb' && process.env.MARIADB_URL) {
    return { engine: 'mariadb', mariadbUri: process.env.MARIADB_URL.trim() };
  }
  if (envEngine === 'mongodb' && process.env.MONGODB_URI) {
    return {
      engine: 'mongodb',
      mongoUri: process.env.MONGODB_URI.trim(),
      mongoDbName: process.env.MONGODB_DB?.trim() || 'whitelabel_crm',
    };
  }
  if (envEngine === 'firebase' && process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return {
      engine: 'firebase',
      firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim(),
    };
  }

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  ) {
    return {
      engine: 'supabase',
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL.trim(),
      supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim(),
      supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
      postgresUri: process.env.DATABASE_URL?.trim(),
    };
  }

  return null;
}
