import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const MASTER_KEY_DIR = path.join(process.cwd(), '.crm-data');
const MASTER_KEY_FILE = path.join(MASTER_KEY_DIR, '.master-key');

let cachedSecret: string | null = null;

/**
 * Returns a 256-bit secret from environment variables or an auto-generated
 * per-instance random key stored in `.crm-data/.master-key` (never hardcoded).
 */
export function getMasterSecret(purpose: 'auth' | 'crypto' = 'crypto'): string {
  const envSecret =
    (purpose === 'auth' ? process.env.AUTH_JWT_SECRET?.trim() : '') ||
    process.env.APP_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (envSecret) return envSecret;
  if (cachedSecret) return cachedSecret;

  try {
    if (fs.existsSync(MASTER_KEY_FILE)) {
      const existing = fs.readFileSync(MASTER_KEY_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return existing;
      }
    }
    fs.mkdirSync(MASTER_KEY_DIR, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(MASTER_KEY_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    cachedSecret = generated;
    return generated;
  } catch {
    // Ephemeral fallback only if filesystem is strictly read-only and no env var was set
    if (!cachedSecret) {
      cachedSecret = crypto.randomBytes(32).toString('hex');
    }
    return cachedSecret;
  }
}

export function getMasterKeyBuffer(purpose: 'auth' | 'crypto' = 'crypto'): Buffer {
  return crypto.createHash('sha256').update(getMasterSecret(purpose)).digest();
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Sliding-window in-memory rate limiter for public & auth endpoints.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}
