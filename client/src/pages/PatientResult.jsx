import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import EmotionCard from '../components/EmotionCard.jsx';
import MoodScoreBar from '../components/MoodScoreBar.jsx';

export default function PatientResult() {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state?.result?.success) return <Navigate to="/record" replace />;

  const { analysis, feedback } = state.result;

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white pb-10">
      <div className="bg-white border-b border-gray-100 px-6 py-4">
        <h1 className="text-lg font-bold text-primary-700">마음일기</h1>
        <p className="text-xs text-gray-400">오늘의 마음 분석 결과</p>
      </div>

      <div className="max-w-md mx-auto px-4 pt-8 space-y-5">
        <div className={`card text-center space-y-3 ${feedback?.urgent ? 'border-red-200 bg-red-50' : ''}`}>
          <div className="text-5xl" aria-hidden>{feedback?.emoji || '💗'}</div>
          <p className="text-base text-gray-700 leading-relaxed">{feedback?.message}</p>
        </div>

        <EmotionCard sentiment={analysis.sentiment} confidence={analysis.confidence} />

        <div className="card">
          <MoodScoreBar score={analysis.moodScore} />
        </div>

        {feedback?.recommendation && (
          <div className={`card border-l-4 ${feedback?.urgent ? 'border-l-red-400 bg-red-50' : 'border-l-calm-400 bg-calm-50'}`}>
            <p className="text-sm font-semibold text-gray-700 mb-1">
              {feedback?.urgent ? '⚠️ 지금 바로 연락해 주세요' : '💡 도움이 되는 활동'}
            </p>
            <p className="text-sm text-gray-600">{feedback.recommendation}</p>
            {feedback?.urgent && (
              <a href="tel:109" className="inline-block mt-3 text-sm font-semibold text-red-700 underline underline-offset-2">
                📞 자살예방상담전화 109 (24시간)
              </a>
            )}
          </div>
        )}

        <p className="text-center text-xs text-gray-400">
          ✓ 오늘의 기록이 담당 의료진에게 전달되었습니다.
        </p>

        <button onClick={() => navigate('/record')} className="btn-secondary w-full">
          돌아가기
        </button>
      </div>
    </div>
  );
}
