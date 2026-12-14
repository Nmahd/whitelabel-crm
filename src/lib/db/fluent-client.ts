import type { DbAdapter, QueryFilter, QueryOrder, QueryRequest, QueryResponse } from './types';

type Executor = (req: QueryRequest) => Promise<QueryResponse>;

class UniversalQueryBuilder implements PromiseLike<QueryResponse> {
  private req: QueryRequest;
  private exec: Executor;

  constructor(table: string, exec: Executor) {
    this.exec = exec;
    this.req = {
      table,
      action: 'select',
      columns: '*',
      filters: [],
      order: [],
    };
  }

  select(columns = '*', options?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }) {
    if (this.req.action === 'select') {
      this.req.columns = columns;
      if (options?.count) this.req.count = options.count;
      if (options?.head) this.req.head = options.head;
    } else {
      this.req.returning = true;
      if (columns) this.req.columns = columns;
    }
    return this;
  }

  insert(data: Record<string, unknown> | Array<Record<string, unknown>>) {
    this.req.action = 'insert';
    this.req.data = data;
    return this;
  }

  upsert(
    data: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: { onConflict?: string }
  ) {
    this.req.action = 'upsert';
    this.req.data = data;
    if (options?.onConflict) this.req.onConflict = options.onConflict;
    return this;
  }

  update(data: Record<string, unknown>) {
    this.req.action = 'update';
    this.req.data = data;
    return this;
  }

  delete() {
    this.req.action = 'delete';
    return this;
  }

  private pushFilter(f: QueryFilter) {
    this.req.filters = [...(this.req.filters || []), f];
    return this;
  }

  eq(column: string, value: unknown) {
    return this.pushFilter({ op: 'eq', column, value });
  }
  neq(column: string, value: unknown) {
    return this.pushFilter({ op: 'neq', column, value });
  }
  gt(column: string, value: unknown) {
    return this.pushFilter({ op: 'gt', column, value });
  }
  gte(column: string, value: unknown) {
    return this.pushFilter({ op: 'gte', column, value });
  }
  lt(column: string, value: unknown) {
    return this.pushFilter({ op: 'lt', column, value });
  }
  lte(column: string, value: unknown) {
    return this.pushFilter({ op: 'lte', column, value });
  }
  ilike(column: string, value: string) {
    return this.pushFilter({ op: 'ilike', column, value });
  }
  like(column: string, value: string) {
    return this.pushFilter({ op: 'like', column, value });
  }
  in(column: string, value: unknown[]) {
    return this.pushFilter({ op: 'in', column, value });
  }
  is(column: string, value: unknown) {
    return this.pushFilter({ op: 'is', column, value });
  }
  not(column: string, op: string, value: unknown) {
    if (op === 'is') return this.pushFilter({ op: 'not_is', column, value });
    return this.pushFilter({ op: 'neq', column, value });
  }
  or(rawOr: string) {
    return this.pushFilter({ op: 'or', rawOr });
  }

  order(column: string, options?: { ascending?: boolean }) {
    const next: QueryOrder = { column, ascending: options?.ascending !== false };
    this.req.order = [...(this.req.order || []), next];
    return this;
  }

  limit(n: number) {
    this.req.limit = n;
    return this;
  }

  range(from: number, to: number) {
    this.req.range = { from, to };
    return this;
  }

  single() {
    this.req.single = true;
    return this;
  }

  maybeSingle() {
    this.req.maybeSingle = true;
    return this;
  }

  then<TResult1 = QueryResponse, TResult2 = never>(
    onfulfilled?: ((value: QueryResponse) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.exec(this.req).then(onfulfilled, onrejected);
  }
}

export function createUniversalBrowserClient() {
  const exec: Executor = async (req) => {
    const res = await fetch('/api/db/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await res.json()) as QueryResponse;
  };

  const noopChannel = {
    on() {
      return noopChannel;
    },
    subscribe() {
      return noopChannel;
    },
  };

  return {
    from(table: string) {
      return new UniversalQueryBuilder(table, exec);
    },
    auth: {
      async getUser() {
        try {
          const res = await fetch('/api/auth/me', { cache: 'no-store' });
          if (!res.ok) return { data: { user: null }, error: null };
          const json = await res.json();
          return { data: { user: json.user || null }, error: null };
        } catch {
          return { data: { user: null }, error: null };
        }
      },
      async signOut() {
        await fetch('/api/auth/logout', { method: 'POST' });
        return { error: null };
      },
      async updateUser(attrs: { password?: string }) {
        if (!attrs.password) return { data: { user: null }, error: null };
        const res = await fetch('/api/auth/update-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: attrs.password }),
        });
        const json = await res.json();
        if (!res.ok) return { data: { user: null }, error: { message: json.error || 'Failed' } };
        return { data: { user: {} }, error: null };
      },
      async resetPasswordForEmail() {
        return {
          data: null,
          error: {
            message:
              'Self-service email reset is only available on Supabase Auth. Ask your Super Admin to reset your password.',
          },
        };
      },
    },
    channel() {
      return noopChannel;
    },
    removeChannel() {
      return Promise.resolve('ok');
    },
  };
}

export function createUniversalServerClient(
  adapter: DbAdapter,
  sessionUser?: { id: string; email: string; fullName: string; role: string } | null
) {
  const exec: Executor = (req) => adapter.execute(req);
  return {
    from(table: string) {
      return new UniversalQueryBuilder(table, exec);
    },
    auth: {
      async getUser() {
        if (!sessionUser) return { data: { user: null }, error: null };
        return {
          data: {
            user: {
              id: sessionUser.id,
              email: sessionUser.email,
              user_metadata: { full_name: sessionUser.fullName, role: sessionUser.role },
            },
          },
          error: null,
        };
      },
    },
  };
}
