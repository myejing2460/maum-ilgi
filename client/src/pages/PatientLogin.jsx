import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { IS_DEMO } from '../api.js';
import { PATIENTS } from '../demo/seed.js';

export default function PatientLogin() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    if (!code.trim()) {
      setError('고유코드를 입력해 주세요.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/api/auth/patient', { code: code.trim() });
      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('patientId', data.patientId);
      sessionStorage.setItem('patientName', data.name);
      navigate('/record');
    } catch (err) {
      setError(err.response?.data?.error || '로그인 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* 헤더 */}
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">💗</div>
          <h1 className="text-3xl font-bold text-primary-700">마음일기</h1>
          <p className="text-gray-500 mt-2 text-sm leading-relaxed">
            오늘 하루 당신의 마음을 기록해요.<br />
            병원에서 발급받은 코드를 입력해 주세요.
          </p>
        </div>

        {/* 로그인 폼 */}
        <form onSubmit={handleLogin} className="card space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              병원 발급 고유코드
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="예: P001"
              className="input-field text-center tracking-widest text-xl font-mono"
              autoFocus
              autoComplete="off"
              maxLength={10}
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm text-center bg-red-50 rounded-lg px-4 py-2">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full text-lg">
            {loading ? '확인 중...' : '시작하기'}
          </button>

          {IS_DEMO && (
            <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2.5">
              <p className="mb-1.5">데모 코드 (가상 환자)</p>
              <div className="flex gap-2 flex-wrap">
                {PATIENTS.map((p) => (
                  <button key={p.patientId} type="button" onClick={() => setCode(p.patientId)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-primary-300 min-h-[32px]">
                    {p.patientId} {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* 의료진 링크 */}
        <p className="text-center mt-6 text-sm text-gray-500">
          의료진이신가요?{' '}
          <Link to="/doctor/login" className="text-calm-700 hover:underline font-medium">
            의료진 로그인
          </Link>
        </p>
      </div>
    </div>
  );
}
