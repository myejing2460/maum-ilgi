import React from 'react';

export default function DoctorLogin() {
  function handleGoogleLogin() {
    // 서버의 Google OAuth 시작 엔드포인트로 리다이렉트
    window.location.href = '/api/auth/google';
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-calm-50 to-white flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* 헤더 */}
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">🏥</div>
          <h1 className="text-3xl font-bold text-calm-700">마음일기</h1>
          <p className="text-gray-500 mt-2 text-sm">의료진 전용 대시보드</p>
        </div>

        {/* 로그인 카드 */}
        <div className="card text-center space-y-6">
          <div>
            <p className="text-gray-700 font-medium">환자 기록을 조회하려면</p>
            <p className="text-gray-500 text-sm">병원 Google 계정으로 로그인해 주세요.</p>
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 px-6 py-3 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 active:scale-95 transition-all duration-150 shadow-sm"
          >
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google"
              className="w-5 h-5"
            />
            <span className="font-medium text-gray-700">Google 계정으로 로그인</span>
          </button>

          <p className="text-xs text-gray-400">
            로그인 시 환자 기록 Drive 접근 권한이 부여됩니다.
          </p>
        </div>

        {/* 임산부 링크 */}
        <p className="text-center mt-6 text-sm text-gray-400">
          임산부 앱으로 돌아가려면{' '}
          <a href="/login" className="text-primary-600 hover:underline font-medium">
            여기를 클릭하세요
          </a>
        </p>
      </div>
    </div>
  );
}
