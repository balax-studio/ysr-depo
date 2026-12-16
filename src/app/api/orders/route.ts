import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const VALID_STATUSES = ['Sipariş Verildi', 'Yolda', 'Teslim Alındı', 'İptal'] as const;

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT o.*,
              mat.name AS material_name,
              mat.unit AS material_unit,
              s.name AS site_name,
              st.name AS ordered_by_name
       FROM orders o
       LEFT JOIN materials mat ON mat.id = o.material_id
       LEFT JOIN sites s ON s.id = o.site_id
       LEFT JOIN staff st ON st.id = o.ordered_by_staff_id
       ORDER BY o.created_at DESC, o.id DESC`
    )
    .all();
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const material_id = Number(body.material_id);
    const site_id = body.site_id != null && body.site_id !== '' ? Number(body.site_id) : null;
    const ordered_by_staff_id =
      body.ordered_by_staff_id != null && body.ordered_by_staff_id !== '' ? Number(body.ordered_by_staff_id) : null;
    const quantity = Number(body.quantity);
    const status = String(body.status ?? 'Sipariş Verildi');
    const note = String(body.note ?? '').trim();

    if (!material_id || Number.isNaN(quantity) || quantity <= 0) {
      return NextResponse.json({ error: 'Geçerli malzeme ve pozitif miktar zorunludur.' }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: 'Geçersiz sipariş durumu.' }, { status: 400 });
    }

    const db = getDb();
    const result = db
      .prepare(
        'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(material_id, site_id, ordered_by_staff_id, quantity, status, note);
    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const db = getDb();
  try {
    const body = await req.json();
    const id = Number(body.id);
    const status = String(body.status ?? '');
    const createMovement = body.create_movement === true;

    if (!id || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: 'Geçerli sipariş ID ve durumu zorunludur.' }, { status: 400 });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const order = db
        .prepare('SELECT * FROM orders WHERE id = ?')
        .get(id) as
        | {
            id: number;
            material_id: number;
            site_id: number | null;
            ordered_by_staff_id: number | null;
            quantity: number;
            status: string;
          }
        | undefined;

      if (!order) {
        db.exec('ROLLBACK');
        return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 });
      }

      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);

      let movementCreated: unknown = null;
      if (status === 'Teslim Alındı' && createMovement) {
        const movRes = db
          .prepare(
            'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(
            'in',
            order.site_id,
            order.material_id,
            order.quantity,
            order.ordered_by_staff_id,
            `Sipariş #${order.id} teslim alındı`
          );
        db.prepare('UPDATE materials SET stock = stock + ? WHERE id = ?').run(order.quantity, order.material_id);
        movementCreated = db.prepare('SELECT * FROM movements WHERE id = ?').get(movRes.lastInsertRowid);
      }

      const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      db.exec('COMMIT');
      return NextResponse.json(movementCreated ? { ...updated, movement: movementCreated } : updated);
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
  const info = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  if (info.changes === 0) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
