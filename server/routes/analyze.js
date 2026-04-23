import express from 'express';
import { requirePatientAuth } from '../middleware/authMiddleware.js';
import { analyzeSentiment, getFeedbackMessage } from '../services/clovaService.js';

const router = express.Router();

/**
 * POST /api/analyze
 * 텍스트만 빠르게 분석 (Drive 저장 없음 — 미리보기용)
 * body: { text: string }
 */
router.post('/', requirePatientAuth, async (req, res) => {
  const text = req.body.text?.trim();

  if (!text) {
    return res.status(400).json({ error: '분석할 텍스트가 필요합니다.' });
  }

  try {
    const { sentiment, confidence, moodScore } = await analyzeSentiment(text);
    const feedback = getFeedbackMessage(moodScore);

    return res.json({ sentiment, confidence, moodScore, feedback });
  } catch (err) {
    console.error('분석 오류:', err.message);
    return res.status(500).json({ error: '감성 분석 중 오류가 발생했습니다.' });
  }
});

export default router;
