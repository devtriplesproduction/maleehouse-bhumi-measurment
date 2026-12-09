import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { table, select, filters = [], singleMode } = body;
    if (!table || typeof table !== 'string') {
      return NextResponse.json({ data: null, error: { message: 'Missing table' } }, { status: 400 });
    }

    const supabase: any = await createClient();
    let q = supabase.from(table).select(select || '*');
    for (const f of filters) {
      if (f.op === 'eq') q = q.eq(f.col, f.val);
      else if (f.op === 'neq') q = q.neq(f.col, f.val);
      else if (f.op === 'in') q = q.in(f.col, f.val);
      else if (f.op === 'is') q = q.is(f.col, f.val);
    }
    if (singleMode === 'single') q = q.single();
    else if (singleMode === 'maybeSingle') q = q.maybeSingle();

    const result = await q;
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ data: null, error: { message: err?.message || String(err) } }, { status: 500 });
  }
}
