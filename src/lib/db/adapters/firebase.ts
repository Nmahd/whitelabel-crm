import crypto from 'node:crypto';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { DbAdapter, QueryRequest, QueryResponse } from '../types';
import {
  assertIdentifier,
  formatQueryResult,
  matchesFilters,
  parseSelectColumns,
} from '../query-utils';

const appCache = new Map<string, App>();

function getFirestoreDb(serviceAccountJson: string): Firestore {
  const hash = crypto.createHash('sha256').update(serviceAccountJson).digest('hex').slice(0, 12);
  const appName = `crm-firebase-${hash}`;

  let app = appCache.get(appName) || getApps().find((a) => a.name === appName);
  if (!app) {
    const parsed = JSON.parse(serviceAccountJson);
    app = initializeApp({ credential: cert(parsed) }, appName);
    appCache.set(appName, app);
  }
  return getFirestore(app);
}

export class FirebaseAdapter implements DbAdapter {
  readonly engine = 'firebase' as const;
  private readonly serviceAccountJson: string;

  constructor(serviceAccountJson: string) {
    this.serviceAccountJson = serviceAccountJson;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const db = getFirestoreDb(this.serviceAccountJson);
      await db.collection('organization_settings').limit(1).get();
      return { ok: true, message: 'Firebase Firestore connection verified.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Firebase connection failed',
      };
    }
  }

  async initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }> {
    const db = getFirestoreDb(this.serviceAccountJson);
    const ref = db.collection('organization_settings').doc('1');
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({
        id: 1,
        company_name: 'OpenCRM',
        theme_mode: 'dark',
        primary_color: '#3b82f6',
        accent_color: '#6366f1',
        dns_records: [],
        dns_verified: false,
        setup_completed: false,
        created_at: new Date().toISOString(),
      });
    }
    return {
      ok: true,
      tablesInitialized: 1,
      message: 'Firebase Firestore initialized (collections are created automatically on write).',
    };
  }

  async execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>> {
    try {
      const db = getFirestoreDb(this.serviceAccountJson);
      const colName = assertIdentifier(req.table);
      const colRef = db.collection(colName);

      if (req.action === 'select') {
        // Push simple eq filters and limit to Firestore when no complex ordering/count is needed
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let fsQuery: any = colRef;
        const eqFilters = (req.filters || []).filter((f) => f.op === 'eq' && f.column);
        for (const f of eqFilters) {
          fsQuery = fsQuery.where(f.column!, '==', f.value);
        }
        const canPushLimit =
          !req.count &&
          (!req.order || req.order.length === 0) &&
          (req.filters || []).length === eqFilters.length &&
          req.limit;
        if (canPushLimit) {
          fsQuery = fsQuery.limit(req.limit!);
        }

        const snap = await fsQuery.get();
        let rows: Array<Record<string, unknown>> = snap.docs
          .map((d: { data: () => unknown }) => d.data() as Record<string, unknown>)
          .filter((r: Record<string, unknown>) => matchesFilters(r, req.filters));

        const totalCount = rows.length;
        if (req.head) return formatQueryResult<T>([], req, totalCount);

        if (req.order && req.order.length > 0) {
          rows = rows.sort((a, b) => {
            for (const o of req.order!) {
              const av = String(a[o.column] ?? '');
              const bv = String(b[o.column] ?? '');
              if (av !== bv) return o.ascending ? av.localeCompare(bv) : bv.localeCompare(av);
            }
            return 0;
          });
        }

        if (req.range) {
          rows = rows.slice(req.range.from, req.range.to + 1);
        } else if (req.limit) {
          rows = rows.slice(0, req.limit);
        }

        const { relations } = parseSelectColumns(req.columns);
        for (const rel of relations) {
          const fkCol = `${rel.alias}_id`;
          const ids = new Set(
            rows.map((r) => r[fkCol]).filter((v): v is string => typeof v === 'string')
          );
          if (ids.size === 0) {
            for (const r of rows) r[rel.alias] = null;
            continue;
          }
          const relSnap = await db.collection(assertIdentifier(rel.targetTable)).get();
          const map = new Map(
            relSnap.docs
              .map((d) => d.data() as Record<string, unknown>)
              .filter((r) => ids.has(String(r.id)))
              .map((r) => [String(r.id), r])
          );
          for (const r of rows) {
            r[rel.alias] = r[fkCol] ? map.get(String(r[fkCol])) ?? null : null;
          }
        }

        return formatQueryResult<T>(rows as T[], req, totalCount);
      }

      if (req.action === 'insert' || req.action === 'upsert') {
        const items = Array.isArray(req.data) ? req.data : req.data ? [req.data] : [];
        if (items.length === 0) return formatQueryResult<T>([], req, 0);

        const saved: Record<string, unknown>[] = [];
        for (const raw of items) {
          const id =
            raw.id !== undefined
              ? String(raw.id)
              : colName === 'organization_settings'
                ? '1'
                : crypto.randomUUID();
          const doc: Record<string, unknown> = {
            ...raw,
            id: colName === 'organization_settings' ? 1 : id,
            ...(raw.created_at === undefined ? { created_at: new Date().toISOString() } : {}),
          };
          await colRef.doc(id).set(doc, { merge: req.action === 'upsert' });
          saved.push(doc);
        }

        return formatQueryResult<T>(saved as T[], req, saved.length);
      }

      if (req.action === 'update') {
        const patch = (Array.isArray(req.data) ? req.data[0] : req.data) || {};
        const snap = await colRef.get();
        const matched = snap.docs.filter((d) =>
          matchesFilters(d.data() as Record<string, unknown>, req.filters)
        );
        const updated: Record<string, unknown>[] = [];
        for (const docSnap of matched) {
          await docSnap.ref.set(patch, { merge: true });
          updated.push({ ...docSnap.data(), ...patch });
        }
        return formatQueryResult<T>(updated as T[], req, updated.length);
      }

      if (req.action === 'delete') {
        const snap = await colRef.get();
        const matched = snap.docs.filter((d) =>
          matchesFilters(d.data() as Record<string, unknown>, req.filters)
        );
        const deleted: Record<string, unknown>[] = [];
        for (const docSnap of matched) {
          deleted.push(docSnap.data() as Record<string, unknown>);
          await docSnap.ref.delete();
        }
        return formatQueryResult<T>(deleted as T[], req, deleted.length);
      }

      return { data: null, error: { message: 'Unsupported action' } };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Firebase query error' },
      };
    }
  }
}
