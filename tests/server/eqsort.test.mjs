// Xếp thiết bị theo tên máy, số trong tên theo giá trị (người dùng 17/12/2026: Máy sấy lạnh #1-2-3-4 phải liền nhau dù nhập ở hai đợt)
import test from 'node:test';
import assert from 'node:assert/strict';
import { eqCompare, eqCodeCompare } from '../../js/eqsort.js';
import { freshServer, ownerClient, uuid } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

const LIST = [
  ['TB-0031', 'Máy sấy lạnh #3'], ['TB-0007', 'Máy sấy lạnh #1'], ['TB-0032', 'Máy sấy lạnh #4'],
  ['TB-0012', 'Máy nén khí #10'], ['TB-0009', 'Máy nén khí #2'], ['TB-0008', 'Máy sấy lạnh #2'],
  ['TB-0001', 'Bình tích khí #1'], ['TB-0040', 'máy sấy lạnh #5']
];
const WANT = ['Bình tích khí #1', 'Máy nén khí #2', 'Máy nén khí #10', 'Máy sấy lạnh #1', 'Máy sấy lạnh #2', 'Máy sấy lạnh #3', 'Máy sấy lạnh #4', 'máy sấy lạnh #5'];

test('app: eqCompare xếp theo tên tự nhiên; eqCodeCompare theo mã', () => {
  const rows = LIST.map(([equipment_code, name_vi]) => ({ equipment_code, name_vi }));
  assert.deepEqual(rows.slice().sort(eqCompare).map((x) => x.name_vi), WANT);
  assert.deepEqual(rows.slice().sort(eqCodeCompare).map((x) => x.equipment_code), ['TB-0001', 'TB-0007', 'TB-0008', 'TB-0009', 'TB-0012', 'TB-0031', 'TB-0032', 'TB-0040']);
  // Không có tên Việt → tên Trung; cùng tên → theo mã
  assert.ok(eqCompare({ equipment_code: 'B', name_zh: '冷干机 2' }, { equipment_code: 'A', name_zh: '冷干机 10' }) < 0);
  assert.ok(eqCompare({ equipment_code: 'TB-2', name_vi: 'Bơm' }, { equipment_code: 'TB-10', name_vi: 'Bơm' }) < 0);
});

test('máy chủ: equipment.view và báo cáo Thiết bị xếp theo tên máy', () => {
  const c = ownerClient(freshServer());
  for (const [code, name] of LIST) ok(c.write('equipment.create', { equipment_id: uuid(), equipment_code: code, name_vi: name }));
  const v = ok(c.call('equipment.view', { page_size: 200 })).data.items.map((x) => x.name_vi);
  assert.deepEqual(v.filter((n) => WANT.includes(n)), WANT);
  const r = ok(c.call('report.run', { code: 'RPT_EQUIPMENT', filters: {} })).data.rows.map((x) => x.name_vi);
  assert.deepEqual(r.filter((n) => WANT.includes(n)), WANT);
});
