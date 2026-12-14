import crypto from 'node:crypto';
import { MongoClient, type Document, type Filter, type Sort } from 'mongodb';
import type { DbAdapter, QueryFilter, QueryRequest, QueryResponse } from '../types';
import {
  assertIdentifier,
  formatQueryResult,
  parseOrExpression,
  parseSelectColumns,
} from '../query-utils';

const clientCache = new Map<string, MongoClient>();

async function getDb(uri: string, dbName: string) {
  let client = clientCache.get(uri);
  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    await client.connect();
    clientCache.set(uri, client);
  }
  return client.db(dbName);
}

function buildMongoFilter(filters: QueryFilter[] = []): Filter<Document> {
  const andConditions: Filter<Document>[] = [];

  for (const f of filters) {
    if (f.op === 'or' && f.rawOr) {
      const parts = parseOrExpression(f.rawOr);
      const orList: Filter<Document>[] = [];
      for (const p of parts) {
        if (p.op === 'eq') orList.push({ [p.column]: p.value });
        else if (p.op === 'ilike') {
          const escaped = p.value.replace(/%/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          orList.push({ [p.column]: { $regex: escaped, $options: 'i' } });
        }
      }
      if (orList.length > 0) andConditions.push({ $or: orList });
      continue;
    }

    if (!f.column) continue;
    const col = f.column;
    switch (f.op) {
      case 'eq':
        andConditions.push({ [col]: f.value });
        break;
      case 'neq':
        andConditions.push({ [col]: { $ne: f.value } });
        break;
      case 'gt':
        andConditions.push({ [col]: { $gt: f.value } });
        break;
      case 'gte':
        andConditions.push({ [col]: { $gte: f.value } });
        break;
      case 'lt':
        andConditions.push({ [col]: { $lt: f.value } });
        break;
      case 'lte':
        andConditions.push({ [col]: { $lte: f.value } });
        break;
      case 'ilike': {
        const escaped = String(f.value ?? '')
          .replace(/%/g, '')
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        andConditions.push({ [col]: { $regex: escaped, $options: 'i' } });
        break;
      }
      case 'like': {
        const escaped = String(f.value ?? '')
          .replace(/%/g, '')
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        andConditions.push({ [col]: { $regex: escaped } });
        break;
      }
      case 'in':
        andConditions.push({ [col]: { $in: Array.isArray(f.value) ? f.value : [] } });
        break;
      case 'is':
        andConditions.push({ [col]: f.value });
        break;
      case 'not_is':
        andConditions.push({ [col]: { $ne: f.value } });
        break;
    }
  }

  return andConditions.length > 0 ? { $and: andConditions } : {};
}

function stripMongoId(doc: Document): Record<string, unknown> {
  const copy = { ...doc };
  delete copy._id;
  return copy;
}

export class MongoAdapter implements DbAdapter {
  readonly engine = 'mongodb' as const;
  private readonly uri: string;
  private readonly dbName: string;

  constructor(uri: string, dbName = 'whitelabel_crm') {
    this.uri = uri;
    this.dbName = dbName;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const db = await getDb(this.uri, this.dbName);
      await db.command({ ping: 1 });
      return { ok: true, message: `MongoDB (${this.dbName}) connection verified.` };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'MongoDB connection failed';
      return {
        ok: false,
        message: msg.includes('timed out') || msg.includes('Server selection')
          ? `${msg} (Check MongoDB Atlas Network Access -> allow 0.0.0.0/0 for cloud hosting).`
          : msg,
      };
    }
  }

  async initSchema(): Promise<{ ok: boolean; tablesInitialized: number; message: string }> {
    const db = await getDb(this.uri, this.dbName);

    // MongoDB creates collections automatically on first write; only seed organization_settings
    // so serverless installs complete in <500ms without hitting 10s gateway timeouts.
    await db.collection('organization_settings').updateOne(
      { id: 1 },
      {
        $setOnInsert: {
          id: 1,
          company_name: 'OpenCRM',
          theme_mode: 'light',
          primary_color: '#286090',
          accent_color: '#286090',
          dns_records: [],
          dns_verified: false,
          setup_completed: false,
          created_at: new Date().toISOString(),
        },
      },
      { upsert: true }
    );

    return {
      ok: true,
      tablesInitialized: 1,
      message: 'MongoDB database initialized.',
    };
  }

  async execute<T = Record<string, unknown>>(req: QueryRequest): Promise<QueryResponse<T>> {
    try {
      const db = await getDb(this.uri, this.dbName);
      const colName = assertIdentifier(req.table);
      const col = db.collection(colName);

      if (req.action === 'select') {
        const filter = buildMongoFilter(req.filters);
        const { relations } = parseSelectColumns(req.columns);

        let totalCount: number | null = null;
        if (req.count) {
          totalCount = await col.countDocuments(filter);
        }
        if (req.head) return formatQueryResult<T>([], req, totalCount);

        let cursor = col.find(filter);
        if (req.order && req.order.length > 0) {
          const sort: Record<string, 1 | -1> = {};
          for (const o of req.order) {
            sort[o.column] = o.ascending ? 1 : -1;
          }
          cursor = cursor.sort(sort as Sort);
        }
        if (req.range) {
          cursor = cursor.skip(Math.max(0, req.range.from)).limit(Math.max(1, req.range.to - req.range.from + 1));
        } else if (req.limit) {
          cursor = cursor.limit(Math.max(1, req.limit));
        }

        const docs = (await cursor.toArray()).map(stripMongoId);

        for (const rel of relations) {
          const fkCol = `${rel.alias}_id`;
          const ids = Array.from(
            new Set(docs.map((d) => d[fkCol]).filter((v): v is string => typeof v === 'string'))
          );
          if (ids.length === 0) {
            for (const d of docs) d[rel.alias] = null;
            continue;
          }
          const relDocs = await db
            .collection(assertIdentifier(rel.targetTable))
            .find({ id: { $in: ids } })
            .toArray();
          const map = new Map(relDocs.map((rd) => [String(rd.id), stripMongoId(rd)]));
          for (const d of docs) {
            d[rel.alias] = d[fkCol] ? map.get(String(d[fkCol])) ?? null : null;
          }
        }

        return formatQueryResult<T>(docs as T[], req, totalCount ?? docs.length);
      }

      if (req.action === 'insert' || req.action === 'upsert') {
        const items = Array.isArray(req.data) ? req.data : req.data ? [req.data] : [];
        if (items.length === 0) return formatQueryResult<T>([], req, 0);

        const saved: Record<string, unknown>[] = [];
        for (const raw of items) {
          const doc: Record<string, unknown> = {
            ...raw,
            ...(raw.id === undefined && colName !== 'organization_settings' ? { id: crypto.randomUUID() } : {}),
            ...(raw.created_at === undefined ? { created_at: new Date().toISOString() } : {}),
          };

          if (req.action === 'upsert') {
            const key = req.onConflict || 'id';
            await col.updateOne({ [key]: doc[key] }, { $set: doc }, { upsert: true });
          } else {
            await col.insertOne({ ...doc });
          }
          saved.push(doc);
        }
        return formatQueryResult<T>(saved as T[], req, saved.length);
      }

      if (req.action === 'update') {
        const filter = buildMongoFilter(req.filters);
        const patch = (Array.isArray(req.data) ? req.data[0] : req.data) || {};
        await col.updateMany(filter, { $set: patch });
        const docs = (await col.find(filter).toArray()).map(stripMongoId);
        return formatQueryResult<T>(docs as T[], req, docs.length);
      }

      if (req.action === 'delete') {
        const filter = buildMongoFilter(req.filters);
        const docs = (await col.find(filter).toArray()).map(stripMongoId);
        await col.deleteMany(filter);
        return formatQueryResult<T>(docs as T[], req, docs.length);
      }

      return { data: null, error: { message: 'Unsupported action' } };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'MongoDB query error' },
      };
    }
  }
}
