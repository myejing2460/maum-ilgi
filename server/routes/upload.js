import express from 'express';
import multer from 'multer';
import { requirePatientAuth } from '../middleware/authMiddleware.js';
import { analyzeSentiment, getFeedbackMessage } from '../services/huggingFaceService.js';
import { savePatientRecord } from '../services/driveService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

router.post('/', requirePatientAuth, upload.single('audio'), async (req, res) => {
  const { patientId, name: patientName } = req.patient;
  const text = req.body.text?.trim();

  if (!text) {
    return res.status(400).json({ error: '텍스트 내용이 필요합니다.' });
  }

  try {
    // 1. 감성 분석
    const { sentiment, confidence, moodScore } = await analyzeSentiment(text);

    // 2. 날짜
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const dateIso = now.toISOString().slice(0, 10);

    const audioFileName = req.file ? `마음일기_${dateStr}_${patientId}.webm` : null;

    const recordJson = {
      patientId,
      patientName,
      date: dateIso,
      text,
      ...(audioFileName && { audioFile: audioFileName }),
      analysis: { sentiment, confidence, moodScore },
    };

    // 3. Drive 저장
    const { audioFileId, jsonFileId } = await savePatientRecord({
      patientId,
      patientName,
      dateStr,
      audioBuffer: req.file?.buffer,
      recordJson,
    });

    // 4. 피드백
    const feedback = getFeedbackMessage(moodScore);

    return res.json({
      success: true,
      analysis: { sentiment, confidence, moodScore },
      feedback,
      driveFileId: jsonFileId,
      ...(audioFileId && { driveAudioFileId: audioFileId }),
    });
  } catch (err) {
    console.error('업로드 오류:', err.message);
    return res.status(500).json({ error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' });
  }
});

export default router;
