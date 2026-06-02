/* personas.ts — data-driven visitor personas (PA–PE).
 *
 * Source of truth for the five behaviour-based personas described in
 * `.claude/docs/personas/`. The numbers here are the machine-readable form of
 * that design doc: interest vectors (publishing fields), zone-entry vectors
 * (provisional venue zone types) and behaviour parameters that make each
 * persona move *differently on the same floor plan* — which is the whole point
 * of the demo ("같은 도면, 사람마다 다른 동선").
 *
 * Ranges in the doc (e.g. walk speed 3.0–4.0 km/h) are collapsed here to a
 * single representative value; the engine samples ±jitter per agent at spawn.
 * The full ranges + rationale live in the per-persona markdown files.
 *
 * Admin overrides: `behavior` values and `share` are tunable at runtime from
 * the control panel; the engine reads the live persona objects every decision.
 */

/** Publishing fields (SIBF exhibitor directory categories, collapsed to 9). */
export type FieldKey =
  | "literature"
  | "art"
  | "social"
  | "philosophy"
  | "history"
  | "children"
  | "study"
  | "digital"
  | "etc";

/** Provisional venue zone types (도서전에 매년 반복되는 구역 유형). */
export type ZoneTypeKey =
  | "domestic" // 국내 단행본관
  | "indie" // 독립출판
  | "children" // 아동관
  | "overseas" // 해외·주빈국관
  | "theme" // 주제전시
  | "goods" // 굿즈·체험존
  | "lecture"; // 강연장

export const FIELD_LABELS: Record<FieldKey, string> = {
  literature: "문학",
  art: "예술",
  social: "사회과학",
  philosophy: "철학·종교",
  history: "역사",
  children: "아동",
  study: "학습참고서",
  digital: "전자출판",
  etc: "기타(굿즈·체험)",
};

export const ZONETYPE_LABELS: Record<ZoneTypeKey, string> = {
  domestic: "국내 단행본관",
  indie: "독립출판",
  children: "아동관",
  overseas: "해외·주빈국관",
  theme: "주제전시",
  goods: "굿즈·체험존",
  lecture: "강연장",
};

/** Behaviour parameters (7장 시뮬 Config). Scalars = range midpoints. */
export interface PersonaBehavior {
  /** 시간 예산(분) — 체류 가능 시간. */
  timeBudget: number;
  /** 보행 속도(km/h). */
  walkSpeed: number;
  /** 부스당 기본 체류(분). */
  dwell: number;
  /** 관심 매칭 시 체류 배수. */
  matchDwellMult: number;
  /** 피로 누적률(1.0 기준). */
  fatigue: number;
  /** 헤맴 취약도(0~1) — 경로 이탈·흔들림. */
  wander: number;
  /** 구역 내 헤맴 계수(0~1) — 구역 안에서 얼마나 훑나. */
  zoneWander: number;
  /** 혼잡 회피도(0~1). */
  congestionAvoid: number;
  /** AI 개입 수용도(0~1). */
  interventionAccept: number;
  /** 발굴 개방도(0~1) — 의외·저매력 구역 수용. */
  discovery: number;
  /** 큐레이션 수용도(0~1). */
  curationAccept: number;
  /** 고정시간 노드 수(강연·사인회). */
  fixedNodes: number;
  /** 굿즈 오픈런 타깃 수. */
  openRunTargets: number;
  /** 짐 부하 민감도(0~1) — 많이 살수록 후반 둔화. */
  baggage: number;
}

export interface PersonaDemographics {
  /** 연령 분포(%) — 합 100. */
  age: { teen20: number; thirties: number; forties: number; fiftyPlus: number };
  /** 직종 분포(%) — 합 100. */
  job: { student: number; worker: number; publisher: number; etc: number };
}

export interface Persona {
  id: "PA" | "PB" | "PC" | "PD" | "PE";
  name: string;
  /** Falk 박물관 방문자 정체성 매핑(학술 뒷배). */
  falk: string;
  color: string;
  /** 전체 방문객 중 비중(%). 관리자 조정 가능. */
  share: number;
  /** 한 줄 근거. */
  blurb: string;
  /** 동선 시그니처(데모에서 보이는 동선 특징). */
  signature: string;
  /** 분야별 관심 벡터(멈출지 거르는 필터). 열 합 ≈ 1. */
  interest: Record<FieldKey, number>;
  /** 구역 진입 선호 벡터(이동 골격). 열 합 ≈ 1. */
  zonePref: Record<ZoneTypeKey, number>;
  behavior: PersonaBehavior;
  demographics: PersonaDemographics;
}

