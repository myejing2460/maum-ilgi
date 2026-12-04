import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import DemoBanner from './components/DemoBanner.jsx';
import PatientLogin from './pages/PatientLogin.jsx';
import PatientRecord from './pages/PatientRecord.jsx';
import PatientResult from './pages/PatientResult.jsx';
import DoctorLogin from './pages/DoctorLogin.jsx';
import DoctorSetup from './pages/DoctorSetup.jsx';
import DoctorDashboard from './pages/DoctorDashboard.jsx';
import DoctorDetail from './pages/DoctorDetail.jsx';

// GitHub Pages는 서버 라우팅이 없어서, 새로고침해도 404가 나지 않도록 HashRouter(#/경로)를 쓴다.
function App() {
  return (
    <HashRouter>
      <DemoBanner />
      <Routes>
        {/* 임산부 */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<PatientLogin />} />
        <Route path="/record" element={<PatientRecord />} />
        <Route path="/result" element={<PatientResult />} />

        {/* 의료진 */}
        <Route path="/doctor/login" element={<DoctorLogin />} />
        <Route path="/doctor/setup" element={<DoctorSetup />} />
        <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
        <Route path="/doctor/patient/:folderId" element={<DoctorDetail />} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
