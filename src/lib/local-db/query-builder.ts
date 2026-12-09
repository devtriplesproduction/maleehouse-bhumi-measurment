import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getDb, persistDb, queryAll, queryOne, hashPassword, verifyPassword } from './sqlite';
import { getFilesRootDir } from './paths';
import { callLocalRpc } from './rpcs';
import { LOCAL_SESSION_COOKIE, signSessionToken, verifySessionToken } from './session';

type FilterOp =
  | { type: 'eq'; col: string; val: any }
  | { type: 'neq'; col: string; val: any }
  | { type: 'gt'; col: string; val: any }
  | { type: 'gte'; col: string; val: any }
  | { type: 'lt'; col: string; val: any }
  | { type: 'lte'; col: string; val: any }
  | { type: 'like'; col: string; val: string }
  | { type: 'ilike'; col: string; val: string }
  | { type: 'is'; col: string; val: any }
  | { type: 'in'; col: string; val: any[] }
  | { type: 'not'; col: string; op: string; val: any }
  | { type: 'or'; expr: string };

function serializeValue(val: any): any {
  if (val === undefined) return null;
  if (val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'object') return JSON.stringify(val);
  return val;
}

function hydrateRow(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'password_hash') continue;
    if (typeof v === 'string' && ((v.startsWith('{') && v.endsWith('}')) || (v.startsWith('[') && v.endsWith(']')))) {
      try {
        out[k] = JSON.parse(v);
        continue;
      } catch {
        // leave as string
      }
    }
    if ((k.startsWith('is_') || k === 'force_password_reset' || k === 'approval_authority' || k === 'bypass_active' || k === 'qc_approved' || k === 'deliverables_uploaded' || k === 'client_acknowledged' || k === 'final_payment_cleared') && (v === 0 || v === 1)) {
      out[k] = v === 1;
      continue;
    }
    out[k] = v;
  }
  return out;
}

function sanitizeIdent(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, '');
}

function buildWhereClause(filters: FilterOp[]): { sql: string; params: any[] } {
  if (filters.length === 0) return { sql: '', params: [] };
  const parts: string[] = [];
  const params: any[] = [];

  for (const f of filters) {
    if (f.type === 'or') {
      // Basic Supabase OR parser: "col1.ilike.%foo%,col2.eq.bar"
      const branches = f.expr.split(',').map((b) => b.trim()).filter(Boolean);
      const orSql: string[] = [];
      for (const b of branches) {
        const m = b.match(/^([a-zA-Z0-9_]+)\.(eq|neq|ilike|like|is|gt|gte|lt|lte)\.([\s\S]+)$/);
        if (!m) continue;
        const [, col, op, rawVal] = m;
        const c = `"${sanitizeIdent(col)}"`;
        if (op === 'is' && rawVal === 'null') {
          orSql.push(`${c} IS NULL`);
        } else if (op === 'ilike' || op === 'like') {
          orSql.push(`LOWER(${c}) LIKE LOWER(?)`);
          params.push(rawVal.replace(/\*/g, '%'));
        } else if (op === 'eq') {
          orSql.push(`${c} = ?`);
          params.push(rawVal);
        } else if (op === 'neq') {
          orSql.push(`${c} != ?`);
          params.push(rawVal);
        }
      }
      if (orSql.length > 0) parts.push(`(${orSql.join(' OR ')})`);
      continue;
    }

    const col = `"${sanitizeIdent(f.col)}"`;
    switch (f.type) {
      case 'eq':
        parts.push(`${col} = ?`);
        params.push(serializeValue(f.val));
        break;
      case 'neq':
        parts.push(`(${col} IS NULL OR ${col} != ?)`);
        params.push(serializeValue(f.val));
        break;
      case 'gt':
        parts.push(`${col} > ?`);
        params.push(serializeValue(f.val));
        break;
      case 'gte':
        parts.push(`${col} >= ?`);
        params.push(serializeValue(f.val));
        break;
      case 'lt':
        parts.push(`${col} < ?`);
        params.push(serializeValue(f.val));
        break;
      case 'lte':
        parts.push(`${col} <= ?`);
        params.push(serializeValue(f.val));
        break;
      case 'like':
        parts.push(`${col} LIKE ?`);
        params.push(String(f.val).replace(/\*/g, '%'));
        break;
      case 'ilike':
        parts.push(`LOWER(${col}) LIKE LOWER(?)`);
        params.push(String(f.val).replace(/\*/g, '%'));
        break;
      case 'is':
        if (f.val === null) parts.push(`${col} IS NULL`);
        else {
          parts.push(`${col} = ?`);
          params.push(serializeValue(f.val));
        }
        break;
      case 'in':
        if (!Array.isArray(f.val) || f.val.length === 0) {
          parts.push('1 = 0');
        } else {
          parts.push(`${col} IN (${f.val.map(() => '?').join(',')})`);
          params.push(...f.val.map(serializeValue));
        }
        break;
      case 'not':
        if (f.op === 'is' && f.val === null) parts.push(`${col} IS NOT NULL`);
        else if (f.op === 'in' && Array.isArray(f.val) && f.val.length > 0) {
          parts.push(`${col} NOT IN (${f.val.map(() => '?').join(',')})`);
          params.push(...f.val.map(serializeValue));
        } else {
          parts.push(`${col} != ?`);
          params.push(serializeValue(f.val));
        }
        break;
    }
  }

  return parts.length > 0 ? { sql: `WHERE ${parts.join(' AND ')}`, params } : { sql: '', params: [] };
}

