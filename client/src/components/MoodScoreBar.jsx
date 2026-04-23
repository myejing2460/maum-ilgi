import React from 'react';

/**
 * 감정 안정도 점수 바 (1–10)
 * @param {{ score: number }} props
 */
export default function MoodScoreBar({ score }) {
  const pct = ((score - 1) / 9) * 100;

  const color =
    score >= 7 ? 'from-green-400 to-emerald-500' :
    score >= 4 ? 'from-yellow-400 to-amber-500' :
                 'from-red-400 to-rose-500';

  const label =
    score >= 7 ? '안정' :
    score >= 4 ? '보통' : '주의 필요';

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm font-medium">
        <span className="text-gray-600">감정 안정도</span>
        <span className={score >= 7 ? 'text-emerald-600' : score >= 4 ? 'text-amber-600' : 'text-red-600'}>
          {label} ({score}/10)
        </span>
      </div>
      <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
