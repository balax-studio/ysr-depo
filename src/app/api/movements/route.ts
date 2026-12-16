import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  const siteId = req.nextUrl.searchParams.get('site_id');
  const materialId = req.nextUrl.searchParams.get('material_id');
  const type = req.nextUrl.searchParams.get('type');

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (siteId) {
    conditions.push('m.site_id = ?');
    params.push(Number(siteId));
  }
  if (materialId) {
    conditions.push('m.material_id = ?');
    params.push(Number(materialId));
  }
  if (type && ['in', 'out', 'return'].includes(type)) {
    conditions.push('m.type = ?');
    params.push(type);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT m.*,
              mat.name AS material_name,
              mat.unit AS material_unit,
              s.name AS site_name,
              st.name AS staff_name
       FROM movements m
       LEFT JOIN materials mat ON mat.id = m.material_id
       LEFT JOIN sites s ON s.id = m.site_id
       LEFT JOIN staff st ON st.id = m.staff_id
       ${where}
       ORDER BY m.created_at DESC, m.id DESC`
    )
    .all(...params);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  try {
    const body = await req.json();
    const type = String(body.type ?? '');
    const site_id = body.site_id != null && body.site_id !== '' ? Number(body.site_id) : null;
    const staff_id = body.staff_id != null && body.staff_id !== '' ? Number(body.staff_id) : null;
    const note = String(body.note ?? '').trim();

    if (!['in', 'out', 'return'].includes(type)) {
      return NextResponse.json({ error: 'Hareket tipi in, out veya return olmalıdır.' }, { status: 400 });
    }

    const isBatch = Array.isArray(body.items);
    const items: Array<{ material_id: number; quantity: number }> = isBatch
      ? body.items.map((it: { material_id: unknown; quantity: unknown }) => ({
          material_id: Number(it.material_id),
          quantity: Number(it.quantity),
        }))
      : [{ material_id: Number(body.material_id), quantity: Number(body.quantity) }];

    if (items.length === 0 || items.some((it) => !it.material_id || Number.isNaN(it.quantity) || it.quantity <= 0)) {
      return NextResponse.json({ error: 'Geçerli malzeme ve pozitif miktar zorunludur.' }, { status: 400 });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const results: Array<{ movement: unknown; material_stock: number; is_critical: boolean }> = [];

      for (const item of items) {
        const mat = db
          .prepare('SELECT id, name, stock, min_stock FROM materials WHERE id = ?')
          .get(item.material_id) as { id: number; name: string; stock: number; min_stock: number } | undefined;

        if (!mat) {
          db.exec('ROLLBACK');
          return NextResponse.json({ error: `Malzeme bulunamadı (ID: ${item.material_id}).` }, { status: 404 });
        }

        const delta = type === 'out' ? -item.quantity : item.quantity;
        const newStock = mat.stock + delta;
        if (newStock < 0) {
          db.exec('ROLLBACK');
          return NextResponse.json(
            { error: `Yetersiz stok (${mat.name}). Mevcut stok: ${mat.stock}, talep edilen: ${item.quantity}` },
            { status: 400 }
          );
        }

        db.prepare('UPDATE materials SET stock = ? WHERE id = ?').run(newStock, item.material_id);
        const insertResult = db
          .prepare(
            'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(type, site_id, item.material_id, item.quantity, staff_id, note);

        const created = db.prepare('SELECT * FROM movements WHERE id = ?').get(insertResult.lastInsertRowid);
        results.push({
          movement: created,
          material_stock: newStock,
          is_critical: newStock <= mat.min_stock,
        });
      }

      db.exec('COMMIT');

      if (isBatch) {
        return NextResponse.json({ movements: results }, { status: 201 });
      }
      return NextResponse.json(results[0], { status: 201 });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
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
  db.exec('BEGIN IMMEDIATE');
  try {
    const mov = db
      .prepare('SELECT id, type, material_id, quantity FROM movements WHERE id = ?')
      .get(id) as { id: number; type: string; material_id: number; quantity: number } | undefined;

    if (!mov) {
      db.exec('ROLLBACK');
      return NextResponse.json({ error: 'Hareket bulunamadı.' }, { status: 404 });
    }

    const mat = db
      .prepare('SELECT id, stock FROM materials WHERE id = ?')
      .get(mov.material_id) as { id: number; stock: number } | undefined;

    if (mat) {
      const reverseDelta = mov.type === 'out' ? mov.quantity : -mov.quantity;
      const newStock = Math.max(0, mat.stock + reverseDelta);
      db.prepare('UPDATE materials SET stock = ? WHERE id = ?').run(newStock, mov.material_id);
    }

    db.prepare('DELETE FROM movements WHERE id = ?').run(id);
    db.exec('COMMIT');
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    db.exec('ROLLBACK');
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
