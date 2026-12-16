import { NextRequest, NextResponse } from 'next/server';
import { queryAll } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const TYPE_LABELS: Record<string, string> = {
  in: 'Giriş',
  out: 'Çıkış',
  return: 'İade',
};

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const siteId = req.nextUrl.searchParams.get('site_id');
    const startDate = req.nextUrl.searchParams.get('start_date');
    const endDate = req.nextUrl.searchParams.get('end_date');

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (siteId) {
      conditions.push('m.site_id = ?');
      params.push(Number(siteId));
    }
    if (startDate) {
      conditions.push('DATE(m.created_at) >= DATE(?)');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(m.created_at) <= DATE(?)');
      params.push(endDate);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await queryAll<{
      id: number;
      type: string;
      material_name: string;
      material_unit: string;
      quantity: number;
      site_name: string;
      staff_name: string;
      note: string;
      created_at: string;
    }>(
      `SELECT m.id,
              m.type,
              mat.name AS material_name,
              mat.unit AS material_unit,
              m.quantity,
              COALESCE(s.name, 'Ana Depo') AS site_name,
              COALESCE(st.name, '-') AS staff_name,
              m.note,
              m.created_at
       FROM movements m
       LEFT JOIN materials mat ON mat.id = m.material_id
       LEFT JOIN sites s ON s.id = m.site_id
       LEFT JOIN staff st ON st.id = m.staff_id
       ${where}
       ORDER BY m.created_at DESC, m.id DESC`,
      params
    );

    const header = ['ID', 'İşlem Tipi', 'Malzeme', 'Birim', 'Miktar', 'Şantiye', 'Personel', 'Not', 'Tarih'];
    const lines = [
      header.map(csvEscape).join(','),
      ...rows.map((r) =>
        [
          r.id,
          TYPE_LABELS[r.type] ?? r.type,
          r.material_name,
          r.material_unit,
          r.quantity,
          r.site_name,
          r.staff_name,
          r.note,
          r.created_at,
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];

    const csv = '\uFEFF' + lines.join('\r\n');
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="depo-hareketleri.csv"',
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
