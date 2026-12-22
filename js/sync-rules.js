// Quy tắc đồng bộ thuần (không đụng IndexedDB, không gọi mạng) — d4.56

/**
 * Độ lệch ngày "hôm nay" của máy chủ so với máy này. Lệch đúng 1 ngày mà giờ máy đang sát nửa đêm (±10 phút) là do phản hồi vắt qua 0 giờ
 * hoặc hai đồng hồ lệch nhau vài phút, không phải sai ngày (trước đây app giữ "hôm qua" tới lần đồng bộ sau) → giữ độ lệch cũ `prev`.
 */
export function dayOffset(serverToday, localToday, localMinutes, prev = 0) {
  const re = /^(\d{4})-(\d{2})-(\d{2})/;
  const a = re.exec(String(localToday || '')), b = re.exec(String(serverToday || ''));
  if (!a || !b) return 0;
  const n = Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000);
  const p = Number(prev) || 0;
  if ((n - p === -1 && localMinutes < 10) || (n - p === 1 && localMinutes >= 1430)) return p;
  return n;
}

/**
 * Hai lần bấm Lưu có cùng nội dung không: mã do app tự tạo mỗi lần bấm (made) và giờ tự điền lúc bấm không tính.
 * made(id) → true nếu mã này do chính app vừa tạo.
 */
const AUTO_TIME = new Set(['reported_at', 'occurred_at']);
export function sameSig(payload, made) {
  return JSON.stringify(payload, (k, v) => (AUTO_TIME.has(k) ? undefined : typeof v === 'string' && made(v) ? '#' : v));
}
