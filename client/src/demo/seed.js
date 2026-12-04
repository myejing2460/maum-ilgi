/**
 * 데모용 가상 환자와 일기 (실존 인물·실제 기록 아님)
 * 날짜는 "오늘"을 기준으로 상대적으로 만들어서 언제 열어도 최근 기록처럼 보인다.
 */
import { analyzeSentiment } from './sentiment.js';

export const PATIENTS = [
  { patientId: 'P001', name: '김민지', weeks: 28, risk: '임신성 당뇨' },
  { patientId: 'P002', name: '이수연', weeks: 32, risk: '조기진통 이력' },
  { patientId: 'P003', name: '박서윤', weeks: 24, risk: '고령 임신 · 쌍둥이' },
];

export const DOCTOR = {
  username: 'doctor01',
  password: 'maum1234',
  name: '정하늘',
  dept: '산부인과 · 모아센터',
};

// [며칠 전, 일기]
const DIARIES = {
  P001: [
    [13, '오늘 정기검진에서 아기가 잘 크고 있다고 해서 너무 다행이었다. 남편이랑 맛있는 저녁 먹고 기분 좋게 하루 마무리.'],
    [11, '혈당 수치가 조금 높게 나와서 걱정이 됐다. 그래도 식단 잘 지키면 괜찮다고 해서 마음이 좀 편해졌다.'],
    [8, '태동이 느껴져서 신기하고 행복했다. 아기 옷 정리하면서 설레는 하루.'],
    [6, '허리가 조금 아파서 뒤척였다. 그래도 산책하고 나니 개운하고 기분이 좋아졌다.'],
    [3, '엄마가 반찬을 해다 주셨다. 감사하고 든든하다. 오늘은 푹 잤다.'],
    [1, '요가 수업 다녀왔다. 몸이 가볍고 편안하다. 출산 준비 목록 하나씩 지워가는 게 뿌듯하다.'],
  ],
  P002: [
    [12, '입원했다가 퇴원해서 다행이다. 집이 편하고 좋다.'],
    [10, '배가 자주 뭉쳐서 불안하다. 괜찮겠지 하면서도 계속 신경이 쓰인다.'],
    [7, '누워만 있어야 해서 답답하고 지친다. 회사 일도 걱정되고 잠이 안 온다.'],
    [5, '남편이 야근이라 하루 종일 혼자 있었다. 외롭고 무섭다. 괜히 눈물이 났다.'],
    [2, '아무것도 하기 싫고 무기력하다. 아기한테 미안하고 내가 엄마가 될 자격이 있나 자책하게 된다. 너무 힘들다.'],
    [0, '밤새 한숨도 못 잤다. 숨이 막히는 것 같고 불안해서 계속 울었다. 다 괜찮지 않은 것 같다.'],
  ],
  P003: [
    [13, '쌍둥이라 배가 빨리 불러서 숨이 차다. 그래도 초음파로 두 아이 보니 신기했다.'],
    [9, '나이 때문에 검사가 많아서 걱정된다. 그래도 남편이 옆에 있어 줘서 든든하다.'],
    [6, '검사 결과 정상이라고 해서 너무 다행이다. 오늘은 기분이 좋다.'],
    [4, '오늘은 그냥 평범한 하루였다. 장 보고 청소했다.'],
    [1, '몸이 무겁고 피곤하다. 그래도 친구랑 통화하면서 많이 웃었다.'],
  ],
};

function daysAgo(n, hour) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, (n * 17) % 60, 0, 0);
  return d;
}

export function buildSeedRecords() {
  const records = [];
  for (const p of PATIENTS) {
    DIARIES[p.patientId].forEach(([ago, text], i) => {
      const created = daysAgo(ago, 20 + (i % 3));
      const { crisis, ...analysis } = analyzeSentiment(text);
      records.push({
        id: `${p.patientId}-seed-${i}`,
        patientId: p.patientId,
        createdTime: created.toISOString(),
        date: created.toISOString().slice(0, 10),
        text,
        audio: null,
        analysis,
        crisis,
        seeded: true,
      });
    });
  }
  return records;
}
