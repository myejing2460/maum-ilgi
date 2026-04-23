import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PatientLogin from './pages/PatientLogin.jsx';
import PatientRecord from './pages/PatientRecord.jsx';
import PatientResult from './pages/PatientResult.jsx';
import DoctorLogin from './pages/DoctorLogin.jsx';
import DoctorDashboard from './pages/DoctorDashboard.jsx';
import DoctorDetail from './pages/DoctorDetail.jsx';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 기본: 임산부 로그인 */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<PatientLogin />} />
        <Route path="/record" element={<PatientRecord />} />
        <Route path="/result" element={<PatientResult />} />

        {/* 의료진 */}
        <Route path="/doctor/login" element={<DoctorLogin />} />
        <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
        <Route path="/doctor/patient/:folderId" element={<DoctorDetail />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
