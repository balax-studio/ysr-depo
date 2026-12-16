import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

interface MaterialRow {
  id: number;
  name: string;
  unit: string;
  stock: number;
  min_stock: number;
  created_at: string;
}

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  const criticalOnly = req.nextUrl.searchParams.get('critical') === 'true';
  const rows = db.prepare('SELECT * FROM materials ORDER BY id DESC').all() as unknown as MaterialRow[];
  const enriched = rows.map((r) => ({
    ...r,
    is_critical: r.stock <= r.min_stock,
  }));
  return NextResponse.json(criticalOnly ? enriched.filter((r) => r.is_critical) : enriched);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const unit = String(body.unit ?? '').trim();
    const stock = Number(body.stock ?? 0);
    const min_stock = Number(body.min_stock ?? 0);

    if (!name || !unit) {
      return NextResponse.json({ error: 'Malzeme adı ve birimi zorunludur.' }, { status: 400 });
    }
    if (Number.isNaN(stock) || stock < 0 || Number.isNaN(min_stock) || min_stock < 0) {
      return NextResponse.json({ error: 'Stok ve minimum stok negatif olamaz.' }, { status: 400 });
    }

    const db = getDb();
    const result = db
      .prepare('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)')
      .run(name, unit, stock, min_stock);
    const created = db.prepare('SELECT * FROM materials WHERE id = ?').get(result.lastInsertRowid) as unknown as MaterialRow;
    return NextResponse.json({ ...created, is_critical: created.stock <= created.min_stock }, { status: 201 });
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
    const unit = String(body.unit ?? '').trim();
    const min_stock = Number(body.min_stock ?? 0);
    if (!name || !unit || Number.isNaN(min_stock) || min_stock < 0) {
      return NextResponse.json({ error: 'Geçersiz malzeme bilgileri.' }, { status: 400 });
    }
    const db = getDb();
    db.prepare('UPDATE materials SET name = ?, unit = ?, min_stock = ? WHERE id = ?').run(name, unit, min_stock, id);
    const updated = db.prepare('SELECT * FROM materials WHERE id = ?').get(id) as unknown as MaterialRow | undefined;
    if (!updated) return NextResponse.json({ error: 'Malzeme bulunamadı.' }, { status: 404 });
    return NextResponse.json({ ...updated, is_critical: updated.stock <= updated.min_stock });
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
  const info = db.prepare('DELETE FROM materials WHERE id = ?').run(id);
  if (info.changes === 0) return NextResponse.json({ error: 'Malzeme bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
