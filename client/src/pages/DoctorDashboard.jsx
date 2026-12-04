import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import api, { IS_DEMO } from '../api.js';
import Sparkline from '../components/Sparkline.jsx';
import { clearStepUp, isSetUp, METHOD_LABEL } from '../demo/security.js';
import { formatRelative, formatDateTime, scoreTone } from '../format.js';

const ACTION_LABEL = {
  login: '로그인',
  step_up: '본인 확인 성공',
  step_up_failed: '본인 확인 실패',
  locked: '본인 확인 잠김',
  view_record: '일기 원문 열람',
};

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const doctorName = sessionStorage.getItem('doctorName');
  const doctorDept = sessionStorage.getItem('doctorDept');

  useEffect(() => {
    // 서버 모드: Google OAuth 콜백이 ?token= 으로 전달
    const tokenFromUrl = searchParams.get('token');
    if (tokenFromUrl) {
      sessionStorage.setItem('doctorToken', tokenFromUrl);
      navigate('/doctor/dashboard', { replace: true });
      return;
    }
    const token = sessionStorage.getItem('doctorToken');
    if (!token) return navigate('/doctor/login', { replace: true });
    if (IS_DEMO && !isSetUp()) return navigate('/doctor/setup', { replace: true });
    load(token);
  }, []);

  async function load(token) {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [{ data }, audit] = await Promise.all([
        api.get('/api/records/patients', { headers }),
        IS_DEMO ? api.get('/api/audit', { headers }) : null,
      ]);
      setPatients(data.patients);
      if (audit) setLogs(audit.data.logs);
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem('doctorToken');
        navigate('/doctor/login', { replace: true });
      } else {
        setError('환자 목록을 불러오는 중 오류가 발생했습니다.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('doctorToken');
    clearStepUp();
    navigate('/doctor/login');
  }

  const urgentCount = patients.filter((p) => p.urgent).length;
  const today = new Date().toISOString().slice(0, 10);
  const todayCount = patients.filter((p) => p.lastRecordAt?.slice(0, 10) === today).length;

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <header className="bg-white border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-calm-700">마음일기 · 의료진</h1>
          {doctorName && <p className="text-xs text-gray-500 truncate">{doctorName} · {doctorDept}</p>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {IS_DEMO && (
            <Link to="/doctor/setup" className="text-sm text-gray-500 hover:text-gray-700 px-2 min-h-[44px] flex items-center">보안 설정</Link>
          )}
          <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700 px-2 min-h-[44px]">로그아웃</button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-6">
        {!loading && patients.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: '담당 환자', value: patients.length, tone: 'text-gray-800' },
              { label: '긴급 확인', value: urgentCount, tone: urgentCount ? 'text-red-600' : 'text-gray-800' },
              { label: '오늘 기록', value: todayCount, tone: 'text-gray-800' },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-2xl border border-gray-100 px-4 py-3">
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className={`text-2xl font-bold ${s.tone}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        <section>
          <h2 className="text-base font-bold text-gray-800 mb-3">환자 목록</h2>

          {loading && <div className="text-center py-20 text-gray-400">불러오는 중...</div>}
          {error && <div className="text-red-600 text-sm text-center bg-red-50 rounded-lg px-4 py-3">{error}</div>}

          {!loading && !error && patients.length === 0 && (
            <div className="card text-center py-12 text-gray-400">
              <p className="text-4xl mb-3">📂</p>
              <p>등록된 환자 기록이 없습니다.</p>
            </div>
          )}

          <div className="space-y-3">
            {patients.map((p) => {
              const tone = p.latestScore != null ? scoreTone(p.latestScore) : null;
              return (
                <Link
                  key={p.folderId}
                  to={`/doctor/patient/${p.folderId}`}
                  state={{ patientName: p.patientName, patientId: p.patientId }}
                  className={`card !p-4 flex items-center gap-4 hover:shadow-md transition-all group ${p.urgent ? '!border-red-200 bg-red-50/40' : 'hover:border-calm-300'}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-800 group-hover:text-calm-700">{p.patientName}</p>
                      {p.urgent && (
                        <span className="text-xs font-bold text-red-700 bg-red-100 rounded-full px-2 py-0.5">🚨 긴급</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {p.patientId}{p.weeks ? ` · 임신 ${p.weeks}주` : ''}{p.risk ? ` · ${p.risk}` : ''}
                    </p>
                    {p.lastRecordAt && (
                      <p className="text-xs text-gray-400 mt-1">최근 기록 {formatRelative(p.lastRecordAt)} · 총 {p.recordCount}건</p>
                    )}
                  </div>
                  {p.trend?.length > 0 && (
                    <div className="hidden sm:block w-24 shrink-0"><Sparkline values={p.trend} /></div>
                  )}
                  {tone && (
                    <div className={`shrink-0 w-14 text-center rounded-xl py-1.5 ${tone.bg}`}>
                      <p className={`text-lg font-bold leading-tight ${tone.text}`}>{p.latestScore}</p>
                      <p className={`text-[11px] ${tone.text}`}>{tone.label}</p>
                    </div>
                  )}
                  <span className="text-gray-300 group-hover:text-calm-400 text-xl" aria-hidden>›</span>
                </Link>
              );
            })}
          </div>
          {patients.length > 0 && (
            <p className="text-xs text-gray-400 mt-3">숫자는 가장 최근 일기의 감정 안정도(1~10)예요. 일기 원문은 본인 확인 후 열람할 수 있어요.</p>
          )}
        </section>

        {IS_DEMO && logs.length > 0 && (
          <details className="card !p-4 group">
            <summary className="cursor-pointer font-semibold text-gray-700 text-sm list-none flex items-center justify-between min-h-[28px]">
              내 열람 기록 <span className="text-gray-400 group-open:rotate-90 transition-transform" aria-hidden>›</span>
            </summary>
            <p className="text-xs text-gray-400 mt-2 mb-3">누가 언제 어떤 기록을 열었는지 남겨요. 일기 내용은 기록하지 않아요.</p>
            <ul className="divide-y divide-gray-100 text-sm">
              {logs.map((l) => (
                <li key={l.id} className="py-2 flex items-start justify-between gap-3">
                  <span className={l.action === 'step_up_failed' || l.action === 'locked' ? 'text-red-600' : 'text-gray-700'}>
                    {ACTION_LABEL[l.action] || l.action}
                    {l.patientName && <span className="text-gray-500"> · {l.patientName} {l.recordDate}</span>}
                    {l.method && <span className="text-gray-400"> · {METHOD_LABEL[l.method] || l.method}</span>}
                  </span>
                  <span className="text-xs text-gray-400 shrink-0">{formatDateTime(l.at)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>
    </div>
  );
}
