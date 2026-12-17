/* Xếp thiết bị theo tên máy, số trong tên theo giá trị (Máy sấy lạnh #2 trước #10),
   cùng tên thì theo mã. Thuần (không DOM) — dùng cả ở test Node. */
let coll = null;
function collator() {
  if (coll === null) {
    try { coll = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' }); } catch (e) { coll = false; }
  }
  return coll;
}
export function natCompare(a, b) {
  const x = String(a == null ? '' : a).normalize('NFC').trim();
  const y = String(b == null ? '' : b).normalize('NFC').trim();
  const c = collator();
  if (c) return c.compare(x, y);
  return x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
}
/** Tên dùng để xếp: tên Việt, không có thì tên Trung, không có thì mã */
export function eqSortName(e) {
  if (!e) return '';
  return e.name_vi || e.name_zh || e.equipment_code || '';
}
/** So sánh hai thiết bị: theo tên tự nhiên, rồi theo mã (tự nhiên) */
export function eqCompare(a, b) {
  return natCompare(eqSortName(a), eqSortName(b)) || natCompare(a && a.equipment_code, b && b.equipment_code);
}
/** So sánh theo mã (tự nhiên) */
export function eqCodeCompare(a, b) {
  return natCompare(a && a.equipment_code, b && b.equipment_code) || natCompare(eqSortName(a), eqSortName(b));
}
