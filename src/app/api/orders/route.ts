import { NextRequest, NextResponse } from 'next/server';
import { execute, queryAll, queryOne, withTransaction } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const VALID_STATUSES = ['Sipariş Verildi', 'Yolda', 'Teslim Alındı', 'İptal'] as const;

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const rows = await queryAll(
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
  );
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

    const result = await execute(
      'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note) VALUES (?, ?, ?, ?, ?, ?)',
      [material_id, site_id, ordered_by_staff_id, quantity, status, note]
    );
    const created = await queryOne('SELECT * FROM orders WHERE id = ?', [result.lastInsertRowid]);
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
    const status = String(body.status ?? '');
    const createMovement = body.create_movement === true;

    if (!id || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: 'Geçerli sipariş ID ve durumu zorunludur.' }, { status: 400 });
    }

    const outcome = await withTransaction(async (tx) => {
      const order = await tx.queryOne<{
        id: number;
        material_id: number;
        site_id: number | null;
        ordered_by_staff_id: number | null;
        quantity: number;
        status: string;
      }>('SELECT * FROM orders WHERE id = ?', [id]);

      if (!order) {
        return { error: 'Sipariş bulunamadı.', status: 404 as const };
      }

      await tx.execute('UPDATE orders SET status = ? WHERE id = ?', [status, id]);

      let movementCreated: unknown = null;
      if (status === 'Teslim Alındı' && createMovement) {
        const movRes = await tx.execute(
          'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note) VALUES (?, ?, ?, ?, ?, ?)',
          ['in', order.site_id, order.material_id, order.quantity, order.ordered_by_staff_id, `Sipariş #${order.id} teslim alındı`]
        );
        await tx.execute('UPDATE materials SET stock = stock + ? WHERE id = ?', [order.quantity, order.material_id]);
        movementCreated = await tx.queryOne('SELECT * FROM movements WHERE id = ?', [movRes.lastInsertRowid]);
      }

      const updated = await tx.queryOne('SELECT * FROM orders WHERE id = ?', [id]);
      return { data: movementCreated ? { ...updated, movement: movementCreated } : updated };
    });

    if ('error' in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome.data);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: 'Geçersiz ID.' }, { status: 400 });
  const info = await execute('DELETE FROM orders WHERE id = ?', [id]);
  if (info.changes === 0) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
