/**
 * 브라우저 안의 가짜 서버 (데모 모드)
 *
 * 페이지들은 실서비스와 똑같이 api.get('/api/...'), api.post('/api/...')를 호출한다.
 * 데모 모드에서는 그 요청을 여기서 받아 IndexedDB로 처리하고, axios와 같은 모양으로 응답한다.
 *   성공: { data }
 *   실패: throw { response: { status, data: { error, code } } }
 */
import { db } from './db.js';
import { PATIENTS, DOCTOR, buildSeedRecords } from './seed.js';
import { analyzeSentiment, getFeedbackMessage } from './sentiment.js';
import { getStepUp } from './security.js';

const DOCTOR_TOKEN = 'demo-doctor-token';
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function fail(status, error, code) {
  const err = new Error(error);
  err.response = { status, data: { error, code } };
  return err;
}

let seeded = null;
function ensureSeeded() {
  if (!seeded) {
    seeded = (async () => {
      const flag = await db.get('meta', 'seeded');
      if (flag) return;
      for (const r of buildSeedRecords()) await db.put('records', r);
      await db.put('meta', { key: 'seeded', value: new Date().toISOString() });
    })().catch((e) => {
      seeded = null;
      throw e;
    });
  }
  return seeded;
}

function bearer(config) {
  const h = config?.headers?.Authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

function requirePatient(config) {
  const token = bearer(config);
  const id = token?.startsWith('demo-patient-') ? token.slice('demo-patient-'.length) : null;
  const patient = PATIENTS.find((p) => p.patientId === id);
  if (!patient) throw fail(401, '로그인이 필요합니다.');
  return patient;
}

function requireDoctor(config) {
  if (bearer(config) !== DOCTOR_TOKEN) throw fail(401, '의료진 인증 토큰이 필요합니다.');
}

function requireStepUp() {
  const s = getStepUp();
  if (!s) throw fail(403, '일기 원문은 본인 확인 후 열람할 수 있어요.', 'STEP_UP_REQUIRED');
  return s;
}

async function audit(entry) {
  await db.add('audit', { at: new Date().toISOString(), actor: DOCTOR.name, ...entry });
}

const byNewest = (a, b) => b.createdTime.localeCompare(a.createdTime);

// ─── 라우트 ───────────────────────────────────────────────

const routes = {
  'POST /api/auth/patient': async ({ body }) => {
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) throw fail(400, '고유코드를 입력해 주세요.');
    const p = PATIENTS.find((x) => x.patientId === code);
    if (!p) throw fail(401, '등록되지 않은 코드입니다. 병원에 문의해 주세요.');
    return { token: `demo-patient-${p.patientId}`, patientId: p.patientId, name: p.name };
  },

  'POST /api/auth/doctor': async ({ body }) => {
    if (body?.username !== DOCTOR.username || body?.password !== DOCTOR.password) {
      throw fail(401, '아이디 또는 비밀번호가 올바르지 않습니다.');
    }
    await audit({ action: 'login' });
    return { token: DOCTOR_TOKEN, name: DOCTOR.name, dept: DOCTOR.dept };
  },

  'POST /api/upload': async ({ body, config }) => {
    const patient = requirePatient(config);
    const text = String(body?.get?.('text') || '').trim();
    if (!text) throw fail(400, '텍스트 내용이 필요합니다.');
    const audio = body.get('audio') || null;

    const { crisis, ...analysis } = analyzeSentiment(text);
    const now = new Date();
    const record = {
      id: `${patient.patientId}-${now.getTime()}`,
      patientId: patient.patientId,
      createdTime: now.toISOString(),
      date: now.toISOString().slice(0, 10),
      text,
      audio: audio instanceof Blob && audio.size > 0 ? audio : null,
      analysis,
      crisis,
    };
    await db.put('records', record);
    return { success: true, analysis, feedback: getFeedbackMessage(analysis.moodScore, crisis), driveFileId: record.id };
  },

  'GET /api/patient/records': async ({ config }) => {
    const patient = requirePatient(config);
    const list = await db.getAllByIndex('records', 'patientId', patient.patientId);
    return {
      records: list.sort(byNewest).map((r) => ({
        fileId: r.id, createdTime: r.createdTime, moodScore: r.analysis.moodScore,
      })),
    };
  },

  'GET /api/records/patients': async ({ config }) => {
    requireDoctor(config);
    const all = await db.getAll('records');
    const patients = PATIENTS.map((p) => {
      const mine = all.filter((r) => r.patientId === p.patientId).sort(byNewest);
      const latest = mine[0];
      return {
        folderId: p.patientId,
        patientId: p.patientId,
        patientName: p.name,
        weeks: p.weeks,
        risk: p.risk,
        recordCount: mine.length,
        lastRecordAt: latest?.createdTime || null,
        latestScore: latest?.analysis.moodScore ?? null,
        trend: mine.slice(0, 7).reverse().map((r) => r.analysis.moodScore),
        urgent: Boolean(latest && (latest.analysis.moodScore <= 3 || latest.crisis)),
      };
    });
    // 긴급 → 최근 점수 낮은 순
    patients.sort((a, b) => (b.urgent - a.urgent) || ((a.latestScore ?? 11) - (b.latestScore ?? 11)));
    return { patients };
  },

  'GET /api/records/patients/:id': async ({ params, config }) => {
    requireDoctor(config);
    const p = PATIENTS.find((x) => x.patientId === params.id);
    if (!p) throw fail(404, '환자를 찾을 수 없습니다.');
    const list = await db.getAllByIndex('records', 'patientId', p.patientId);
    return {
      patient: { patientId: p.patientId, patientName: p.name, weeks: p.weeks, risk: p.risk },
      records: list.sort(byNewest).map((r) => ({
        fileId: r.id,
        createdTime: r.createdTime,
        hasAudio: Boolean(r.audio),
        // 요약(점수·감정)은 로그인만으로 열람, 원문은 단계 인증 필요
        summary: { sentiment: r.analysis.sentiment, moodScore: r.analysis.moodScore, crisis: r.crisis },
      })),
    };
  },

  'GET /api/records/file/:id': async ({ params, config }) => {
    requireDoctor(config);
    const stepUp = requireStepUp();
    const r = await db.get('records', params.id);
    if (!r) throw fail(404, '기록을 찾을 수 없습니다.');
    const p = PATIENTS.find((x) => x.patientId === r.patientId);
    await audit({
      action: 'view_record', patientId: r.patientId, patientName: p?.name,
      recordDate: r.date, method: stepUp.method,
    });
    return {
      record: {
        patientId: r.patientId, patientName: p?.name, date: r.date, createdTime: r.createdTime,
        text: r.text, audio: r.audio, analysis: r.analysis, crisis: r.crisis,
      },
    };
  },

  'POST /api/audit': async ({ body, config }) => {
    requireDoctor(config);
    await audit(body);
    return { ok: true };
  },

  'GET /api/audit': async ({ config }) => {
    requireDoctor(config);
    const list = await db.getAll('audit');
    return { logs: list.reverse().slice(0, 50) };
  },
};

function match(method, url) {
  const path = url.split('?')[0];
  for (const [key, handler] of Object.entries(routes)) {
    const [m, pattern] = key.split(' ');
    if (m !== method) continue;
    const names = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
    const hit = path.match(re);
    if (hit) {
      const params = Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(hit[i + 1])]));
      return { handler, params };
    }
  }
  return null;
}

async function request(method, url, body, config) {
  await ensureSeeded();
  await delay(method === 'POST' && url === '/api/upload' ? 900 : 150); // 네트워크·분석 시간 흉내
  const m = match(method, url);
  if (!m) throw fail(404, `데모 서버에 없는 주소입니다: ${method} ${url}`);
  const data = await m.handler({ body, config, params: m.params });
  return { data, status: 200 };
}

export const mockApi = {
  get: (url, config) => request('GET', url, undefined, config),
  post: (url, body, config) => request('POST', url, body, config),
};
