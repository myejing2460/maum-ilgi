import axios from 'axios';

const CLOVA_URL = 'https://naveropenapi.apigw.ntruss.com/sentiment-analysis/v1/analyze';

/**
 * 네이버 클로바 Sentiment API 호출
 * @param {string} text - 분석할 텍스트
 * @returns {{ sentiment, confidence, moodScore }}
 */
export async function analyzeSentiment(text) {
  if (!text || text.trim().length === 0) {
    throw new Error('분석할 텍스트가 비어 있습니다.');
  }

  const response = await axios.post(
    CLOVA_URL,
    { content: text },
    {
      headers: {
        'X-NCP-APIGW-API-KEY-ID': process.env.NAVER_API_KEY_ID,
        'X-NCP-APIGW-API-KEY': process.env.NAVER_API_KEY,
        'Content-Type': 'application/json',
      },
    }
  );

  const { sentiment, confidence } = response.data.document;

  /**
   * moodScore 변환 (1–10)
   * positive 비율이 높을수록 높은 점수
   * negative 비율이 높을수록 낮은 점수
   *
   * 공식:
   *   raw = positive * 10 + neutral * 5 + negative * 1
   *   단, confidence 값은 0–1 범위
   */
  const { positive = 0, neutral = 0, negative = 0 } = confidence;
  const raw = positive * 10 + neutral * 5 + negative * 1;
  // raw 범위: 1(완전 negative) ~ 10(완전 positive)
  const moodScore = Math.round(Math.min(10, Math.max(1, raw)));

  return { sentiment, confidence, moodScore };
}

/**
 * moodScore → 공감 피드백 메시지
 */
export function getFeedbackMessage(moodScore) {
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
  // moodScore <= 3
  return {
    emoji: '💙',
    message: '많이 힘드셨죠? 지금 느끼는 감정들을 억누르지 않아도 괜찮아요. 당신의 마음은 소중합니다.',
    recommendation: '담당 의료진에게 꼭 연락해 주세요. 혼자 감당하지 않아도 됩니다.',
    urgent: true,
  };
}
