import { describe, it, expect } from 'vitest';
import { webcrypto } from 'node:crypto';
import { analyzeSentiment, getFeedbackMessage } from './sentiment.js';
import { buildSeedRecords } from './seed.js';
import { derToRaw, toB64url, fromB64url } from './webauthn.js';

describe('감성 분석', () => {
  it('긍정 일기는 안정(7점 이상)', () => {
    const r = analyzeSentiment('오늘 검진 결과가 좋아서 행복하고 감사했다.');
    expect(r.sentiment).toBe('positive');
    expect(r.moodScore).toBeGreaterThanOrEqual(7);
  });

  it('부정 일기는 주의(3점 이하)', () => {
    const r = analyzeSentiment('불안해서 잠을 못 잤다. 너무 힘들고 외롭다.');
    expect(r.sentiment).toBe('negative');
    expect(r.moodScore).toBeLessThanOrEqual(3);
  });

  it('감정 단어가 없으면 중립 5점', () => {
    expect(analyzeSentiment('장 보고 청소했다.').moodScore).toBe(5);
  });

  it('부정어가 붙으면 뒤집는다', () => {
    expect(analyzeSentiment('기분이 좋지 않아').confidence.positive).toBe(0);
    expect(analyzeSentiment('오늘은 불안하지 않았다').confidence.negative).toBe(0);
  });

  it('위기 표현은 감정 비율과 무관하게 1점 + 긴급 안내', () => {
    const r = analyzeSentiment('행복한 척 하지만 사실 죽고 싶다');
    expect(r.crisis).toBe(true);
    expect(r.moodScore).toBe(1);
    const fb = getFeedbackMessage(r.moodScore, r.crisis);
    expect(fb.urgent).toBe(true);
    expect(fb.recommendation).toContain('109');
  });

  it('빈 텍스트는 오류', () => {
    expect(() => analyzeSentiment('   ')).toThrow();
  });
});

describe('샘플 데이터', () => {
  it('긴급 환자는 이수연(P002) 한 명', () => {
    const latest = {};
    for (const r of buildSeedRecords()) {
      if (!latest[r.patientId] || r.createdTime > latest[r.patientId].createdTime) latest[r.patientId] = r;
    }
    const urgent = Object.values(latest).filter((r) => r.analysis.moodScore <= 3).map((r) => r.patientId);
    expect(urgent).toEqual(['P002']);
  });
});

describe('패스키 서명 형식 변환', () => {
  it('base64url 왕복', () => {
    const bytes = Uint8Array.from([0, 1, 250, 251, 252, 253, 254, 255]);
    expect([...fromB64url(toB64url(bytes))]).toEqual([...bytes]);
  });

  it('DER ECDSA 서명 → r||s 로 바꾸면 WebCrypto 검증을 통과한다', async () => {
    const { subtle } = webcrypto;
    const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const msg = new TextEncoder().encode('maum-ilgi');
    const raw = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, msg));

    // raw(r||s) → DER 로 감싼 뒤 다시 풀어서 원래와 같은지 확인 (기기가 주는 형식이 DER)
    const int = (b) => {
      let v = [...b];
      while (v.length > 1 && v[0] === 0 && v[1] < 0x80) v.shift();
      if (v[0] >= 0x80) v = [0, ...v];
      return [0x02, v.length, ...v];
    };
    const body = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
    const der = Uint8Array.from([0x30, body.length, ...body]);

    const back = derToRaw(der);
    expect([...back]).toEqual([...raw]);
    expect(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey, back, msg)).toBe(true);
  });
});
