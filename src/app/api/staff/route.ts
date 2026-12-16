import { NextRequest, NextResponse } from 'next/server';
import { execute, queryAll, queryOne } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const rows = await queryAll('SELECT * FROM staff ORDER BY id DESC');
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const role = String(body.role ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    if (!name || !role) {
      return NextResponse.json({ error: 'Personel adı ve görevi zorunludur.' }, { status: 400 });
    }
    const result = await execute('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)', [name, role, phone]);
    const created = await queryOne('SELECT * FROM staff WHERE id = ?', [result.lastInsertRowid]);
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
    const role = String(body.role ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    if (!name || !role) {
      return NextResponse.json({ error: 'Personel adı ve görevi zorunludur.' }, { status: 400 });
    }
    await execute('UPDATE staff SET name = ?, role = ?, phone = ? WHERE id = ?', [name, role, phone, id]);
    const updated = await queryOne('SELECT * FROM staff WHERE id = ?', [id]);
    if (!updated) return NextResponse.json({ error: 'Personel bulunamadı.' }, { status: 404 });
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
  const info = await execute('DELETE FROM staff WHERE id = ?', [id]);
  if (info.changes === 0) return NextResponse.json({ error: 'Personel bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
