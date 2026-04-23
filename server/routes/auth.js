import express from 'express';
import jwt from 'jsonwebtoken';
import { google } from 'googleapis';

const router = express.Router();

/**
 * 환자 고유코드 파싱
 * .env PATIENT_CODES="P001-홍길동,P002-김민지" → Map { 'P001' => '홍길동' }
 */
function getPatientMap() {
  const raw = process.env.PATIENT_CODES || '';
  const map = new Map();
  raw.split(',').forEach((entry) => {
    const [code, name] = entry.trim().split('-');
    if (code && name) map.set(code.trim(), name.trim());
  });
  return map;
}

// POST /api/auth/patient
// body: { code: "P001" }
router.post('/patient', (req, res) => {
  const { code } = req.body;
  if (!code) {
    return res.status(400).json({ error: '고유코드를 입력해 주세요.' });
  }

  const patients = getPatientMap();
  const name = patients.get(code.trim().toUpperCase());
  if (!name) {
    return res.status(401).json({ error: '등록되지 않은 코드입니다. 병원에 문의해 주세요.' });
  }

  const token = jwt.sign(
    { patientId: code.trim().toUpperCase(), name, role: 'patient' },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  return res.json({ token, patientId: code.trim().toUpperCase(), name });
});

// GET /api/auth/google
// 의료진 Google OAuth 시작 — redirect to Google consent screen
router.get('/google', (req, res) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${req.protocol}://${req.get('host')}/api/auth/google/callback`
  );

  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ],
  });

  res.redirect(url);
});

// GET /api/auth/google/callback
// Google OAuth 콜백 — refresh_token 발급 (최초 1회)
router.get('/google/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send('Authorization code가 없습니다.');
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${req.protocol}://${req.get('host')}/api/auth/google/callback`
  );

  try {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // 사용자 정보 조회
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    // refresh_token 출력 (서버 콘솔 — .env에 직접 저장)
    if (tokens.refresh_token) {
      console.log('\n========================================');
      console.log('GOOGLE_REFRESH_TOKEN 발급 완료:');
      console.log(tokens.refresh_token);
      console.log('.env 파일에 위 값을 저장하세요.');
      console.log('========================================\n');
    }

    // 의료진 JWT 발급
    const doctorToken = jwt.sign(
      {
        role: 'doctor',
        email: userInfo.email,
        name: userInfo.name,
        picture: userInfo.picture,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    // 클라이언트로 리다이렉트 (토큰 전달)
    const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    res.redirect(`${clientOrigin}/doctor/dashboard?token=${doctorToken}`);
  } catch (err) {
    console.error('Google OAuth 오류:', err.message);
    res.status(500).send('Google 인증 중 오류가 발생했습니다.');
  }
});

export default router;
