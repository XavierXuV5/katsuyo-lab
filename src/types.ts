export type Lang = 'zh' | 'ja';
export type Theme = 'light' | 'dark';
export type VerbGroup = 'godan' | 'ichidan' | 'irregular';

export type ConjugationKey =
  | 'dict'
  | 'masu'
  | 'nai'
  | 'ta'
  | 'nakatta'
  | 'te'
  | 'potential'
  | 'volitional'
  | 'ba'
  | 'imperative'
  | 'prohibitive'
  | 'passive'
  | 'causative'
  | 'causativePassive';

export interface VerbEntry {
  id: string;
  kanji: string;
  reading: string;
  meaningZh: string;
  meaningJa: string;
  group: VerbGroup;
  rowLabel: string; // e.g. 'か行', '下一段', 'サ変'
  stem: string; // e.g. '書', '食べ', ''
  stemReading: string;
  ending: string; // e.g. 'く', 'る', 'する'
  vowelColumn?: 'a' | 'i' | 'u' | 'e' | 'o';
  /** Conjugation keys that are not used in modern Japanese (e.g. ある passive/potential) */
  unavailableForms?: ConjugationKey[];
  forms: Record<ConjugationKey, { text: string; reading: string }>;
}

export type VowelColIndex = 0 | 1 | 2 | 3 | 4; // 0:あ 1:い 2:う 3:え 4:お

export type StageMode = 'strip' | 'gojuon' | 'classify' | 'matrix';

export interface StageSlot {
  /** Stable actor id across steps so blocks smoothly slide/morph instead of re-dropping */
  id?: string;
  label: string;
  sub?: string;
  value?: string;
  highlight?: 'none' | 'coral' | 'dark' | 'teal';
  raised?: boolean;
  pin?: string;
}

export interface StageState {
  mode: StageMode;
  badge: string;
  /** Used in 'strip' mode: isometric blocks along a morpheme track */
  slots?: StageSlot[];
  /** Optional curved arrow connecting slot indices [from, to] */
  arrow?: { from: number; to: number; label?: string };
  /** Used in 'gojuon' mode: 5 isometric vowel pads (あいうえお) */
  gojuon?: {
    rowKana: [string, string, string, string, string]; // e.g. ['か','き','く','け','こ']
    stem: string;
    activeVowel: VowelColIndex;
    fromVowel?: VowelColIndex;
    suffix?: string;
    result?: string;
    note?: string;
  };
  /** Used in 'classify' mode: 3 isometric pedestals comparing groups */
  classify?: {
    cards: Array<{
      title: string;
      example: string;
      reading: string;
      rule: string;
      active: boolean;
    }>;
    footer?: string;
  };
  /** Used in 'matrix' mode: 4-group sound-change or rule comparison tiles */
  matrix?: {
    title: string;
    tiles: Array<{
      endings: string;
      target: string;
      example: string;
      active: boolean;
      tag?: string;
    }>;
  };
}

export interface FormulaLine {
  tokens: Array<{ kind: 'kw' | 'op' | 'val' | 'com' | 'plain'; text: string }>;
}

export interface BreakdownRow {
  key: string;
  sub?: string;
  value: string;
  highlight?: boolean;
}

export interface LessonStep {
  tag: string;
  title: string;
  paragraphs: string[];
  note?: {
    label: string;
    text: string;
  };
  activeLines: number[]; // 1-indexed lines in formula
  buildStage: (verb: VerbEntry) => StageState;
  buildFormula: (verb: VerbEntry) => FormulaLine[];
  buildBreakdown: (verb: VerbEntry) => BreakdownRow[];
  speakKey?: ConjugationKey;
}

export interface Lesson {
  slug: string;
  chapterId: string;
  title: string;
  subtitle: string;
  verbIds: string[];
  steps: LessonStep[];
}

export interface Chapter {
  id: string;
  number: string;
  title: string;
  lessons: Lesson[];
}
