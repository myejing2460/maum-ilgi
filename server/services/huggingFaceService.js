import axios from 'axios';

const MODEL_URL = 'https://router.huggingface.co/hf-inference/models/cardiffnlp/twitter-xlm-roberta-base-sentiment/pipeline/text-classification';

/**
 * Hugging Face KR-FinBert-SC 감성분석
 * @param {string} text
 * @returns {{ sentiment, confidence, moodScore }}
 */
export async function analyzeSentiment(text) {
  if (!text || text.trim().length === 0) {
    throw new Error('분석할 텍스트가 비어 있습니다.');
  }

  // 모델 최대 입력 512 토큰 — 안전하게 500자로 자름
  const input = text.slice(0, 500);

  const response = await axios.post(
    MODEL_URL,
    { inputs: input },
    {
      headers: {
        Authorization: `Bearer ${process.env.HUGGINGFACE_TOKEN}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 모델 cold start 대기 (최대 30초)
    }
  );

  // 응답 형식: [[{ label, score }, ...]]
  const results = response.data[0];

  // label 정규화 — negative / neutral / positive
  const normalized = { positive: 0, negative: 0, neutral: 0 };
  for (const item of results) {
    const label = item.label.toLowerCase();
    if (label === 'positive') normalized.positive = item.score;
    else if (label === 'negative') normalized.negative = item.score;
    else normalized.neutral = item.score;
  }

  const positive = normalized.positive || 0;
  const negative = normalized.negative || 0;
  const neutral = normalized.neutral || 0;

  // 가장 높은 점수를 주요 감정으로 설정
  const sentiment =
    positive >= negative && positive >= neutral ? 'positive' :
    negative >= positive && negative >= neutral ? 'negative' : 'neutral';

  const confidence = { positive, negative, neutral };

  // moodScore 1–10 변환
  const raw = positive * 10 + neutral * 5 + negative * 1;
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
      urgent: false,
    };
  }
  if (moodScore >= 6) {
    return {
      emoji: '🙂',
      message: '전반적으로 안정적인 하루를 보내고 계시네요. 오늘도 수고 많으셨습니다.',
      recommendation: '가벼운 스트레칭이나 좋아하는 음악을 들으며 쉬어보세요.',
      urgent: false,
    };
  }
  if (moodScore >= 4) {
    return {
      emoji: '😐',
      message: '조금 지치거나 불안한 감정이 느껴지시나요? 그런 감정은 자연스러운 것이에요.',
      recommendation: '따뜻한 차 한 잔을 마시며 잠시 쉬어보세요. 담당 간호사에게 오늘 기분을 이야기해 보셔도 좋아요.',
      urgent: false,
    };
  }
  return {
    emoji: '💙',
    message: '많이 힘드셨죠? 지금 느끼는 감정들을 억누르지 않아도 괜찮아요. 당신의 마음은 소중합니다.',
    recommendation: '담당 의료진에게 꼭 연락해 주세요. 혼자 감당하지 않아도 됩니다.',
    urgent: true,
  };
}
