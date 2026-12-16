import { NextRequest, NextResponse } from 'next/server';
import { execute, queryAll, queryOne } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const rows = await queryAll('SELECT * FROM sites ORDER BY id DESC');
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const location = String(body.location ?? '').trim();
    if (!name || !location) {
      return NextResponse.json({ error: 'Şantiye adı ve konum zorunludur.' }, { status: 400 });
    }
    const result = await execute('INSERT INTO sites (name, location) VALUES (?, ?)', [name, location]);
    const created = await queryOne('SELECT * FROM sites WHERE id = ?', [result.lastInsertRowid]);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: 'Geçersiz ID.' }, { status: 400 });
    const name = String(body.name ?? '').trim();
    const location = String(body.location ?? '').trim();
    if (!name || !location) {
      return NextResponse.json({ error: 'Şantiye adı ve konum zorunludur.' }, { status: 400 });
    }
    await execute('UPDATE sites SET name = ?, location = ? WHERE id = ?', [name, location, id]);
    const updated = await queryOne('SELECT * FROM sites WHERE id = ?', [id]);
    if (!updated) return NextResponse.json({ error: 'Şantiye bulunamadı.' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: 'Geçersiz ID.' }, { status: 400 });
  const info = await execute('DELETE FROM sites WHERE id = ?', [id]);
  if (info.changes === 0) return NextResponse.json({ error: 'Şantiye bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
