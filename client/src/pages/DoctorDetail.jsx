import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import api from '../api.js';
import EmotionCard from '../components/EmotionCard.jsx';
import MoodScoreBar from '../components/MoodScoreBar.jsx';

export default function DoctorDetail() {
  const { folderId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const patientName = state?.patientName || '환자';
  const patientId = state?.patientId || '';

  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedContent, setSelectedContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingContent, setLoadingContent] = useState(false);
  const [error, setError] = useState('');

  const token = sessionStorage.getItem('doctorToken');

  useEffect(() => {
    if (!token) { navigate('/doctor/login', { replace: true }); return; }
    fetchRecords();
  }, []);

  async function fetchRecords() {
    try {
      const { data } = await api.get(`/api/records/patients/${folderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRecords(data.records);
      // 첫 번째 기록 자동 선택
      if (data.records.length > 0) {
        await loadRecord(data.records[0].fileId);
        setSelectedRecord(data.records[0].fileId);
      }
    } catch (err) {
      if (err.response?.status === 401) navigate('/doctor/login', { replace: true });
      else setError('기록을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  async function loadRecord(fileId) {
    setLoadingContent(true);
    try {
      const { data } = await api.get(`/api/records/file/${fileId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedContent(data.record);
      setSelectedRecord(fileId);
    } catch {
      setError('기록 파일을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoadingContent(false);
    }
  }

  function formatDate(createdTime) {
    if (!createdTime) return '';
    return new Date(createdTime).toLocaleDateString('ko-KR', {
      year: 'numeric', month: 'short', day: 'numeric', weekday: 'short',
    });
  }

  const isUrgent = selectedContent?.analysis?.moodScore <= 3;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center gap-4">
        <Link to="/doctor/dashboard" className="text-calm-600 hover:text-calm-700 font-medium">
          ‹ 목록
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-800">{patientName}</h1>
          <p className="text-xs text-gray-400">ID: {patientId}</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 pt-6 flex gap-6">
        {/* 날짜 타임라인 (좌측) */}
        <div className="w-48 shrink-0">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">기록 일자</h2>

          {loading && <p className="text-gray-400 text-sm">불러오는 중...</p>}

          {!loading && records.length === 0 && (
            <p className="text-gray-400 text-sm">기록이 없습니다.</p>
          )}

          <div className="space-y-1">
            {records.map((r) => {
              const isSelected = r.fileId === selectedRecord;
              return (
                <button
                  key={r.fileId}
                  onClick={() => loadRecord(r.fileId)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all
                    ${isSelected ? 'bg-calm-500 text-white font-medium' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {formatDate(r.createdTime)}
                </button>
              );
            })}
          </div>
        </div>

        {/* 기록 상세 (우측) */}
        <div className="flex-1 space-y-5 pb-10">
          {error && (
            <div className="text-red-500 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</div>
          )}

          {loadingContent && (
            <div className="card text-center py-10 text-gray-400">불러오는 중...</div>
          )}

          {!loadingContent && selectedContent && (
            <>
              {/* 긴급 플래그 */}
              {isUrgent && (
                <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
                  <span className="text-2xl">🚨</span>
                  <div>
                    <p className="font-bold text-red-700">즉각적인 관심이 필요합니다</p>
                    <p className="text-sm text-red-600">감정 안정도 점수가 3 이하입니다. 환자에게 연락해 주세요.</p>
                  </div>
                </div>
              )}

              {/* 날짜 및 텍스트 */}
              <div className="card">
                <p className="text-xs text-gray-400 mb-2">{selectedContent.date}</p>
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{selectedContent.text}</p>
              </div>

              {/* 감정 분석 */}
              <EmotionCard
                sentiment={selectedContent.analysis.sentiment}
                confidence={selectedContent.analysis.confidence}
              />

              {/* 점수 바 */}
              <div className="card">
                <MoodScoreBar score={selectedContent.analysis.moodScore} />
              </div>
            </>
          )}

          {!loadingContent && !selectedContent && !error && records.length === 0 && (
            <div className="card text-center py-12 text-gray-400">
              <p className="text-4xl mb-3">📝</p>
              <p>아직 기록이 없습니다.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
