import { google } from 'googleapis';

/**
 * 의료진 OAuth2 클라이언트 — refresh_token으로 자동 갱신
 */
function getAuthClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });
  return oauth2Client;
}

function getDriveClient() {
  return google.drive({ version: 'v3', auth: getAuthClient() });
}

/**
 * 루트 '마음일기' 폴더 ID 조회 또는 생성
 */
async function getRootFolderId(drive) {
  const res = await drive.files.list({
    q: "name='마음일기' and mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id)',
    spaces: 'drive',
  });

  if (res.data.files.length > 0) {
    return res.data.files[0].id;
  }

  const folder = await drive.files.create({
    requestBody: {
      name: '마음일기',
      mimeType: 'application/vnd.google-apps.folder',
    },
    fields: 'id',
  });
  return folder.data.id;
}

/**
 * 환자별 하위 폴더 ID 조회 또는 생성
 * 폴더명: 환자_{이름}_{ID}
 */
async function getPatientFolderId(drive, rootFolderId, patientId, patientName) {
  const folderName = `환자_${patientName}_${patientId}`;

  const res = await drive.files.list({
    q: `name='${folderName}' and '${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id)',
    spaces: 'drive',
  });

  if (res.data.files.length > 0) {
    return res.data.files[0].id;
  }

  const folder = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [rootFolderId],
    },
    fields: 'id',
  });
  return folder.data.id;
}

/**
 * 파일을 Drive에 업로드
 * @param {object} params
 * @param {string} params.folderId - 대상 폴더 ID
 * @param {string} params.fileName - 저장할 파일명
 * @param {string} params.mimeType - MIME 타입
 * @param {Buffer|string} params.body - 파일 내용
 * @returns {string} 업로드된 파일 ID
 */
async function uploadFile({ folderId, fileName, mimeType, body }) {
  const drive = getDriveClient();

  const { Readable } = await import('stream');
  const stream = typeof body === 'string' ? Readable.from([body]) : Readable.from([body]);

  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [folderId],
    },
    media: {
      mimeType,
      body: stream,
    },
    fields: 'id, name',
  });

  return res.data.id;
}

/**
 * 환자 음성 + JSON 기록을 Drive에 저장
 * @param {object} params
 * @param {string} params.patientId
 * @param {string} params.patientName
 * @param {string} params.dateStr - YYYYMMDD
 * @param {Buffer} [params.audioBuffer] - webm 음성 버퍼
 * @param {object} params.recordJson - 저장할 JSON 기록
 * @returns {{ audioFileId?: string, jsonFileId: string }}
 */
export async function savePatientRecord({ patientId, patientName, dateStr, audioBuffer, recordJson }) {
  const drive = getDriveClient();

  const rootId = await getRootFolderId(drive);
  const patientFolderId = await getPatientFolderId(drive, rootId, patientId, patientName);

  const result = {};

  // 음성 파일 업로드
  if (audioBuffer) {
    const audioFileName = `마음일기_${dateStr}_${patientId}.webm`;
    const { Readable } = await import('stream');
    const audioStream = Readable.from([audioBuffer]);

    const audioRes = await drive.files.create({
      requestBody: {
        name: audioFileName,
        parents: [patientFolderId],
      },
      media: {
        mimeType: 'audio/webm',
        body: audioStream,
      },
      fields: 'id',
    });
    result.audioFileId = audioRes.data.id;
  }

  // JSON 기록 업로드
  const jsonFileName = `마음일기_${dateStr}_${patientId}.json`;
  const { Readable } = await import('stream');
  const jsonStream = Readable.from([JSON.stringify(recordJson, null, 2)]);

  const jsonRes = await drive.files.create({
    requestBody: {
      name: jsonFileName,
      parents: [patientFolderId],
    },
    media: {
      mimeType: 'application/json',
      body: jsonStream,
    },
    fields: 'id',
  });
  result.jsonFileId = jsonRes.data.id;

  return result;
}

/**
 * 의료진용 — 환자 목록 조회 (마음일기 루트 폴더 하위 폴더 목록)
 * @returns {Array<{ patientId, patientName, folderId }>}
 */
export async function listPatients() {
  const drive = getDriveClient();
  const rootId = await getRootFolderId(drive);

  const res = await drive.files.list({
    q: `'${rootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    orderBy: 'name',
  });

  return res.data.files.map((f) => {
    // 폴더명: 환자_{이름}_{ID}
    const parts = f.name.split('_');
    return {
      folderId: f.id,
      patientName: parts[1] || '',
      patientId: parts[2] || '',
    };
  });
}

/**
 * 의료진용 — 환자 기록 목록 조회 (JSON 파일만)
 * @param {string} folderId - 환자 폴더 ID
 * @returns {Array<{ fileId, fileName, date }>}
 */
export async function listPatientRecords(folderId) {
  const drive = getDriveClient();

  const res = await drive.files.list({
    q: `'${folderId}' in parents and mimeType='application/json' and trashed=false`,
    fields: 'files(id, name, createdTime)',
    orderBy: 'createdTime desc',
  });

  return res.data.files.map((f) => ({
    fileId: f.id,
    fileName: f.name,
    createdTime: f.createdTime,
  }));
}

/**
 * 의료진용 — 특정 JSON 기록 파일 내용 조회
 * @param {string} fileId
 * @returns {object} 기록 JSON
 */
export async function getRecordContent(fileId) {
  const drive = getDriveClient();

  const res = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'text' }
  );

  return JSON.parse(res.data);
}
