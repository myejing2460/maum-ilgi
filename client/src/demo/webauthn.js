/**
 * 패스키(WebAuthn) — 기기 생체인증(Face ID·지문·Windows Hello) 또는 기기 PIN으로 본인 확인
 *
 * - 얼굴/지문 대조는 기기 안에서만 일어나고, 앱이 받는 것은 "서명"뿐이다. 생체정보는 앱에 오지 않는다.
 * - 실서비스에서는 서명 검증을 서버가 해야 한다. 데모는 서버가 없어서 같은 검증을 브라우저에서 한다.
 */

const enc = new TextEncoder();

export function randomBytes(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

export function toB64url(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function sha256(data) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

/** ECDSA 서명(DER 형식) → WebCrypto가 받는 r||s(각 size 바이트) 형식 */
export function derToRaw(der, size = 32) {
  const d = der instanceof Uint8Array ? der : new Uint8Array(der);
  if (d[0] !== 0x30) throw new Error('DER 서명이 아닙니다.');
  let i = 2;
  if (d[1] & 0x80) i = 2 + (d[1] & 0x7f);
  const readInt = () => {
    if (d[i] !== 0x02) throw new Error('DER 정수 형식 오류');
    const len = d[i + 1];
    let v = d.slice(i + 2, i + 2 + len);
    i += 2 + len;
    while (v.length > size && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(size);
    out.set(v, size - v.length);
    return out;
  };
  const r = readInt();
  const s = readInt();
  const raw = new Uint8Array(size * 2);
  raw.set(r, 0);
  raw.set(s, size);
  return raw;
}

/** 이 기기에서 생체인증/기기 잠금 기반 패스키를 쓸 수 있는지 */
export async function isPlatformAuthAvailable() {
  try {
    return Boolean(
      window.PublicKeyCredential &&
      (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

/**
 * 패스키 등록 — 반환값(공개키 등)만 저장한다.
 * @returns {{ credentialId: string, publicKey: string|null, alg: number }}
 */
export async function registerPasskey({ userName, displayName }) {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: '마음일기', id: location.hostname },
      user: { id: randomBytes(16), name: userName, displayName },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },   // ES256 (대부분의 휴대폰, Mac)
        { type: 'public-key', alg: -257 }, // RS256 (Windows Hello)
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      attestation: 'none',
      timeout: 60000,
    },
  });

  const resp = cred.response;
  const publicKey = typeof resp.getPublicKey === 'function' ? resp.getPublicKey() : null;
  const alg = typeof resp.getPublicKeyAlgorithm === 'function' ? resp.getPublicKeyAlgorithm() : -7;
  return {
    credentialId: toB64url(cred.rawId),
    publicKey: publicKey ? toB64url(publicKey) : null,
    alg,
  };
}

/**
 * 패스키로 본인 확인 + 서명 검증
 * 검증 항목: 요청 종류, 일회용 challenge, 접속 주소(origin), 사이트 해시(rpId), 본인 확인(UV) 플래그, 서명
 */
export async function verifyWithPasskey({ credentialId, publicKey, alg }) {
  const challenge = randomBytes(32);
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: fromB64url(credentialId) }],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  const { authenticatorData, clientDataJSON, signature } = assertion.response;
  const authData = new Uint8Array(authenticatorData);
  const clientData = JSON.parse(new TextDecoder().decode(clientDataJSON));

  if (clientData.type !== 'webauthn.get') throw new Error('요청 종류가 올바르지 않습니다.');
  if (clientData.challenge !== toB64url(challenge)) throw new Error('일회용 확인값이 일치하지 않습니다.');
  if (clientData.origin !== location.origin) throw new Error('접속 주소가 일치하지 않습니다.');

  const rpIdHash = await sha256(enc.encode(location.hostname));
  if (!rpIdHash.every((b, k) => b === authData[k])) throw new Error('사이트 정보가 일치하지 않습니다.');

  const flags = authData[32];
  if (!(flags & 0x01)) throw new Error('사용자 확인(UP)이 없습니다.');
  if (!(flags & 0x04)) throw new Error('기기 본인 확인(UV)이 없습니다.');

  if (publicKey) {
    const signed = new Uint8Array(authData.length + 32);
    signed.set(authData, 0);
    signed.set(await sha256(clientDataJSON), authData.length);

    let ok;
    if (alg === -257) {
      const key = await crypto.subtle.importKey('spki', fromB64url(publicKey),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed);
    } else {
      const key = await crypto.subtle.importKey('spki', fromB64url(publicKey),
        { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(signature), signed);
    }
    if (!ok) throw new Error('서명 검증에 실패했습니다.');
  }

  return true;
}
