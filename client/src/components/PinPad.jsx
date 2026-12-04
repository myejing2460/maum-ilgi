import React, { useEffect, useState } from 'react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/**
 * 6자리 PIN 입력 키패드 (화면 키패드 + 키보드 숫자 입력)
 * @param {{ onComplete: (pin: string) => void, disabled?: boolean, error?: string, resetKey?: any }} props
 */
export default function PinPad({ onComplete, disabled, error, resetKey }) {
  const [pin, setPin] = useState('');

  useEffect(() => setPin(''), [resetKey]);

  function press(k) {
    if (disabled) return;
    if (k === 'del') return setPin(pin.slice(0, -1));
    if (!/^\d$/.test(k) || pin.length >= 6) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 6) setTimeout(() => onComplete(next), 120);
  }

  useEffect(() => {
    function onKey(e) {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-5">
      <div className={`flex justify-center gap-3 ${error ? 'animate-[shake_0.3s]' : ''}`} aria-label={`${pin.length}자리 입력됨`}>
        {Array.from({ length: 6 }).map((_, i) => (
          <span
            key={i}
            className={`w-3.5 h-3.5 rounded-full border-2 transition-colors ${
              i < pin.length ? 'bg-calm-600 border-calm-600' : 'border-gray-300'
            }`}
          />
        ))}
      </div>
      <p className="text-center text-sm min-h-[20px] text-red-600" role="alert">{error}</p>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(k)}
              disabled={disabled}
              className="h-14 rounded-xl text-xl font-medium text-gray-800 bg-gray-50 hover:bg-gray-100 active:bg-gray-200 disabled:opacity-40"
              aria-label={k === 'del' ? '지우기' : k}
            >
              {k === 'del' ? '⌫' : k}
            </button>
          )
        )}
      </div>
    </div>
  );
}
