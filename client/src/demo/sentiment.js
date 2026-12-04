/**
 * 브라우저 안에서 동작하는 한국어 감성 분석 (데모용)
 *
 * 실서비스(server/)는 외부 감성분석 API를 호출하지만, 데모는 서버가 없으므로
 * 감정 단어 사전 + 부정어 처리로 긍정/중립/부정 비율을 추정한다.
 * moodScore 공식과 피드백 문구는 서버(server/services/clovaService.js)와 같다.
 */

const POSITIVE = [
  '좋', '행복', '기쁘', '기뻐', '기뻤', '감사', '고마', '편안', '편해', '편했', '설레', '설렜',
  '웃', '즐거', '즐겁', '신나', '신났', '다행', '사랑', '뿌듯', '든든', '괜찮', '상쾌', '개운',
  '잘 잤', '푹 잤', '평온', '기대', '맛있', '힘이 나', '힘이 났', '따뜻',
];

const NEGATIVE = [
  '불안', '걱정', '우울', '힘들', '힘든', '힘드', '슬프', '슬퍼', '슬펐', '무섭', '무서', '두렵',
  '두려', '외롭', '외로', '눈물', '울었', '울고', '울컥', '아프', '아파', '아팠', '짜증', '화가',
  '화나', '지치', '지쳐', '지쳤', '피곤', '못 잤', '잠이 안', '잠을 못', '답답', '막막', '서럽',
  '서러', '예민', '초조', '겁이', '겁나', '자책', '괴롭', '괴로', '허무', '공허', '무기력', '숨이 막',
  '싫', '미안', '한숨',
];

/** 위기 신호 — 발견 시 감정 비율과 무관하게 '긴급'으로 분류 */
const CRISIS = ['죽고 싶', '죽고싶', '사라지고 싶', '사라지고싶', '살고 싶지 않', '자해', '없어지고 싶', '끝내고 싶'];

/** 단어 바로 앞뒤에 부정 표현이 붙어 있는지 ("안 좋아", "좋지 않아", "괜찮지 못해") */
function isNegated(text, start, end) {
  const before = text.slice(Math.max(0, start - 2), start);
  const after = text.slice(end, end + 6);
  return /(안|못)\s$/.test(before) || /^[가-힣]{0,2}지\s?(않|못|말)/.test(after);
}

function countHits(text, stems, polarity) {
  let pos = 0;
  let neg = 0;
  const used = new Array(text.length).fill(false);
  // 긴 단어부터 매칭해서 "잠이 안"이 "안"류 처리와 겹치지 않게 한다
  const sorted = [...stems].sort((a, b) => b.length - a.length);
  for (const stem of sorted) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(stem, from);
      if (i === -1) break;
      from = i + stem.length;
      if (used[i]) continue;
      for (let k = i; k < i + stem.length; k++) used[k] = true;
      const flipped = isNegated(text, i, i + stem.length);
      // "좋지 않아" → 부정, "불안하지 않아" → 긍정(아래에서 절반만 반영)
      if ((polarity === 'pos') !== flipped) pos += 1;
      else neg += 1;
    }
  }
  return { pos, neg };
}

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * @param {string} rawText
 * @returns {{ sentiment: 'positive'|'neutral'|'negative', confidence: {positive, neutral, negative}, moodScore: number, crisis: boolean }}
 */
export function analyzeSentiment(rawText) {
  const text = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!text) throw new Error('분석할 텍스트가 비어 있습니다.');

  if (CRISIS.some((w) => text.includes(w))) {
    const confidence = { positive: 0, neutral: 0.05, negative: 0.95 };
    return { sentiment: 'negative', confidence, moodScore: 1, crisis: true };
  }

  const a = countHits(text, POSITIVE, 'pos');
  const b = countHits(text, NEGATIVE, 'neg');
  // NEGATIVE 사전에서 부정된 단어("불안하지 않")는 pos로 집계된다
  const p = a.pos + b.pos * 0.5;
  const n = a.neg + b.neg;
  const total = p + n;

  let confidence;
  if (total === 0) {
    confidence = { positive: 0.15, neutral: 0.7, negative: 0.15 };
  } else {
    const intensity = Math.min(1, total / 4); // 감정 단어가 많을수록 중립 비율이 줄어든다
    const neutral = 0.6 * (1 - intensity) + 0.1;
    const posShare = p / total;
    confidence = {
      positive: round2((1 - neutral) * posShare),
      neutral: round2(neutral),
      negative: round2((1 - neutral) * (1 - posShare)),
    };
  }

  const { positive, neutral, negative } = confidence;
  const sentiment =
    positive >= neutral && positive >= negative ? 'positive' :
    negative >= neutral ? 'negative' : 'neutral';

  // 서버와 같은 공식: positive*10 + neutral*5 + negative*1 → 1~10
  const raw = positive * 10 + neutral * 5 + negative * 1;
  const moodScore = Math.round(Math.min(10, Math.max(1, raw)));

  return { sentiment, confidence, moodScore, crisis: false };
}

/** moodScore → 공감 피드백 메시지 (서버와 같은 문구) */
export function getFeedbackMessage(moodScore, crisis = false) {
  if (crisis) {
    return {
      emoji: '💙',
      message: '지금 많이 힘드시군요. 이렇게 마음을 적어 주셔서 고마워요. 혼자 견디지 않아도 괜찮아요.',
      recommendation:
        '담당 의료진에게 지금 바로 알려 주세요. 24시간 자살예방상담전화 109로도 언제든 이야기할 수 있어요.',
      urgent: true,
    };
  }
  if (moodScore >= 8) {
    return {
      emoji: '😊',
      message: '오늘 마음 상태가 정말 밝네요! 긍정적인 에너지가 느껴집니다. 이 좋은 기분을 유지해 보세요.',
      recommendation: null,
    };
  }
  if (moodScore >= 6) {
    return {
      emoji: '🙂',
      message: '전반적으로 안정적인 하루를 보내고 계시네요. 오늘도 수고 많으셨습니다.',
      recommendation: '가벼운 스트레칭이나 좋아하는 음악을 들으며 쉬어보세요.',
    };
  }
  if (moodScore >= 4) {
    return {
      emoji: '😐',
      message: '조금 지치거나 불안한 감정이 느껴지시나요? 그런 감정은 자연스러운 것이에요.',
      recommendation: '따뜻한 차 한 잔을 마시며 잠시 쉬어보세요. 담당 간호사에게 오늘 기분을 이야기해 보셔도 좋아요.',
    };
  }
  return {
    emoji: '💙',
    message: '많이 힘드셨죠? 지금 느끼는 감정들을 억누르지 않아도 괜찮아요. 당신의 마음은 소중합니다.',
    recommendation: '담당 의료진에게 꼭 연락해 주세요. 혼자 감당하지 않아도 됩니다.',
    urgent: true,
  };
}
