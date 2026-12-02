import { CHAPTERS } from '../data/curriculum';
import { GOJUON_ROWS, VERBS } from '../data/verbs';
import type { ConjugationKey, Lang, VerbEntry } from '../types';
import { UI_STRINGS } from '../i18n';
import { escapeHtml } from '../utils/html';

/* ==========================================================================
   Command-K Search Finder Modal
   ========================================================================== */
export function renderFinderResults(query: string, lang: Lang): string {
  const t = UI_STRINGS[lang];
  const q = query.trim().toLowerCase();
  const parts: string[] = [];
  let isFirstItem = true;

  for (const ch of CHAPTERS) {
    const matchedLessons = ch.lessons.filter((l) => {
      if (!q) return true;
      const verbsText = l.verbIds
        .map((id) => {
          const v = VERBS[id];
          return v ? `${v.kanji} ${v.reading} ${v.meaningZh} ${v.meaningJa}` : '';
        })
        .join(' ');
      const haystack = `${ch.title} ${l.title} ${l.subtitle} ${verbsText}`.toLowerCase();
      return haystack.includes(q);
    });

    if (matchedLessons.length === 0) continue;
    parts.push(`<div class="finder-group">${escapeHtml(ch.number)}. ${escapeHtml(ch.title)}</div>`);
    for (const l of matchedLessons) {
      const selectedCls = isFirstItem ? ' is-selected' : '';
      isFirstItem = false;
      parts.push(`
        <button class="finder-item${selectedCls}" type="button" data-jump-slug="${escapeHtml(l.slug)}">
          <div>
            <div class="finder-item__title">${escapeHtml(l.title)}</div>
            <div class="finder-item__sub">${escapeHtml(l.subtitle)}</div>
          </div>
          <span class="chip chip--tag">${escapeHtml(t.finderSteps(l.steps.length))}</span>
        </button>
      `);
    }
  }

  if (parts.length === 0) {
    return `<div style="padding:28px;text-align:center;color:var(--ink-3);font-size:13.5px;">${escapeHtml(t.finderEmpty)}</div>`;
  }
  return parts.join('');
}

/* ==========================================================================
   Interactive Practice Drill (练习) & Challenge Helpers
   ========================================================================== */
export interface PracticeQuestion {
  verb: VerbEntry;
  targetKey: ConjugationKey;
  targetLabel: string;
  lessonSlug: string;
  options: string[];
  answerText: string;
  answerReading: string;
}

