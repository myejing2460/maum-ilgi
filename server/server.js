import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import authRouter from './routes/auth.js';
import uploadRouter from './routes/upload.js';
import recordsRouter from './routes/records.js';

const app = express();
const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// ─── 보안 미들웨어 ────────────────────────────────────────
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// JSON body parser (multipart는 multer가 처리)
app.use(express.json({ limit: '1mb' }));

// ─── 라우터 ──────────────────────────────────────────────
app.use('/api/auth', authRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/records', recordsRouter);

// ─── 헬스체크 ─────────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok' }));

// ─── 404 처리 ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: '요청한 경로를 찾을 수 없습니다.' });
});

// ─── 전역 에러 핸들러 ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('예상치 못한 오류:', err);
  res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' });
});

app.listen(PORT, () => {
  console.log(`마음일기 서버 실행 중: http://localhost:${PORT}`);
});
