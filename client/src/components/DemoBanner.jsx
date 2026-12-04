import React, { useState } from 'react';
import { IS_DEMO } from '../api.js';
import { resetDemo } from '../demo/db.js';

/** 모든 화면 상단의 데모 고지 띠 */
export default function DemoBanner() {
  const [busy, setBusy] = useState(false);
  if (!IS_DEMO) return null;

  async function handleReset() {
    if (!window.confirm('데모 데이터를 처음 상태로 되돌릴까요?\n작성한 일기, 열람 기록, 본인 확인 설정이 모두 지워져요.')) return;
    setBusy(true);
    await resetDemo();
    window.location.hash = '#/login';
    window.location.reload();
  }

  return (
    <div className="bg-gray-900 text-gray-100 text-xs px-4 py-1.5 flex items-center justify-center gap-3">
      <span className="truncate">
        <strong className="font-semibold">포트폴리오용 데모</strong>
        <span className="opacity-80"> · 가상 데이터</span>
        <span className="opacity-80 hidden sm:inline"> · 입력한 내용은 이 브라우저에만 저장돼요</span>
      </span>
      <button
        onClick={handleReset}
        disabled={busy}
        className="shrink-0 underline underline-offset-2 opacity-80 hover:opacity-100 min-h-[28px]"
      >
        데모 초기화
      </button>
    </div>
  );
}
