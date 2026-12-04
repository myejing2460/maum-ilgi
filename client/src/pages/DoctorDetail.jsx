import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import api from '../api.js';
import EmotionCard from '../components/EmotionCard.jsx';
import MoodScoreBar from '../components/MoodScoreBar.jsx';
import Sparkline from '../components/Sparkline.jsx';
import StepUpSheet from '../components/StepUpSheet.jsx';
import { getStepUp, METHOD_VIA } from '../demo/security.js';
import { formatDate, formatClock, scoreTone, SENTIMENT_LABEL } from '../format.js';

export default function DoctorDetail() {
  const { folderId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const token = sessionStorage.getItem('doctorToken');
  const headers = { Authorization: `Bearer ${token}` };

  const [patient, setPatient] = useState({ patientName: state?.patientName, patientId: state?.patientId || folderId });
  const [records, setRecords] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [content, setContent] = useState(null); // 원문 (본인 확인 후)
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingContent, setLoadingContent] = useState(false);
  const [error, setError] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stepUp, setStepUp] = useState(getStepUp());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!token) { navigate('/doctor/login', { replace: true }); return; }
    fetchRecords();
  }, []);

  // 본인 확인 남은 시간 — 만료되면 원문을 화면에서 내린다
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      const s = getStepUp();
      if (!s && stepUp) {
        setStepUp(null);
        setContent(null);
        setLocked(true);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [stepUp]);

  async function fetchRecords() {
    try {
      const { data } = await api.get(`/api/records/patients/${folderId}`, { headers });
      if (data.patient) setPatient(data.patient);
      setRecords(data.records);
      if (data.records.length > 0) loadRecord(data.records[0].fileId);
    } catch (err) {
      if (err.response?.status === 401) navigate('/doctor/login', { replace: true });
      else setError('기록을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  async function loadRecord(fileId) {
    setSelectedId(fileId);
    setContent(null);
    setError('');
    setLoadingContent(true);
    try {
      const { data } = await api.get(`/api/records/file/${fileId}`, { headers });
      setContent(data.record);
      setLocked(false);
    } catch (err) {
      if (err.response?.data?.code === 'STEP_UP_REQUIRED') setLocked(true);
      else if (err.response?.status === 401) navigate('/doctor/login', { replace: true });
      else setError('기록 파일을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoadingContent(false);
    }
  }

  function onStepUpSuccess() {
    setSheetOpen(false);
    setNow(Date.now());
    setStepUp(getStepUp());
    if (selectedId) loadRecord(selectedId);
  }

  const selected = records.find((r) => r.fileId === selectedId);
  const summary = content?.analysis || selected?.summary;
  const isUrgent = summary && (summary.moodScore <= 3 || selected?.summary?.crisis);

  const trend = useMemo(() => [...records].reverse().slice(-14), [records]);

  const audioUrl = useMemo(() => (content?.audio instanceof Blob ? URL.createObjectURL(content.audio) : null), [content]);
  useEffect(() => () => audioUrl && URL.revokeObjectURL(audioUrl), [audioUrl]);

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <header className="bg-white border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center gap-3">
        <Link to="/doctor/dashboard" className="text-calm-700 font-medium min-h-[44px] flex items-center pr-2">‹ 목록</Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold text-gray-800 truncate">{patient.patientName || '환자'}</h1>
          <p className="text-xs text-gray-500 truncate">
            {patient.patientId}{patient.weeks ? ` · 임신 ${patient.weeks}주` : ''}{patient.risk ? ` · ${patient.risk}` : ''}
          </p>
        </div>
        <span className={`shrink-0 text-xs font-medium rounded-full px-3 py-1.5 ${stepUp ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
          {stepUp ? `🔓 ${formatClock(stepUp.until - now)} 남음` : '🔒 원문 잠김'}
        </span>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {trend.length > 1 && (
          <section className="card !p-4">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-700">감정 안정도 추이</h2>
              <span className="text-xs text-gray-400">최근 {trend.length}회 · 점선 아래는 주의 구간</span>
            </div>
            <Sparkline
              values={trend.map((r) => r.summary?.moodScore ?? 5)}
              labels={trend.map((r) => formatDate(r.createdTime))}
              width={640} height={90} showDots
            />
          </section>
        )}

        <div className="flex flex-col md:flex-row gap-5">
          {/* 기록 목록 */}
          <nav className="md:w-56 shrink-0" aria-label="기록 일자">
            <h2 className="text-xs font-semibold text-gray-500 tracking-wide mb-2">기록 일자</h2>
            {loading && <p className="text-gray-400 text-sm">불러오는 중...</p>}
            {!loading && records.length === 0 && <p className="text-gray-400 text-sm">기록이 없습니다.</p>}
            <div className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0">
              {records.map((r) => {
                const active = r.fileId === selectedId;
                const tone = r.summary ? scoreTone(r.summary.moodScore) : null;
                return (
                  <button key={r.fileId} onClick={() => loadRecord(r.fileId)}
                    aria-current={active ? 'true' : undefined}
                    className={`shrink-0 text-left px-3 py-2.5 rounded-xl text-sm flex items-center justify-between gap-3 min-h-[44px] transition-colors
                      ${active ? 'bg-calm-600 text-white' : 'bg-white md:bg-transparent text-gray-700 hover:bg-gray-100'}`}>
                    <span className="whitespace-nowrap">
                      {formatDate(r.createdTime)}{r.hasAudio && <span aria-label="음성 있음"> 🎙</span>}
                    </span>
                    {tone && (
                      <span className={`text-xs font-bold rounded-full px-2 py-0.5 ${active ? 'bg-white/20 text-white' : `${tone.bg} ${tone.text}`}`}>
                        {r.summary.moodScore}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* 선택한 기록 */}
          <section className="flex-1 min-w-0 space-y-4" aria-live="polite">
            {error && <div className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</div>}

            {selected && isUrgent && (
              <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
                <span className="text-2xl" aria-hidden>🚨</span>
                <div>
                  <p className="font-bold text-red-700">즉각적인 관심이 필요합니다</p>
                  <p className="text-sm text-red-600">
                    {selected.summary?.crisis ? '일기에서 위기 신호가 감지됐어요.' : '감정 안정도 점수가 3 이하예요.'} 환자에게 연락해 주세요.
                  </p>
                </div>
              </div>
            )}

            {selected && summary && (
              <div className="card !p-5 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">{formatDate(selected.createdTime, { year: 'numeric' })}</span>
                  <span className="text-gray-600">주요 감정 <strong>{SENTIMENT_LABEL[summary.sentiment]}</strong></span>
                </div>
                <MoodScoreBar score={summary.moodScore} />
              </div>
            )}

            {loadingContent && <div className="card text-center py-10 text-gray-400">불러오는 중...</div>}

            {!loadingContent && locked && selected && (
              <div className="card text-center py-10 space-y-4">
                <div className="text-4xl" aria-hidden>🔒</div>
                <div>
                  <p className="font-semibold text-gray-800">일기 원문과 음성은 잠겨 있어요</p>
                  <p className="text-sm text-gray-500 mt-1">민감한 정보라 열람 전에 본인 확인을 한 번 더 해요.</p>
                </div>
                <button onClick={() => setSheetOpen(true)} className="btn-calm">본인 확인하고 보기</button>
              </div>
            )}

            {!loadingContent && content && (
              <>
                <div className="card">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs text-gray-400">일기 원문</p>
                    {stepUp && <p className="text-xs text-gray-400">{METHOD_VIA[stepUp.method]} 확인됨</p>}
                  </div>
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{content.text}</p>
                  {audioUrl && (
                    <div className="mt-4">
                      <p className="text-xs text-gray-400 mb-1">음성 기록</p>
                      <audio controls src={audioUrl} className="w-full" />
                    </div>
                  )}
                </div>
                <EmotionCard sentiment={content.analysis.sentiment} confidence={content.analysis.confidence} />
              </>
            )}

            {!loading && records.length === 0 && (
              <div className="card text-center py-12 text-gray-400">
                <p className="text-4xl mb-3">📝</p>
                <p>아직 기록이 없습니다.</p>
              </div>
            )}
          </section>
        </div>
      </main>

      <StepUpSheet
        open={sheetOpen}
        patientName={patient.patientName}
        onClose={() => setSheetOpen(false)}
        onSuccess={onStepUpSuccess}
      />
    </div>
  );
}
