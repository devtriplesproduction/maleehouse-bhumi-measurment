"use client";

class BrowserLocalQuery {
  private table: string;
  private selectCols = "*";
  private filters: Array<{ op: string; col: string; val: any }> = [];
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(table: string) {
    this.table = table;
  }

  select(cols = "*") {
    this.selectCols = cols;
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push({ op: "eq", col, val });
    return this;
  }
  neq(col: string, val: any) {
    this.filters.push({ op: "neq", col, val });
    return this;
  }
  in(col: string, val: any[]) {
    this.filters.push({ op: "in", col, val });
    return this;
  }
  is(col: string, val: any) {
    this.filters.push({ op: "is", col, val });
    return this;
  }
  order() { return this; }
  limit() { return this; }
  single() {
    this.singleMode = "single";
    return this;
  }
  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return fetch("/api/local-db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: this.table,
        select: this.selectCols,
        filters: this.filters,
        singleMode: this.singleMode,
      }),
    })
      .then((r) => r.json())
      .then(onfulfilled, onrejected);
  }
}

const authListeners = new Set<(event: string, session: any) => void>();

export function createClient(): any {
  return {
    from(table: string) {
      return new BrowserLocalQuery(table);
    },
    channel() {
      const ch: any = {
        on() { return ch; },
        subscribe(cb?: (status: string) => void) {
          if (cb) setTimeout(() => cb("SUBSCRIBED"), 0);
          return ch;
        },
        track() { return Promise.resolve(); },
        presenceState() { return {}; },
        unsubscribe() { return Promise.resolve(); },
      };
      return ch;
    },
    removeChannel() {
      return Promise.resolve();
    },
    auth: {
      onAuthStateChange(cb: (event: string, session: any) => void) {
        authListeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe() {
                authListeners.delete(cb);
              },
            },
          },
        };
      },
      async getUser() {
        return { data: { user: null }, error: null };
      },
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async signOut() {
        authListeners.forEach((cb) => cb("SIGNED_OUT", null));
        return { error: null };
      },
    },
  };
}
