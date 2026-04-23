import jwt from 'jsonwebtoken';

/**
 * JWT 검증 미들웨어 — 임산부 전용 API 보호
 * Authorization: Bearer <token> 헤더 필수
 */
export function requirePatientAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '인증 토큰이 필요합니다.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.patient = payload; // { patientId, name }
    next();
  } catch {
    return res.status(401).json({ error: '유효하지 않은 토큰입니다.' });
  }
}

/**
 * JWT 검증 미들웨어 — 의료진 전용 API 보호
 * Authorization: Bearer <token> 헤더 필수
 */
export function requireDoctorAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '의료진 인증 토큰이 필요합니다.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== 'doctor') {
      return res.status(403).json({ error: '의료진 권한이 없습니다.' });
    }
    req.doctor = payload;
    next();
  } catch {
    return res.status(401).json({ error: '유효하지 않은 토큰입니다.' });
  }
}
