import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';
import PinPad from './PinPad.jsx';
import { isPlatformAuthAvailable, verifyWithPasskey } from '../demo/webauthn.js';
import {
  getSecurity, checkPin, grantStepUp, resetSecurity, MAX_BIO_FAILS, STEP_UP_TTL_MS,
} from '../demo/security.js';

/**
 * 일기 원문 열람 전 본인 확인 바텀시트
 * 생체인증(패스키) → 실패 2회 또는 미지원이면 앱 PIN → PIN 5회 오류면 잠금
 */
export default function StepUpSheet({ open, patientName, onClose, onSuccess }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('loading'); // loading | bio | pin | locked
  const [bioFails, setBioFails] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinAttempt, setPinAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    setBioFails(0);
    setMessage('');
    setPinError('');
    (async () => {
      const passkey = getSecurity()?.passkey;
      setMode(passkey && (await isPlatformAuthAvailable()) ? 'bio' : 'pin');
    })();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const token = sessionStorage.getItem('doctorToken');
  const logAudit = (body) =>
    api.post('/api/audit', body, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});

  async function succeed(method) {
    grantStepUp(method);
    await logAudit({ action: 'step_up', method });
    onSuccess();
  }

  async function handleBio() {
    setBusy(true);
    setMessage('');
    try {
      await verifyWithPasskey(getSecurity().passkey);
      await succeed('biometric');
    } catch (err) {
      const next = bioFails + 1;
      setBioFails(next);
      await logAudit({ action: 'step_up_failed', method: 'biometric' });
      if (next >= MAX_BIO_FAILS) {
        setMode('pin');
        setMessage('생체인증이 2번 확인되지 않았어요. 앱 PIN으로 확인해 주세요.');
      } else if (err?.name === 'NotAllowedError') {
        setMessage('확인이 취소되었거나 인식되지 않았어요. 한 번 더 시도해 주세요.');
      } else {
        setMessage('이 기기에서 등록된 생체인증을 찾지 못했어요. 앱 PIN으로 확인하거나 보안 설정에서 다시 등록해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePin(pin) {
    setBusy(true);
    const r = await checkPin(pin);
    setBusy(false);
    if (r.ok) return succeed('pin');
    setPinAttempt((n) => n + 1);
    if (r.locked) {
      await logAudit({ action: 'locked' });
      setMode('locked');
    } else {
      await logAudit({ action: 'step_up_failed', method: 'pin' });
      setPinError(`PIN이 맞지 않아요. ${r.remaining}번 더 틀리면 잠겨요.`);
    }
  }

  function handleRelogin() {
    resetSecurity();
    sessionStorage.removeItem('doctorToken');
    navigate('/doctor/login', { replace: true, state: { locked: true } });
  }

  const minutes = STEP_UP_TTL_MS / 60000;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="stepup-title">
      <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="닫기" />
      <div className="relative w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-8 shadow-xl">
        <div className="mx-auto w-10 h-1 rounded-full bg-gray-200 mb-5 sm:hidden" />

        {mode !== 'locked' && (
          <div className="text-center mb-5">
            <div className="text-4xl mb-2" aria-hidden>{mode === 'bio' ? '🙂' : '🔢'}</div>
            <h2 id="stepup-title" className="text-lg font-bold text-gray-800">본인 확인이 필요해요</h2>
            <p className="text-sm text-gray-500 mt-1 leading-relaxed">
              {patientName ? `${patientName}님의 ` : ''}일기 원문은 민감한 정보라<br />
              열람 전에 한 번 더 확인해요. 확인 후 {minutes}분간 유지돼요.
            </p>
          </div>
        )}

        {message && (
          <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mb-4 text-center" role="status">{message}</p>
        )}

        {mode === 'loading' && <p className="text-center text-gray-400 py-8">확인 수단을 불러오는 중...</p>}

        {mode === 'bio' && (
          <div className="space-y-3">
            <button onClick={handleBio} disabled={busy} className="btn-calm w-full text-lg">
              {busy ? '확인 중...' : '생체인증으로 확인'}
            </button>
            <p className="text-xs text-gray-400 text-center">Face ID · 지문 · Windows Hello (기기 PIN 포함)</p>
            <button onClick={() => { setMode('pin'); setMessage(''); }} className="w-full text-sm text-gray-500 py-2 hover:text-gray-700">
              앱 PIN으로 확인하기
            </button>
          </div>
        )}

        {mode === 'pin' && (
          <div className="space-y-2">
            <p className="text-center text-sm font-medium text-gray-700">앱 PIN 6자리를 입력해 주세요</p>
            <PinPad onComplete={handlePin} disabled={busy} error={pinError} resetKey={pinAttempt} />
            {getSecurity()?.passkey && (
              <button onClick={() => { setMode('bio'); setBioFails(0); setMessage(''); setPinError(''); }}
                className="w-full text-sm text-gray-500 py-2 hover:text-gray-700">
                생체인증으로 돌아가기
              </button>
            )}
          </div>
        )}

        {mode === 'locked' && (
          <div className="text-center space-y-4">
            <div className="text-4xl" aria-hidden>🔒</div>
            <h2 id="stepup-title" className="text-lg font-bold text-gray-800">본인 확인이 잠겼어요</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              PIN을 5번 잘못 입력해서 원문 열람을 막았어요.<br />
              다시 로그인한 뒤 본인 확인 수단을 새로 등록해 주세요.
            </p>
            <p className="text-xs text-gray-400">실서비스에서는 병원 보안 담당자 확인 후 재등록해요.</p>
            <button onClick={handleRelogin} className="btn-calm w-full">다시 로그인하기</button>
          </div>
        )}

        {mode !== 'locked' && (
          <button onClick={onClose} className="w-full mt-3 text-sm text-gray-400 py-2 hover:text-gray-600">
            나중에 하기
          </button>
        )}
      </div>
    </div>
  );
}
