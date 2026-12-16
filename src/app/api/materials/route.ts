import { NextRequest, NextResponse } from 'next/server';
import { execute, queryAll, queryOne } from '@/lib/db';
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
  const criticalOnly = req.nextUrl.searchParams.get('critical') === 'true';
  const rows = await queryAll<MaterialRow>('SELECT * FROM materials ORDER BY id DESC');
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

    const result = await execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
      name,
      unit,
      stock,
      min_stock,
    ]);
    const created = (await queryOne<MaterialRow>('SELECT * FROM materials WHERE id = ?', [
      result.lastInsertRowid,
    ])) as MaterialRow;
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

    const existing = await queryOne<MaterialRow>('SELECT * FROM materials WHERE id = ?', [id]);
    if (!existing) return NextResponse.json({ error: 'Malzeme bulunamadı.' }, { status: 404 });

    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    const unit = body.unit !== undefined ? String(body.unit).trim() : existing.unit;
    const min_stock = body.min_stock !== undefined ? Number(body.min_stock) : existing.min_stock;
    if (!name || !unit || Number.isNaN(min_stock) || min_stock < 0) {
      return NextResponse.json({ error: 'Geçersiz malzeme bilgileri.' }, { status: 400 });
    }

    await execute('UPDATE materials SET name = ?, unit = ?, min_stock = ? WHERE id = ?', [name, unit, min_stock, id]);
    const updated = (await queryOne<MaterialRow>('SELECT * FROM materials WHERE id = ?', [id])) as MaterialRow;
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
  const info = await execute('DELETE FROM materials WHERE id = ?', [id]);
  if (info.changes === 0) return NextResponse.json({ error: 'Malzeme bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
