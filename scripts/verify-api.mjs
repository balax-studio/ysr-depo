import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 3099;
const BASE = `http://127.0.0.1:${PORT}`;
const TEST_DB = path.join(process.cwd(), 'data', `verify-test-${Date.now()}.db`);

if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);

const server = spawn('npx', ['next', 'dev', '-p', String(PORT)], {
  env: { ...process.env, DEPO_DB_PATH: TEST_DB },
  shell: true,
  stdio: 'pipe',
});

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/sites`);
      if (res.status === 401 || res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Server did not start within timeout');
}

async function runTests() {
  await waitForServer();

  // 0. Unauthenticated check -> 401
  const unauthRes = await fetch(`${BASE}/api/materials`);
  assert.equal(unauthRes.status, 401, 'Unauthenticated GET /api/materials must return 401');

  // Login as yasar/yasar
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'yasar', password: 'yasar' }),
  });
  assert.equal(loginRes.status, 200, 'Login with yasar/yasar must succeed');
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const cookiePair = setCookie.split(';')[0];
  assert.ok(cookiePair.startsWith('ysr_session='), 'Login must set ysr_session cookie');

  const authFetch = (url, opts = {}) =>
    fetch(url, {
      ...opts,
      headers: { ...(opts.headers || {}), Cookie: cookiePair },
    });

  // 1. Sites CRUD
  const sitesRes = await authFetch(`${BASE}/api/sites`);
  assert.equal(sitesRes.status, 200);
  const sites = await sitesRes.json();
  assert.ok(sites.length >= 3, 'Seeded sites should exist');

  const createSiteRes = await authFetch(`${BASE}/api/sites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Şantiyesi', location: 'Beşiktaş / İstanbul' }),
  });
  assert.equal(createSiteRes.status, 201);
  const createdSite = await createSiteRes.json();
  assert.equal(createdSite.name, 'Test Şantiyesi');

  const patchSiteRes = await authFetch(`${BASE}/api/sites`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: createdSite.id, name: 'Güncel Şantiye', location: 'Şişli / İstanbul' }),
  });
  assert.equal(patchSiteRes.status, 200);
  const patchedSite = await patchSiteRes.json();
  assert.equal(patchedSite.name, 'Güncel Şantiye');

  const delSiteRes = await authFetch(`${BASE}/api/sites?id=${createdSite.id}`, { method: 'DELETE' });
  assert.equal(delSiteRes.status, 200);

  // 2. Staff CRUD
  const staffRes = await authFetch(`${BASE}/api/staff`);
  assert.equal(staffRes.status, 200);
  const staff = await staffRes.json();
  assert.ok(staff.length >= 4, 'Seeded staff should exist');

  // 3. Materials & Critical Stock Detection
  const matsRes = await authFetch(`${BASE}/api/materials`);
  assert.equal(matsRes.status, 200);
  const mats = await matsRes.json();
  const critical = mats.filter((m) => m.is_critical);
  assert.ok(critical.length >= 1, 'At least one seeded material should be critical');

  const newMatRes = await authFetch(`${BASE}/api/materials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Tuğla', unit: 'Adet', stock: 100, min_stock: 50 }),
  });
  assert.equal(newMatRes.status, 201);
  const newMat = await newMatRes.json();
  assert.equal(newMat.stock, 100);
  assert.equal(newMat.is_critical, false);

  // 4. Movements: in (+50 -> 150), out (-120 -> 30, critical!), return (+25 -> 55, not critical!)
  const inRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'in', material_id: newMat.id, quantity: 50, staff_id: staff[0].id, note: 'Giriş' }),
  });
  assert.equal(inRes.status, 201);
  assert.equal((await inRes.json()).material_stock, 150);

  const outRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'out',
      site_id: sites[0].id,
      material_id: newMat.id,
      quantity: 120,
      staff_id: staff[0].id,
      note: 'Çıkış',
    }),
  });
  assert.equal(outRes.status, 201);
  const outData = await outRes.json();
  assert.equal(outData.material_stock, 30);
  assert.equal(outData.is_critical, true);

  // Insufficient stock check
  const overOutRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'out', site_id: sites[0].id, material_id: newMat.id, quantity: 999 }),
  });
  assert.equal(overOutRes.status, 400);

  const retRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'return',
      site_id: sites[0].id,
      material_id: newMat.id,
      quantity: 25,
      staff_id: staff[0].id,
      note: 'İade',
    }),
  });
  assert.equal(retRes.status, 201);
  const retData = await retRes.json();
  assert.equal(retData.material_stock, 55);
  assert.equal(retData.is_critical, false);

  // 4b. Material PATCH
  const patchMatRes = await authFetch(`${BASE}/api/materials`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: newMat.id, name: 'Test Tuğla v2', unit: 'Adet', min_stock: 40 }),
  });
  assert.equal(patchMatRes.status, 200);
  const patchedMat = await patchMatRes.json();
  assert.equal(patchedMat.name, 'Test Tuğla v2');
  assert.equal(patchedMat.min_stock, 40);

  // 4c. Batch movements + atomic rollback on insufficient stock
  const batchRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'in',
      site_id: sites[0].id,
      staff_id: staff[0].id,
      note: 'Toplu giriş',
      items: [
        { material_id: newMat.id, quantity: 10 },
        { material_id: mats[0].id, quantity: 5 },
      ],
    }),
  });
  assert.equal(batchRes.status, 201);
  const batchData = await batchRes.json();
  assert.equal(batchData.movements.length, 2);
  assert.equal(batchData.movements[0].material_stock, 65);

  // Batch out where second item exceeds stock -> entire batch rolls back
  const batchFailRes = await authFetch(`${BASE}/api/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'out',
      site_id: sites[0].id,
      staff_id: staff[0].id,
      note: 'Hatalı toplu çıkış',
      items: [
        { material_id: newMat.id, quantity: 5 },
        { material_id: newMat.id, quantity: 99999 },
      ],
    }),
  });
  assert.equal(batchFailRes.status, 400);

  // 4d. Movement DELETE & stock reversal
  const createdMovId = batchData.movements[0].movement.id;
  const delMovRes = await authFetch(`${BASE}/api/movements?id=${createdMovId}`, { method: 'DELETE' });
  assert.equal(delMovRes.status, 200);
  const matsAfterDel = await (await authFetch(`${BASE}/api/materials`)).json();
  const matAfterDel = matsAfterDel.find((m) => m.id === newMat.id);
  assert.equal(matAfterDel.stock, 55, 'Stock should revert from 65 back to 55 after deleting +10 in movement');

  // 5. Orders CRUD & status update + create_movement: true
  const orderRes = await authFetch(`${BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      material_id: newMat.id,
      site_id: sites[0].id,
      ordered_by_staff_id: staff[0].id,
      quantity: 200,
      note: 'Test siparişi',
    }),
  });
  assert.equal(orderRes.status, 201);
  const order = await orderRes.json();
  assert.equal(order.status, 'Sipariş Verildi');

  const patchOrderRes = await authFetch(`${BASE}/api/orders`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: order.id, status: 'Teslim Alındı', create_movement: true }),
  });
  assert.equal(patchOrderRes.status, 200);
  const deliveredOrder = await patchOrderRes.json();
  assert.equal(deliveredOrder.status, 'Teslim Alındı');
  assert.ok(deliveredOrder.movement, 'Delivery with create_movement:true should create a movement');

  const matsAfterOrder = await (await authFetch(`${BASE}/api/materials`)).json();
  const matAfterOrder = matsAfterOrder.find((m) => m.id === newMat.id);
  assert.equal(matAfterOrder.stock, 255, 'Stock should increase from 55 to 255 on order delivery');

  // 6. CSV Export with UTF-8 BOM
  const exportRes = await authFetch(`${BASE}/api/export?site_id=${sites[0].id}`);
  assert.equal(exportRes.status, 200);
  const buf = Buffer.from(await exportRes.arrayBuffer());
  assert.equal(buf[0], 0xef, 'CSV must start with UTF-8 BOM');
  assert.equal(buf[1], 0xbb);
  assert.equal(buf[2], 0xbf);
  const csvText = buf.toString('utf8');
  assert.ok(csvText.includes('İşlem Tipi'), 'CSV header should contain Turkish characters');

  console.log('ALL VERIFY-API CHECKS PASSED');
}

try {
  await runTests();
} finally {
  server.kill('SIGTERM');
  if (fs.existsSync(TEST_DB)) {
    try {
      fs.unlinkSync(TEST_DB);
    } catch {
      // ignore if locked briefly on Windows
    }
  }
}

