import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { IS_DEMO } from '../api.js';
import { isSetUp } from '../demo/security.js';
import { DOCTOR } from '../demo/seed.js';

export default function DoctorLogin() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleGoogleLogin() {
    // 서버 모드: 서버의 Google OAuth 시작 엔드포인트로 이동
    window.location.href = `${import.meta.env.VITE_API_URL || ''}/api/auth/google`;
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/doctor', { username: username.trim(), password });
      sessionStorage.setItem('doctorToken', data.token);
      sessionStorage.setItem('doctorName', data.name);
      sessionStorage.setItem('doctorDept', data.dept);
      navigate(isSetUp() ? '/doctor/dashboard' : '/doctor/setup', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || '로그인 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-calm-50 to-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4" aria-hidden>🏥</div>
          <h1 className="text-3xl font-bold text-calm-700">마음일기</h1>
          <p className="text-gray-500 mt-2 text-sm">의료진 전용</p>
        </div>

        {state?.locked && (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4">
            본인 확인이 잠겨서 로그아웃했어요. 다시 로그인하면 본인 확인 수단을 새로 등록해요.
          </p>
        )}

        {IS_DEMO ? (
          <form onSubmit={handleLogin} className="card space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1.5">아이디</label>
              <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
                className="input-field focus:ring-calm-500" autoComplete="username" />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">비밀번호</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="input-field focus:ring-calm-500" autoComplete="current-password" />
            </div>

            {error && <p className="text-red-600 text-sm text-center bg-red-50 rounded-lg px-4 py-2" role="alert">{error}</p>}

            <button type="submit" disabled={loading || !username || !password} className="btn-calm w-full text-lg">
              {loading ? '확인 중...' : '로그인'}
            </button>

            <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2">
              <span>데모 계정 · {DOCTOR.username} / {DOCTOR.password}</span>
              <button type="button" className="text-calm-700 font-medium underline underline-offset-2 min-h-[32px]"
                onClick={() => { setUsername(DOCTOR.username); setPassword(DOCTOR.password); }}>
                채우기
              </button>
            </div>
          </form>
        ) : (
          <div className="card text-center space-y-6">
            <div>
              <p className="text-gray-700 font-medium">환자 기록을 조회하려면</p>
              <p className="text-gray-500 text-sm">병원 Google 계정으로 로그인해 주세요.</p>
            </div>
            <button onClick={handleGoogleLogin}
              className="w-full px-6 py-3 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 font-medium text-gray-700 shadow-sm">
              Google 계정으로 로그인
            </button>
          </div>
        )}

        <p className="text-center mt-6 text-sm text-gray-500">
          임산부이신가요?{' '}
          <Link to="/login" className="text-primary-600 hover:underline font-medium">임산부 로그인</Link>
        </p>
      </div>
    </div>
  );
}