const PRACTICE_FORMS: Array<{ key: ConjugationKey; label: Record<Lang, string>; slug: string }> = [
  { key: 'masu', label: { zh: 'ます形（礼貌体）', ja: 'ます形（丁寧体）' }, slug: 'masu' },
  { key: 'nai', label: { zh: 'ない形（简体否定）', ja: 'ない形（否定）' }, slug: 'nai' },
  { key: 'te', label: { zh: 'て形', ja: 'て形' }, slug: 'te-sokuon' },
  { key: 'ta', label: { zh: 'た形（过去式）', ja: 'た形（過去）' }, slug: 'ta-past' },
  { key: 'potential', label: { zh: '可能形（能够…）', ja: '可能形' }, slug: 'potential' },
  { key: 'volitional', label: { zh: '意向形（…吧）', ja: '意向形' }, slug: 'volitional' },
  { key: 'ba', label: { zh: '假定形「ば形」', ja: '仮定形「ば形」' }, slug: 'conditional-ba' },
  { key: 'passive', label: { zh: '被动形', ja: '受身形' }, slug: 'passive' },
  { key: 'causative', label: { zh: '使役形', ja: '使役形' }, slug: 'causative' },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates plausible, learner-trap distractors tailored to the verb and target conjugation,
 * supplemented by shuffled other conjugations of the same verb.
 */
function buildPlausibleDistractors(verb: VerbEntry, targetKey: ConjugationKey, correctText: string): string[] {
  const candidates: string[] = [];
  const stem = verb.stem || verb.kanji.slice(0, -1);
  const row = GOJUON_ROWS[verb.ending];

  if (targetKey === 'te' || targetKey === 'ta') {
    const tail = targetKey === 'te' ? 'て' : 'た';
    const voicedTail = targetKey === 'te' ? 'で' : 'だ';
    if (verb.id === 'iku') {
      candidates.push(`行い${tail}`, `行き${tail}`);
    } else if (verb.group === 'ichidan') {
      candidates.push(`${stem}っ${tail}`, `${stem}り${tail}`);
    } else if (verb.group === 'godan') {
      if (verb.ending === 'く') candidates.push(`${stem}っ${tail}`, `${stem}い${voicedTail}`);
      if (verb.ending === 'ぐ') candidates.push(`${stem}い${tail}`, `${stem}っ${tail}`);
      if (verb.ending === 'む' || verb.ending === 'ぶ' || verb.ending === 'ぬ') {
        candidates.push(`${stem}っ${tail}`, `${stem}ん${tail}`);
      }
      if (verb.ending === 'う' || verb.ending === 'つ' || verb.ending === 'る') {
        candidates.push(`${stem}い${tail}`, `${stem}ん${voicedTail}`);
      }
    }
  } else if (targetKey === 'nai') {
    if (verb.ending === 'う' && verb.group === 'godan') {
      candidates.push(`${stem}あない`, `${stem}いない`);
    } else if (verb.group === 'godan' && row) {
      candidates.push(`${stem}${row[1]}ない`, `${stem}${row[2]}ない`);
    } else if (verb.group === 'ichidan') {
      candidates.push(`${stem}らない`, `${verb.kanji}ない`);
    } else if (verb.id === 'suru') {
      candidates.push('すない', 'さない');
    } else if (verb.id === 'kuru') {
      candidates.push('来らない');
    }
  } else if (targetKey === 'potential') {
    if (verb.group === 'ichidan') {
      candidates.push(`${stem}れる`, `${stem}られる`.replace('られる', 'える'));
    } else if (verb.id === 'suru') {
      candidates.push('しられる', 'せられる');
    } else if (verb.id === 'kuru') {
      candidates.push('来れる');
    } else if (verb.group === 'godan' && row) {
      candidates.push(`${stem}${row[3]}られる`, `${stem}${row[0]}れる`);
    }
  } else if (targetKey === 'masu') {
    if (verb.id === 'kaeru') {
      candidates.push('帰ます', '帰えります');
    } else if (verb.group === 'ichidan') {
      candidates.push(`${stem}ります`);
    } else if (verb.group === 'godan' && row) {
      candidates.push(`${stem}${row[3]}ます`, `${stem}${row[2]}ます`);
    }
  } else if (targetKey === 'volitional') {
    if (verb.group === 'ichidan') {
      candidates.push(`${stem}ろう`, `${stem}おう`);
    } else if (verb.group === 'godan') {
      candidates.push(`${stem}よう`);
    }
  } else if (targetKey === 'ba') {
    if (verb.group === 'ichidan') {
      candidates.push(`${stem}ば`);
    } else if (verb.group === 'godan' && row) {
      candidates.push(`${stem}${row[3]}れば`);
    }
  } else if (targetKey === 'passive' || targetKey === 'causative') {
    if (verb.group === 'ichidan') {
      candidates.push(targetKey === 'passive' ? `${stem}れる` : `${stem}せる`);
    } else if (verb.id === 'suru') {
      candidates.push(targetKey === 'passive' ? 'しられる' : 'しさせる');
    } else if (verb.group === 'godan' && row) {
      candidates.push(targetKey === 'passive' ? `${stem}${row[0]}られる` : `${stem}${row[0]}させる`);
    }
  }

  const pool = new Set<string>();
  for (const c of shuffleArray(candidates)) {
    if (pool.size >= 3) break;
    if (c && c !== correctText && c !== '—') pool.add(c);
  }
  const unavailable = new Set(verb.unavailableForms ?? []);
  for (const other of shuffleArray(PRACTICE_FORMS)) {
    if (pool.size >= 3) break;
    if (unavailable.has(other.key)) continue;
    const candidate = verb.forms[other.key].text;
    if (candidate !== correctText && candidate !== '—') {
      pool.add(candidate);
    }
  }
  return Array.from(pool);
}

export function createPracticeQuestion(lang: Lang = 'zh'): PracticeQuestion {
  const verbsList = Object.values(VERBS);
  let verb = verbsList[Math.floor(Math.random() * verbsList.length)];
  let formSpec = PRACTICE_FORMS[Math.floor(Math.random() * PRACTICE_FORMS.length)];

  // Ensure the selected verb actually possesses the target conjugation in modern Japanese
  for (let attempt = 0; attempt < 25; attempt++) {
    const unavailable = verb.unavailableForms ?? [];
    if (!unavailable.includes(formSpec.key) && verb.forms[formSpec.key].text !== '—') {
      break;
    }
    verb = verbsList[Math.floor(Math.random() * verbsList.length)];
    formSpec = PRACTICE_FORMS[Math.floor(Math.random() * PRACTICE_FORMS.length)];
  }
  const correct = verb.forms[formSpec.key];

  const distractors = buildPlausibleDistractors(verb, formSpec.key, correct.text);
  const options = shuffleArray([correct.text, ...distractors]);

  return {
    verb,
    targetKey: formSpec.key,
    targetLabel: formSpec.label[lang],
    lessonSlug: formSpec.slug,
    options,
    answerText: correct.text,
    answerReading: correct.reading,
  };
}

export function isPracticeInputCorrect(rawInput: string, question: PracticeQuestion): boolean {
  const normalized = rawInput.trim();
  if (!normalized) return false;
  return normalized === question.answerText || normalized === question.answerReading;
}
