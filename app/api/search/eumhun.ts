import glosses from "../../data/generated/eumhun.json";

const dictionary: Record<string, string[]> = glosses;

// Standard study glosses for ambiguous or noisy rows. Keys are pronunciations,
// never array positions. See docs/lexicon-pipeline.md for verification sources.
const reviewed: Record<string, Record<string, string[]>> = {
  金: { 금: ["쇠"], 김: ["사람의 성"] },
  樂: { 악: ["풍류", "노래"], 락: ["즐길"], 낙: ["즐길"], 요: ["좋아할"] },
  北: { 북: ["북녘"], 배: ["달아날"] },
  行: { 행: ["다닐"], 항: ["항렬"] },
  數: { 수: ["셀", "셈"], 삭: ["자주"] },
  說: { 설: ["말씀"], 세: ["달랠"], 열: ["기쁠"] },
  率: { 률: ["비율"], 율: ["비율"], 솔: ["거느릴"] },
  乾: { 건: ["하늘", "마를"] },
  車: { 차: ["수레"], 거: ["수레"] },
  茶: { 차: ["차"], 다: ["차"] },
  女: { 녀: ["계집"], 여: ["계집"] },
  見: { 견: ["볼"], 현: ["나타날", "뵈올"] },
  易: { 역: ["바꿀"], 이: ["쉬울"] },
  惡: { 악: ["악할"], 오: ["미워할"] },
  讀: { 독: ["읽을"], 두: ["구절"] },
  便: { 편: ["편할"], 변: ["똥오줌"] },
  省: { 성: ["살필"], 생: ["덜"] },
  降: { 강: ["내릴"], 항: ["항복할"] },
  切: { 절: ["끊을"], 체: ["온통"] },
  拾: { 습: ["주울"], 십: ["열"] },
  長: { 장: ["길", "어른"] },
  水: { 수: ["물"] },
  土: { 토: ["흙"] },
  王: { 왕: ["임금"] },
  二: { 이: ["두"] },
  年: { 년: ["해"], 연: ["해"] },
  力: { 력: ["힘"], 역: ["힘"] },
  六: { 륙: ["여섯"], 육: ["여섯"] },
  李: { 리: ["오얏"], 이: ["오얏"] },
  林: { 림: ["수풀"], 임: ["수풀"] },
  龍: { 룡: ["용", "미르"], 용: ["용", "미르"] },
};

export type ReadingData = {
  eum: string[];
  hunByEum?: Record<string, string[]>;
  notes?: string[];
};

function isReadingSuffix(token: string, eum: string) {
  if (token === eum) return true;
  const base = token.charCodeAt(0) - 0xac00;
  const initial = eum.charCodeAt(0) - 0xac00;
  if (base % 588 !== initial % 588) return false;
  const from = Math.floor(base / 588);
  const to = Math.floor(initial / 588);
  // ㄹ → ㄴ or ㅇ, and ㄴ → ㅇ.
  return (from === 5 && (to === 2 || to === 11)) || (from === 2 && to === 11);
}

export function addTableReading(data: ReadingData, character: string, eum: string, gloss: string) {
  if (!data.eum.includes(eum)) data.eum.push(eum);
  for (const part of gloss.split(",")) {
    let hun = part.trim();
    if (!hun) continue;
    if (/\s(?:同字|俗字|古字|本字|略字|譌字|갖은자)$/.test(hun)) {
      const notes = data.notes ??= [];
      if (!notes.includes(hun)) notes.push(hun);
      continue;
    }
    // Some word-initial rows repeat the underlying reading (여:女:계집 녀).
    // Strip only a separate reading token with the same vowel and final.
    const suffix = hun.match(/\s+([가-힣])$/);
    if (suffix && isReadingSuffix(suffix[1], eum)) {
      hun = hun.slice(0, suffix.index);
    }
    if (character === "衤" && hun === "옷의") hun = "옷";
    if (character === "爫" && hun === "손톱조") hun = "손톱";
    const groups = data.hunByEum ??= {};
    const values = groups[eum] ??= [];
    if (!values.includes(hun)) values.push(hun);
  }
}

export function finalizeReadings(character: string, data: ReadingData) {
  const groups = data.hunByEum;
  const corrections = reviewed[character];
  if (!groups && !corrections && !data.eum.some(eum => dictionary[character + eum])) return;
  // Unihan can restrict the table's readings. Never move a discarded gloss
  // onto a different pronunciation simply because it is the only one left.
  const selected: Record<string, string[]> = {};
  for (const eum of data.eum) {
    const hun = corrections?.[eum] ?? groups?.[eum] ?? dictionary[character + eum];
    if (hun?.length) selected[eum] = hun;
  }
  data.hunByEum = selected;
}
