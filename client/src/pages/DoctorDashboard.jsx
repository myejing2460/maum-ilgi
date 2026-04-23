import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import api from '../api.js';

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // URL 쿼리에서 토큰 저장 (Google OAuth 콜백)
  useEffect(() => {
    const tokenFromUrl = searchParams.get('token');
    if (tokenFromUrl) {
      sessionStorage.setItem('doctorToken', tokenFromUrl);
      // URL에서 토큰 제거
      navigate('/doctor/dashboard', { replace: true });
      return;
    }

    const token = sessionStorage.getItem('doctorToken');
    if (!token) {
      navigate('/doctor/login', { replace: true });
      return;
    }

    fetchPatients(token);
  }, []);

  async function fetchPatients(token) {
    try {
      const { data } = await api.get('/api/records/patients', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPatients(data.patients);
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
    navigate('/doctor/login');
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 상단 헤더 */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-calm-700">마음일기 — 의료진 대시보드</h1>
          <p className="text-xs text-gray-400">환자 감정 기록 모니터링</p>
        </div>
        <button onClick={handleLogout} className="text-sm text-gray-400 hover:text-gray-600">
          로그아웃
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-8">
        <h2 className="text-xl font-bold text-gray-800 mb-6">환자 목록</h2>

        {loading && (
          <div className="text-center py-20 text-gray-400">불러오는 중...</div>
        )}

        {error && (
          <div className="text-red-500 text-sm text-center bg-red-50 rounded-lg px-4 py-3">{error}</div>
        )}

        {!loading && patients.length === 0 && (
          <div className="card text-center py-12 text-gray-400">
            <p className="text-4xl mb-3">📂</p>
            <p>등록된 환자 기록이 없습니다.</p>
            <p className="text-sm mt-1">환자가 일기를 제출하면 여기에 표시됩니다.</p>
          </div>
        )}

        <div className="space-y-3">
          {patients.map((p) => (
            <Link
              key={p.folderId}
              to={`/doctor/patient/${p.folderId}`}
              state={{ patientName: p.patientName, patientId: p.patientId }}
              className="card flex items-center justify-between hover:border-calm-300 hover:shadow-md transition-all duration-150 group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-calm-100 rounded-full flex items-center justify-center text-xl">
                  👤
                </div>
                <div>
                  <p className="font-semibold text-gray-800 group-hover:text-calm-700">
                    {p.patientName}
                  </p>
                  <p className="text-sm text-gray-400">ID: {p.patientId}</p>
                </div>
              </div>
              <span className="text-gray-300 group-hover:text-calm-400 text-xl">›</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