class LocalQueryBuilder {
  private table: string;
  private mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectCols = '*';
  private selectOpts: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean } = {};
  private payload: any = null;
  private upsertConflict = 'id';
  private filters: FilterOp[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private limitCount: number | null = null;
  private offsetCount: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';
  private returnData = false;

  constructor(table: string) {
    this.table = sanitizeIdent(table);
  }

  select(cols = '*', opts: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean } = {}) {
    if (this.mode === 'insert' || this.mode === 'update' || this.mode === 'upsert') {
      this.returnData = true;
    } else {
      this.mode = 'select';
    }
    this.selectCols = cols;
    this.selectOpts = opts;
    return this;
  }

  insert(rows: Record<string, any> | Record<string, any>[]) {
    this.mode = 'insert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(vals: Record<string, any>) {
    this.mode = 'update';
    this.payload = vals;
    return this;
  }

  upsert(rows: Record<string, any> | Record<string, any>[], opts: { onConflict?: string } = {}) {
    this.mode = 'upsert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    if (opts.onConflict) this.upsertConflict = sanitizeIdent(opts.onConflict);
    return this;
  }

  delete() {
    this.mode = 'delete';
    return this;
  }

  eq(col: string, val: any) { this.filters.push({ type: 'eq', col, val }); return this; }
  neq(col: string, val: any) { this.filters.push({ type: 'neq', col, val }); return this; }
  gt(col: string, val: any) { this.filters.push({ type: 'gt', col, val }); return this; }
  gte(col: string, val: any) { this.filters.push({ type: 'gte', col, val }); return this; }
  lt(col: string, val: any) { this.filters.push({ type: 'lt', col, val }); return this; }
  lte(col: string, val: any) { this.filters.push({ type: 'lte', col, val }); return this; }
  like(col: string, val: string) { this.filters.push({ type: 'like', col, val }); return this; }
  ilike(col: string, val: string) { this.filters.push({ type: 'ilike', col, val }); return this; }
  is(col: string, val: any) { this.filters.push({ type: 'is', col, val }); return this; }
  in(col: string, val: any[]) { this.filters.push({ type: 'in', col, val }); return this; }
  not(col: string, op: string, val: any) { this.filters.push({ type: 'not', col, op, val }); return this; }
  or(expr: string) { this.filters.push({ type: 'or', expr }); return this; }
  contains() { return this; }
  overlaps() { return this; }
  filter(col: string, op: string, val: any) {
    if (op === 'eq') return this.eq(col, val);
    if (op === 'neq') return this.neq(col, val);
    if (op === 'in') return this.in(col, val);
    return this;
  }

  order(col: string, opts: { ascending?: boolean } = {}) {
    this.orders.push({ col: sanitizeIdent(col), asc: opts.ascending !== false });
    return this;
  }

  limit(n: number) { this.limitCount = n; return this; }
  range(from: number, to: number) {
    this.offsetCount = from;
    this.limitCount = Math.max(0, to - from + 1);
    return this;
  }

  single() { this.singleMode = 'single'; return this; }
  maybeSingle() { this.singleMode = 'maybeSingle'; return this; }
  throwOnError() { return this; }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async hydrateRelations(rows: Record<string, any>[]): Promise<Record<string, any>[]> {
    if (rows.length === 0) return rows;
    // Match relation tokens like "profiles:user_id(*)" or "payments(amount, status)"
    const relRe = /([a-zA-Z0-9_]+)(?::([a-zA-Z0-9_]+))?\(([^)]+)\)/g;
    const matches = Array.from(this.selectCols.matchAll(relRe));
    if (matches.length === 0) return rows;

    for (const m of matches) {
      const relTable = sanitizeIdent(m[1]);
      const fkHint = m[2] ? sanitizeIdent(m[2]) : null;
      const targetTable = relTable === 'profiles' && fkHint ? 'profiles' : relTable;

      // Case 1: belongsTo (row has fkHint like user_id -> profiles.id)
      if (fkHint && fkHint in rows[0]) {
        const ids = Array.from(new Set(rows.map((r) => r[fkHint]).filter(Boolean)));
        if (ids.length === 0) continue;
        const related = await queryAll(`SELECT * FROM "${targetTable}" WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
        const byId = new Map(related.map((r) => [r.id, hydrateRow(r)]));
        for (const r of rows) {
          r[relTable] = r[fkHint] ? byId.get(r[fkHint]) ?? null : null;
        }
      } else {
        // Case 2: hasMany (related table has <parent_singular>_id)
        const parentFk = this.table.endsWith('s') ? `${this.table.slice(0, -1)}_id` : `${this.table}_id`;
        const ids = Array.from(new Set(rows.map((r) => r.id).filter(Boolean)));
        if (ids.length === 0) continue;
        try {
          const related = await queryAll(
            `SELECT * FROM "${targetTable}" WHERE "${parentFk}" IN (${ids.map(() => '?').join(',')})`,
            ids
          );
          const grouped = new Map<string, any[]>();
          for (const rel of related) {
            const pid = rel[parentFk];
            if (!grouped.has(pid)) grouped.set(pid, []);
            grouped.get(pid)!.push(hydrateRow(rel));
          }
          for (const r of rows) {
            r[relTable] = grouped.get(r.id) ?? [];
          }
        } catch {
          for (const r of rows) r[relTable] = [];
        }
      }
    }
    return rows;
  }

  private async execute(): Promise<{ data: any; error: any; count?: number }> {
    try {
      const db = await getDb();

      if (this.mode === 'select') {
        const where = buildWhereClause(this.filters);
        let count: number | undefined = undefined;
        if (this.selectOpts.count === 'exact') {
          const cRow = await queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM "${this.table}" ${where.sql}`, where.params);
          count = Number(cRow?.cnt ?? 0);
        }
        if (this.selectOpts.head) {
          return { data: null, error: null, count };
        }

        let sql = `SELECT * FROM "${this.table}" ${where.sql}`;
        if (this.orders.length > 0) {
          sql += ` ORDER BY ${this.orders.map((o) => `"${o.col}" ${o.asc ? 'ASC' : 'DESC'}`).join(', ')}`;
        }
        if (this.limitCount !== null) sql += ` LIMIT ${Number(this.limitCount)}`;
        if (this.offsetCount !== null) sql += ` OFFSET ${Number(this.offsetCount)}`;

        let rows = (await queryAll(sql, where.params)).map(hydrateRow);
        rows = await this.hydrateRelations(rows);

        if (this.singleMode === 'single') {
          if (rows.length === 0) return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
          return { data: rows[0], error: null, count };
        }
        if (this.singleMode === 'maybeSingle') {
          return { data: rows[0] ?? null, error: null, count };
        }
        return { data: rows, error: null, count };
      }

      if (this.mode === 'insert' || this.mode === 'upsert') {
        const inserted: any[] = [];
        for (const rawRow of this.payload) {
          const row = { ...rawRow };
          if (!row.id) row.id = crypto.randomUUID();
          const cols = Object.keys(row).map(sanitizeIdent);
          const vals = cols.map((c) => serializeValue(row[c]));
          const placeholders = cols.map(() => '?').join(', ');
          if (this.mode === 'upsert') {
            const updateCols = cols.filter((c) => c !== this.upsertConflict);
            const updateSql = updateCols.map((c) => `"${c}" = excluded."${c}"`).join(', ');
            db.run(
              `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders})
               ON CONFLICT("${this.upsertConflict}") DO UPDATE SET ${updateSql}`,
              vals
            );
          } else {
            db.run(
              `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders})`,
              vals
            );
          }
          inserted.push(row);
        }
        persistDb(this.table);
        if (!this.returnData) return { data: null, error: null };
        if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: inserted, error: null };
      }

      if (this.mode === 'update') {
        const where = buildWhereClause(this.filters);
        const cols = Object.keys(this.payload).map(sanitizeIdent);
        if (cols.length === 0) return { data: null, error: null };
        const setSql = cols.map((c) => `"${c}" = ?`).join(', ');
        const vals = cols.map((c) => serializeValue(this.payload[c]));
        db.run(`UPDATE "${this.table}" SET ${setSql} ${where.sql}`, [...vals, ...where.params]);
        persistDb(this.table);
        if (!this.returnData) return { data: null, error: null };
        const rows = (await queryAll(`SELECT * FROM "${this.table}" ${where.sql}`, where.params)).map(hydrateRow);
        if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
          return { data: rows[0] ?? null, error: null };
        }
        return { data: rows, error: null };
      }

      if (this.mode === 'delete') {
        const where = buildWhereClause(this.filters);
        db.run(`DELETE FROM "${this.table}" ${where.sql}`, where.params);
        persistDb(this.table);
        return { data: null, error: null };
      }

      return { data: null, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err?.message || String(err) } };
    }
  }
}

