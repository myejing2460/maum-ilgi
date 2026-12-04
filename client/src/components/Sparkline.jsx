import React from 'react';

/** 감정 안정도(1~10) 추이 미니 그래프 */
export default function Sparkline({ values, width = 96, height = 32, showDots = false, labels }) {
  if (!values?.length) return null;
  const pad = showDots ? 6 : 3;
  const x = (i) => (values.length === 1 ? width / 2 : pad + (i * (width - pad * 2)) / (values.length - 1));
  const y = (v) => pad + ((10 - v) * (height - pad * 2)) / 9;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values[values.length - 1];
  const color = (v) => (v >= 7 ? '#059669' : v >= 4 ? '#d97706' : '#dc2626');

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width }} role="img"
      aria-label={`감정 안정도 추이: ${values.join(', ')}점`}>
      {showDots && (
        <line x1={pad} x2={width - pad} y1={y(3.5)} y2={y(3.5)} stroke="#fecaca" strokeDasharray="3 3" />
      )}
      <path d={d} fill="none" stroke="#94a3b8" strokeWidth={showDots ? 2 : 1.5} strokeLinejoin="round" strokeLinecap="round" />
      {(showDots ? values : [last]).map((v, i) => {
        const idx = showDots ? i : values.length - 1;
        return (
          <circle key={idx} cx={x(idx)} cy={y(v)} r={showDots ? 3.5 : 2.5} fill={color(v)}>
            {labels?.[idx] && <title>{`${labels[idx]} · ${v}점`}</title>}
          </circle>
        );
      })}
    </svg>
  );
}
