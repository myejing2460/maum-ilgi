import React from 'react';

const SENTIMENT_CONFIG = {
  positive: { label: '긍정', color: 'text-emerald-600 bg-emerald-50 border-emerald-200', icon: '😊' },
  neutral:  { label: '중립', color: 'text-amber-600 bg-amber-50 border-amber-200',     icon: '😐' },
  negative: { label: '부정', color: 'text-rose-600 bg-rose-50 border-rose-200',         icon: '😔' },
};

/**
 * 감성 분석 결과 카드
 * @param {{ sentiment: string, confidence: {positive, neutral, negative} }} props
 */
export default function EmotionCard({ sentiment, confidence }) {
  const cfg = SENTIMENT_CONFIG[sentiment] || SENTIMENT_CONFIG.neutral;

  return (
    <div className={`border rounded-2xl p-5 ${cfg.color}`}>
      <div className="flex items-center gap-3 mb-4">
        <span className="text-4xl">{cfg.icon}</span>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide opacity-70">주요 감정</p>
          <p className="text-xl font-bold">{cfg.label}</p>
        </div>
      </div>

      {/* 신뢰도 바 */}
      <div className="space-y-2">
        {Object.entries({ positive: '긍정', neutral: '중립', negative: '부정' }).map(([key, label]) => {
          const pct = Math.round((confidence[key] || 0) * 100);
          const barColor =
            key === 'positive' ? 'bg-emerald-400' :
            key === 'neutral'  ? 'bg-amber-400' : 'bg-rose-400';
          return (
            <div key={key} className="flex items-center gap-2 text-sm">
              <span className="w-8 opacity-70">{label}</span>
              <div className="flex-1 h-2 bg-white bg-opacity-60 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
              </div>
              <span className="w-8 text-right font-medium">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
