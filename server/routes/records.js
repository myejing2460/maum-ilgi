import express from 'express';
import { requireDoctorAuth } from '../middleware/authMiddleware.js';
import { listPatients, listPatientRecords, getRecordContent } from '../services/driveService.js';

const router = express.Router();

/**
 * GET /api/records/patients
 * 의료진용 — 환자 목록 조회
 */
router.get('/patients', requireDoctorAuth, async (req, res) => {
  try {
    const patients = await listPatients();
    return res.json({ patients });
  } catch (err) {
    console.error('환자 목록 조회 오류:', err.message);
    return res.status(500).json({ error: '환자 목록을 불러오는 중 오류가 발생했습니다.' });
  }
});

/**
 * GET /api/records/patients/:folderId
 * 의료진용 — 특정 환자의 기록 목록 조회
 */
router.get('/patients/:folderId', requireDoctorAuth, async (req, res) => {
  const { folderId } = req.params;

  try {
    const records = await listPatientRecords(folderId);
    return res.json({ records });
  } catch (err) {
    console.error('기록 목록 조회 오류:', err.message);
    return res.status(500).json({ error: '기록을 불러오는 중 오류가 발생했습니다.' });
  }
});

/**
 * GET /api/records/file/:fileId
 * 의료진용 — 특정 기록 파일 내용 조회
 */
router.get('/file/:fileId', requireDoctorAuth, async (req, res) => {
  const { fileId } = req.params;

  try {
    const content = await getRecordContent(fileId);
    return res.json({ record: content });
  } catch (err) {
    console.error('기록 파일 조회 오류:', err.message);
    return res.status(500).json({ error: '기록 파일을 불러오는 중 오류가 발생했습니다.' });
  }
});

export default router;