export interface CookieAdapter {
  get: (name: string) => string | undefined;
  set: (name: string, value: string, options?: any) => void;
}

export function createLocalSupabaseClient(cookieAdapter?: CookieAdapter) {
  const getSessionFromCookie = async () => {
    const token = cookieAdapter?.get(LOCAL_SESSION_COOKIE);
    return verifySessionToken(token);
  };

  return {
    from(table: string) {
      return new LocalQueryBuilder(table);
    },
    rpc(fnName: string, args?: Record<string, any>) {
      return callLocalRpc(fnName, args);
    },
    storage: {
      from(bucket: string) {
        const safeBucket = bucket.replace(/[^a-zA-Z0-9_-]/g, '');
        const bucketDir = path.join(getFilesRootDir(), safeBucket);
        fs.mkdirSync(bucketDir, { recursive: true });

        return {
          async upload(filePath: string, file: File | Blob | Buffer | ArrayBuffer) {
            try {
              const target = path.resolve(bucketDir, filePath);
              if (!target.startsWith(bucketDir)) throw new Error('Invalid file path');
              fs.mkdirSync(path.dirname(target), { recursive: true });
              let buf: Buffer;
              if (Buffer.isBuffer(file)) buf = file;
              else if (file instanceof ArrayBuffer) buf = Buffer.from(file);
              else buf = Buffer.from(await (file as Blob).arrayBuffer());
              fs.writeFileSync(target, buf);
              return { data: { path: filePath }, error: null };
            } catch (err: any) {
              return { data: null, error: { message: err?.message || String(err) } };
            }
          },
          async download(filePath: string) {
            try {
              const target = path.resolve(bucketDir, filePath);
              if (!target.startsWith(bucketDir) || !fs.existsSync(target)) {
                return { data: null, error: { message: 'File not found' } };
              }
              const buf = fs.readFileSync(target);
              return { data: new Blob([buf]), error: null };
            } catch (err: any) {
              return { data: null, error: { message: err?.message || String(err) } };
            }
          },
          async remove(paths: string[]) {
            for (const p of paths) {
              const target = path.resolve(bucketDir, p);
              if (target.startsWith(bucketDir) && fs.existsSync(target)) {
                fs.unlinkSync(target);
              }
            }
            return { data: paths, error: null };
          },
          getPublicUrl(filePath: string) {
            const encoded = filePath.split('/').map(encodeURIComponent).join('/');
            return { data: { publicUrl: `/api/local-files/${safeBucket}/${encoded}` } };
          },
          async createSignedUrl(filePath: string) {
            const encoded = filePath.split('/').map(encodeURIComponent).join('/');
            return { data: { signedUrl: `/api/local-files/${safeBucket}/${encoded}` }, error: null };
          },
          async list(prefix = '') {
            const dir = path.resolve(bucketDir, prefix);
            if (!dir.startsWith(bucketDir) || !fs.existsSync(dir)) return { data: [], error: null };
            const entries = fs.readdirSync(dir, { withFileTypes: true }).map((e) => ({ name: e.name }));
            return { data: entries, error: null };
          },
        };
      },
    },
    auth: {
      async getUser() {
        const session = await getSessionFromCookie();
        if (!session) return { data: { user: null }, error: null };
        return {
          data: {
            user: {
              id: session.id,
              email: session.email,
              app_metadata: { role: session.role, is_active: session.is_active },
              user_metadata: {},
            },
          },
          error: null,
        };
      },
      async getSession() {
        const session = await getSessionFromCookie();
        if (!session) return { data: { session: null }, error: null };
        return {
          data: {
            session: {
              user: {
                id: session.id,
                email: session.email,
                app_metadata: { role: session.role, is_active: session.is_active },
              },
            },
          },
          error: null,
        };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const row = await queryOne<any>('SELECT * FROM "profiles" WHERE LOWER(email) = LOWER(?) AND deleted_at IS NULL', [email.trim()]);
        if (!row) return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
        if (!row.is_active) return { data: { user: null, session: null }, error: { message: 'Account is inactive' } };
        if (row.password_hash) {
          if (!verifyPassword(password, row.password_hash)) {
            return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
          }
        }
        const token = await signSessionToken({
          id: row.id,
          email: row.email,
          role: row.role,
          is_active: Boolean(row.is_active),
        });
        cookieAdapter?.set(LOCAL_SESSION_COOKIE, token, {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
        });
        return {
          data: {
            user: {
              id: row.id,
              email: row.email,
              app_metadata: { role: row.role, is_active: Boolean(row.is_active) },
            },
            session: { access_token: token },
          },
          error: null,
        };
      },
      async signOut() {
        cookieAdapter?.set(LOCAL_SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
        return { error: null };
      },
      async refreshSession() {
        return { data: { session: null, user: null }, error: null };
      },
      async updateUser({ password }: { password?: string }) {
        const session = await getSessionFromCookie();
        if (!session) return { data: { user: null }, error: { message: 'Not authenticated' } };
        if (password) {
          const db = await getDb();
          db.run('UPDATE "profiles" SET "password_hash" = ?, "force_password_reset" = 0, "updated_at" = ? WHERE id = ?', [
            hashPassword(password),
            new Date().toISOString(),
            session.id,
          ]);
          persistDb('profiles');
        }
        return { data: { user: { id: session.id, email: session.email } }, error: null };
      },
      admin: {
        async createUser({ email, password, user_metadata, app_metadata }: any) {
          const id = crypto.randomUUID();
          const now = new Date().toISOString();
          const db = await getDb();
          const role = app_metadata?.role || user_metadata?.role || 'sales';
          db.run(
            `INSERT INTO "profiles" ("id", "email", "role", "first_name", "last_name", "status", "is_active", "password_hash", "created_at", "updated_at")
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              email.trim(),
              role,
              user_metadata?.first_name || '',
              user_metadata?.last_name || '',
              'active',
              1,
              password ? hashPassword(password) : hashPassword('Welcome@123'),
              now,
              now,
            ]
          );
          persistDb('profiles');
          return { data: { user: { id, email, app_metadata: { role, is_active: true } } }, error: null };
        },
        async updateUserById(uid: string, attrs: any) {
          const db = await getDb();
          const updates: string[] = [];
          const vals: any[] = [];
          if (attrs.password) {
            updates.push('"password_hash" = ?');
            vals.push(hashPassword(attrs.password));
          }
          if (attrs.app_metadata?.role) {
            updates.push('"role" = ?');
            vals.push(attrs.app_metadata.role);
          }
          if (typeof attrs.app_metadata?.is_active === 'boolean') {
            updates.push('"is_active" = ?');
            vals.push(attrs.app_metadata.is_active ? 1 : 0);
          }
          if (updates.length > 0) {
            vals.push(uid);
            db.run(`UPDATE "profiles" SET ${updates.join(', ')} WHERE id = ?`, vals);
            persistDb('profiles');
          }
          return { data: { user: { id: uid } }, error: null };
        },
        async deleteUser(uid: string) {
          const db = await getDb();
          db.run('DELETE FROM "profiles" WHERE id = ?', [uid]);
          persistDb('profiles');
          return { data: { user: null }, error: null };
        },
        async listUsers() {
          const rows = await queryAll<any>('SELECT * FROM "profiles"');
          return {
            data: {
              users: rows.map((r) => ({
                id: r.id,
                email: r.email,
                app_metadata: { role: r.role, is_active: Boolean(r.is_active) },
              })),
            },
            error: null,
          };
        },
        async getUserById(uid: string) {
          const r = await queryOne<any>('SELECT * FROM "profiles" WHERE id = ?', [uid]);
          if (!r) return { data: { user: null }, error: { message: 'User not found' } };
          return {
            data: {
              user: { id: r.id, email: r.email, app_metadata: { role: r.role, is_active: Boolean(r.is_active) } },
            },
            error: null,
          };
        },
      },
    },
  };
}
