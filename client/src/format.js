/** 화면 표시용 공통 포맷 함수 */

export function scoreTone(score) {
  if (score >= 7) return { label: '안정', text: 'text-emerald-700', bg: 'bg-emerald-50' };
  if (score >= 4) return { label: '보통', text: 'text-amber-700', bg: 'bg-amber-50' };
  return { label: '주의', text: 'text-red-700', bg: 'bg-red-50' };
}

export const SENTIMENT_LABEL = { positive: '긍정', neutral: '중립', negative: '부정' };

export function formatDate(iso, opts = {}) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', weekday: 'short', ...opts });
}

export function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return d === 1 ? '어제' : `${d}일 전`;
}

export function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
