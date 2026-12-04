import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PinPad from '../components/PinPad.jsx';
import StepUpSheet from '../components/StepUpSheet.jsx';
import { isPlatformAuthAvailable, registerPasskey } from '../demo/webauthn.js';
import { getSecurity, getStepUp, isSetUp, setupPin, savePasskey, removePasskey } from '../demo/security.js';

/**
 * 의료진 본인 확인 수단 등록 / 관리
 *  1) 앱 PIN 6자리 (필수 — 모든 기기에서 쓸 수 있는 기본 수단)
 *  2) 생체인증 패스키 (선택 — 기기가 지원할 때)
 */
export default function DoctorSetup() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem('doctorToken');
  const doctorName = sessionStorage.getItem('doctorName') || '의료진';
  const [firstTime] = useState(() => !isSetUp());
  // 이미 등록된 수단을 바꾸려면 먼저 본인 확인 (로그인만으로 PIN을 바꾸지 못하게)
  const [verified, setVerified] = useState(() => firstTime || Boolean(getStepUp()));

  const [step, setStep] = useState(firstTime ? 'pin' : 'manage'); // pin | pinConfirm | bio | manage
  const [firstPin, setFirstPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinKey, setPinKey] = useState(0);
  const [bioAvailable, setBioAvailable] = useState(null);
  const [hasPasskey, setHasPasskey] = useState(Boolean(getSecurity()?.passkey));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!token) navigate('/doctor/login', { replace: true });
    isPlatformAuthAvailable().then(setBioAvailable);
  }, []);

  function onFirstPin(pin) {
    if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) {
      setPinError('같은 숫자나 연속된 숫자는 쓸 수 없어요.');
      setPinKey((k) => k + 1);
      return;
    }
    setFirstPin(pin);
    setPinError('');
    setPinKey((k) => k + 1);
    setStep('pinConfirm');
  }

  async function onConfirmPin(pin) {
    if (pin !== firstPin) {
      setPinError('처음 입력한 PIN과 달라요. 다시 입력해 주세요.');
      setPinKey((k) => k + 1);
      return;
    }
    setBusy(true);
    await setupPin(pin);
    setBusy(false);
    setPinError('');
    setStep(firstTime ? 'bio' : 'manage');
    if (!firstTime) setMsg('앱 PIN을 바꿨어요.');
  }

  async function handleRegisterBio() {
    setBusy(true);
    setMsg('');
    try {
      const passkey = await registerPasskey({ userName: 'doctor01', displayName: doctorName });
      savePasskey(passkey);
      setHasPasskey(true);
      if (firstTime) navigate('/doctor/dashboard', { replace: true });
      else setMsg('이 기기에 생체인증을 등록했어요.');
    } catch (err) {
      setMsg(err?.name === 'NotAllowedError'
        ? '등록이 취소되었어요. 지금 건너뛰고 나중에 보안 설정에서 등록할 수 있어요.'
        : '이 브라우저에서는 생체인증 등록이 안 돼요. 앱 PIN으로 본인 확인을 할게요.');
    } finally {
      setBusy(false);
    }
  }

  if (!verified) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-calm-50 to-white">
        <StepUpSheet
          open
          onClose={() => navigate('/doctor/dashboard', { replace: true })}
          onSuccess={() => setVerified(true)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-calm-50 to-white px-4 py-10">
      <div className="w-full max-w-sm mx-auto">
        {!firstTime && (
          <Link to="/doctor/dashboard" className="inline-block mb-4 text-calm-700 font-medium min-h-[44px] leading-[44px]">‹ 대시보드</Link>
        )}

        <div className="text-center mb-6">
          <div className="text-4xl mb-3" aria-hidden>🛡️</div>
          <h1 className="text-xl font-bold text-gray-800">
            {firstTime ? '본인 확인 수단을 등록해 주세요' : '보안 설정'}
          </h1>
          <p className="text-sm text-gray-500 mt-2 leading-relaxed">
            환자의 일기 원문은 민감한 정보라, 열람할 때마다<br />등록한 수단으로 본인을 한 번 더 확인해요.
          </p>
        </div>

        {firstTime && (
          <ol className="flex gap-2 mb-5 text-xs font-medium" aria-label="진행 단계">
            {['앱 PIN', '생체인증'].map((label, i) => {
              const active = i === 0 ? step !== 'bio' : step === 'bio';
              return (
                <li key={label} className={`flex-1 text-center py-1.5 rounded-full ${active ? 'bg-calm-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                  {i + 1}. {label}
                </li>
              );
            })}
          </ol>
        )}

        <div className="card">
          {(step === 'pin' || step === 'pinConfirm') && (
            <div className="space-y-2">
              <p className="text-center font-medium text-gray-800">
                {step === 'pin' ? '앱 PIN 6자리를 정해 주세요' : '한 번 더 입력해 주세요'}
              </p>
              <p className="text-center text-xs text-gray-400 mb-2">생체인증을 쓸 수 없을 때 대신 사용해요</p>
              <PinPad onComplete={step === 'pin' ? onFirstPin : onConfirmPin} disabled={busy} error={pinError} resetKey={pinKey} />
              {!firstTime && (
                <button onClick={() => { setStep('manage'); setPinError(''); }} className="w-full text-sm text-gray-500 py-2">취소</button>
              )}
            </div>
          )}

          {step === 'bio' && (
            <div className="space-y-4 text-center">
              <div className="text-5xl" aria-hidden>🙂</div>
              <p className="font-medium text-gray-800">Face ID · 지문으로 더 빠르게</p>
              {bioAvailable === false ? (
                <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 rounded-lg px-3 py-3">
                  이 기기는 생체인증을 지원하지 않아요.<br />본인 확인은 방금 만든 <strong>앱 PIN</strong>으로 할게요.
                </p>
              ) : (
                <p className="text-sm text-gray-500 leading-relaxed">
                  얼굴·지문 정보는 기기 밖으로 나가지 않아요.<br />마음일기에는 확인 결과(서명)만 전달돼요.
                </p>
              )}
              {msg && <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2" role="status">{msg}</p>}
              {bioAvailable !== false && (
                <button onClick={handleRegisterBio} disabled={busy || bioAvailable === null} className="btn-calm w-full">
                  {busy ? '등록 중...' : '생체인증 등록하기'}
                </button>
              )}
              <button onClick={() => navigate('/doctor/dashboard', { replace: true })}
                className={bioAvailable === false ? 'btn-calm w-full' : 'w-full text-sm text-gray-500 py-2'}>
                {bioAvailable === false ? '시작하기' : '건너뛰고 PIN만 사용'}
              </button>
            </div>
          )}

          {step === 'manage' && (
            <div className="space-y-4">
              {msg && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2" role="status">{msg}</p>}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-800">생체인증</p>
                  <p className="text-xs text-gray-500">
                    {hasPasskey ? '이 기기에 등록됨' : bioAvailable === false ? '이 기기에서 지원 안 함' : '등록 안 됨'}
                  </p>
                </div>
                {hasPasskey ? (
                  <button className="text-sm text-red-600 min-h-[44px] px-2" onClick={() => { removePasskey(); setHasPasskey(false); setMsg('생체인증 등록을 해제했어요.'); }}>
                    해제
                  </button>
                ) : bioAvailable ? (
                  <button className="text-sm text-calm-700 font-medium min-h-[44px] px-2" onClick={handleRegisterBio} disabled={busy}>
                    등록
                  </button>
                ) : null}
              </div>
              <hr className="border-gray-100" />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-800">앱 PIN</p>
                  <p className="text-xs text-gray-500">생체인증 대신 사용 · 5회 틀리면 잠금</p>
                </div>
                <button className="text-sm text-calm-700 font-medium min-h-[44px] px-2" onClick={() => { setMsg(''); setStep('pin'); }}>
                  변경
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
