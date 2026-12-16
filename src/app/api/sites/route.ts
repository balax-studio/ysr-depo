import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  const rows = db.prepare('SELECT * FROM sites ORDER BY id DESC').all();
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
    const db = getDb();
    const result = db.prepare('INSERT INTO sites (name, location) VALUES (?, ?)').run(name, location);
    const created = db.prepare('SELECT * FROM sites WHERE id = ?').get(result.lastInsertRowid);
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
    const db = getDb();
    db.prepare('UPDATE sites SET name = ?, location = ? WHERE id = ?').run(name, location, id);
    const updated = db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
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
  const db = getDb();
  const info = db.prepare('DELETE FROM sites WHERE id = ?').run(id);
  if (info.changes === 0) return NextResponse.json({ error: 'Şantiye bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