export const personas: Persona[] = [
  {
    id: "PA",
    name: "PA 예약 중심형",
    falk: "Experience Seeker / Explorer 경계",
    color: "#5B8DEF",
    share: 20,
    blurb: "강연 1분 매진·사인회 번호표 — 고정 시간 일정을 들고 다니는 층",
    signature: "고정 이벤트 시간이 못처럼 박히고, 그 사이 빈 시간을 가까운 한산한 부스로 채움",
    interest: { literature: 0.35, art: 0.15, social: 0.1, philosophy: 0.1, history: 0.08, children: 0.0, study: 0.02, digital: 0.05, etc: 0.15 },
    zonePref: { domestic: 0.3, indie: 0.1, children: 0.0, overseas: 0.1, theme: 0.15, goods: 0.15, lecture: 0.2 },
    behavior: {
      timeBudget: 210, walkSpeed: 3.5, dwell: 3.5, matchDwellMult: 2, fatigue: 1.0,
      wander: 0.5, zoneWander: 0.5, congestionAvoid: 0.4, interventionAccept: 0.7,
      discovery: 0.5, curationAccept: 0.6, fixedNodes: 3, openRunTargets: 1.5, baggage: 0.3,
    },
    demographics: {
      age: { teen20: 50, thirties: 30, forties: 15, fiftyPlus: 5 },
      job: { student: 40, worker: 45, publisher: 5, etc: 10 },
    },
  },
  {
    id: "PB",
    name: "PB 굿즈 오픈런형",
    falk: "Experience Seeker",
    color: "#E64980",
    share: 35,
    blurb: "굿즈 흥행·한정굿즈 오픈런·SNS 인증 — 2030 여성 다수층의 핵심 행동. 가장 큰 비중",
    signature: "아침 굿즈·화제 부스 선점 → 빠르게 훑기. 시간 지나면 앞부분 폭주",
    interest: { literature: 0.35, art: 0.25, social: 0.05, philosophy: 0.03, history: 0.04, children: 0.0, study: 0.0, digital: 0.08, etc: 0.2 },
    zonePref: { domestic: 0.25, indie: 0.15, children: 0.0, overseas: 0.1, theme: 0.1, goods: 0.3, lecture: 0.1 },
    behavior: {
      timeBudget: 120, walkSpeed: 4.0, dwell: 2, matchDwellMult: 1.5, fatigue: 1.1,
      wander: 0.7, zoneWander: 0.7, congestionAvoid: 0.6, interventionAccept: 0.8,
      discovery: 0.7, curationAccept: 0.7, fixedNodes: 0.5, openRunTargets: 4.5, baggage: 0.4,
    },
    demographics: {
      age: { teen20: 65, thirties: 25, forties: 8, fiftyPlus: 2 },
      job: { student: 50, worker: 38, publisher: 2, etc: 10 },
    },
  },
  {
    id: "PC",
    name: "PC 발견·탐방형",
    falk: "Explorer",
    color: "#0CA678",
    share: 20,
    blurb: "독립출판 코너를 산책하듯 둘러봄, 저자와 직접 대화, 의외의 발견 추구",
    signature: "독립·의외 부스 깊이 탐색, 가장 구불구불 — 컴패니언 발굴 역할이 최대로 작동",
    interest: { literature: 0.3, art: 0.2, social: 0.1, philosophy: 0.1, history: 0.1, children: 0.05, study: 0.0, digital: 0.05, etc: 0.1 },
    zonePref: { domestic: 0.25, indie: 0.35, children: 0.05, overseas: 0.15, theme: 0.1, goods: 0.05, lecture: 0.05 },
    behavior: {
      timeBudget: 240, walkSpeed: 3.0, dwell: 5.5, matchDwellMult: 3, fatigue: 0.9,
      wander: 0.5, zoneWander: 0.8, congestionAvoid: 0.5, interventionAccept: 0.6,
      discovery: 0.9, curationAccept: 0.7, fixedNodes: 0, openRunTargets: 0.5, baggage: 0.4,
    },
    demographics: {
      age: { teen20: 40, thirties: 30, forties: 20, fiftyPlus: 10 },
      job: { student: 30, worker: 40, publisher: 15, etc: 15 },
    },
  },
  {
    id: "PD",
    name: "PD 목적·심화형",
    falk: "Professional / Hobbyist",
    color: "#7048E8",
    share: 20,
    blurb: "특정 출판사 북클럽·블라인드북 목적 구매, 10만원대 구매자, 저작권·전문 층",
    signature: "타깃 부스 최단 직행 + 깊이 체류. 짐 무거워질수록 후반 둔화",
    interest: { literature: 0.3, art: 0.1, social: 0.2, philosophy: 0.15, history: 0.1, children: 0.05, study: 0.0, digital: 0.05, etc: 0.05 },
    zonePref: { domestic: 0.4, indie: 0.15, children: 0.05, overseas: 0.15, theme: 0.15, goods: 0.05, lecture: 0.05 },
    behavior: {
      timeBudget: 300, walkSpeed: 3.5, dwell: 10, matchDwellMult: 4, fatigue: 0.8,
      wander: 0.3, zoneWander: 0.3, congestionAvoid: 0.3, interventionAccept: 0.3,
      discovery: 0.2, curationAccept: 0.4, fixedNodes: 0.5, openRunTargets: 0, baggage: 0.8,
    },
    demographics: {
      age: { teen20: 25, thirties: 30, forties: 25, fiftyPlus: 20 },
      job: { student: 15, worker: 40, publisher: 30, etc: 15 },
    },
  },
  {
    id: "PE",
    name: "PE 가족·동반형",
    falk: "Facilitator",
    color: "#F59F00",
    share: 5,
    blurb: "가족·아동층. 얼리버드로 밀려난 소수 — 2026 현장판매 복원 시 상향 가능",
    signature: "느린 보행 + 잦은 멈춤 + 휴식 경유의 짧은 루프. 혼잡 회피 최강",
    interest: { literature: 0.05, art: 0.05, social: 0.05, philosophy: 0.0, history: 0.05, children: 0.55, study: 0.15, digital: 0.0, etc: 0.1 },
    zonePref: { domestic: 0.1, indie: 0.05, children: 0.55, overseas: 0.05, theme: 0.05, goods: 0.15, lecture: 0.05 },
    behavior: {
      timeBudget: 150, walkSpeed: 2.0, dwell: 4.5, matchDwellMult: 2, fatigue: 1.4,
      wander: 0.6, zoneWander: 0.6, congestionAvoid: 0.9, interventionAccept: 0.7,
      discovery: 0.3, curationAccept: 0.6, fixedNodes: 0.5, openRunTargets: 1.5, baggage: 0.7,
    },
    demographics: {
      age: { teen20: 10, thirties: 45, forties: 35, fiftyPlus: 10 },
      job: { student: 5, worker: 35, publisher: 5, etc: 55 },
    },
  },
];

/** Admin-editable core parameters (control-panel sliders). */
export interface AdminParamSpec {
  key: keyof PersonaBehavior;
  label: string;
  min: number;
  max: number;
  step: number;
  /** how to format the live value. */
  unit?: string;
}

export const ADMIN_PARAMS: AdminParamSpec[] = [
  { key: "walkSpeed", label: "보행 속도", min: 1.0, max: 5.0, step: 0.1, unit: "km/h" },
  { key: "dwell", label: "부스 체류", min: 1, max: 15, step: 0.5, unit: "분" },
  { key: "congestionAvoid", label: "혼잡 회피", min: 0, max: 1, step: 0.05 },
  { key: "discovery", label: "발굴 개방도", min: 0, max: 1, step: 0.05 },
  { key: "wander", label: "헤맴 취약도", min: 0, max: 1, step: 0.05 },
];

/** Sum of a persona's interest weights over a set of fields (0 if none). */
export function interestMatch(interest: Record<FieldKey, number>, fields: FieldKey[]): number {
  if (!fields || !fields.length) return 0;
  return fields.reduce((s, f) => s + (interest[f] || 0), 0);
}
