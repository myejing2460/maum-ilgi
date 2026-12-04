/**
 * 의료진 본인 확인(단계 인증) 상태 관리
 *
 * 등급
 *  - 로그인만 한 상태   : 환자 목록, 감정 점수 요약 열람
 *  - 본인 확인 후 10분  : 일기 원문·음성 열람
 *
 * 수단
 *  - 생체인증(패스키) : Face ID·지문·Windows Hello. 기기에 생체가 없으면 OS가 기기 PIN을 대신 묻는다.
 *  - 앱 PIN 6자리     : 생체인증을 못 쓰는 기기, 생체인증 2회 실패 시 대체 수단. 5회 틀리면 잠금.
 *
 * 저장: PIN은 PBKDF2 해시로, 패스키는 공개키만 이 브라우저(localStorage)에 저장한다.
 */
import { randomBytes, toB64url, fromB64url } from './webauthn.js';

export const STEP_UP_TTL_MS = 10 * 60 * 1000;
export const MAX_PIN_FAILS = 5;
export const MAX_BIO_FAILS = 2;

const KEY = 'maum.doctor.security';
const STEP_UP_KEY = 'maum.stepUp';

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function write(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장소 사용 불가 */
  }
}

export function getSecurity() {
  return read(localStorage, KEY);
}
function setSecurity(value) {
  write(localStorage, KEY, value);
}

export function isSetUp() {
  return Boolean(getSecurity()?.pinHash);
}

async function hashPin(pin, saltB64) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromB64url(saltB64), iterations: 150000, hash: 'SHA-256' },
    material,
    256
  );
  return toB64url(bits);
}

export async function setupPin(pin) {
  const salt = toB64url(randomBytes(16));
  const prev = getSecurity() || {};
  setSecurity({ ...prev, pinSalt: salt, pinHash: await hashPin(pin, salt), pinFails: 0, createdAt: new Date().toISOString() });
}

export function savePasskey(passkey) {
  setSecurity({ ...getSecurity(), passkey });
}

export function removePasskey() {
  const s = getSecurity();
  if (s) setSecurity({ ...s, passkey: null });
}

/** @returns {{ ok: boolean, locked?: boolean, remaining?: number }} */
export async function checkPin(pin) {
  const s = getSecurity();
  if (!s?.pinHash) return { ok: false, locked: true };
  if ((s.pinFails || 0) >= MAX_PIN_FAILS) return { ok: false, locked: true };

  const ok = (await hashPin(pin, s.pinSalt)) === s.pinHash;
  const pinFails = ok ? 0 : (s.pinFails || 0) + 1;
  setSecurity({ ...s, pinFails });
  if (ok) return { ok: true };
  return { ok: false, locked: pinFails >= MAX_PIN_FAILS, remaining: MAX_PIN_FAILS - pinFails };
}

/** 잠금 해제·기기 재등록: 본인 확인 수단을 모두 지운다 (다시 로그인 후 재설정) */
export function resetSecurity() {
  setSecurity(null);
  write(sessionStorage, STEP_UP_KEY, null);
}

// ─── 단계 인증 유효 시간 ───────────────────────────────────

export function grantStepUp(method) {
  const value = { until: Date.now() + STEP_UP_TTL_MS, method };
  write(sessionStorage, STEP_UP_KEY, value);
  return value;
}

export function getStepUp() {
  const v = read(sessionStorage, STEP_UP_KEY);
  if (!v || v.until <= Date.now()) return null;
  return v;
}

export function clearStepUp() {
  write(sessionStorage, STEP_UP_KEY, null);
}

export const METHOD_LABEL = {
  biometric: '생체인증',
  pin: '앱 PIN',
};

/** "~으로 확인됨" 문구용 */
export const METHOD_VIA = {
  biometric: '생체인증으로',
  pin: '앱 PIN으로',
};
