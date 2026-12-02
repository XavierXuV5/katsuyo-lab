import { CHAPTERS } from '../data/curriculum';
import { VERBS } from '../data/verbs';
import type { ConjugationKey, Lang, VerbEntry } from '../types';
import { UI_STRINGS } from '../i18n';

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/* ==========================================================================
   Command-K Search Finder Modal
   ========================================================================== */
export function renderFinderResults(query: string, lang: Lang): string {
  const q = query.trim().toLowerCase();
  const parts: string[] = [];

  for (const ch of CHAPTERS) {
    const matchedLessons = ch.lessons.filter((l) => {
      if (!q) return true;
      const verbsText = l.verbIds
        .map((id) => {
          const v = VERBS[id];
          return v ? `${v.kanji} ${v.reading} ${v.meaningZh}` : '';
        })
        .join(' ');
      const haystack = `${ch.title} ${l.title} ${l.subtitle} ${verbsText}`.toLowerCase();
      return haystack.includes(q);
    });

    if (matchedLessons.length === 0) continue;
    parts.push(`<div class="finder-group">${ch.number}. ${escapeHtml(ch.title)}</div>`);
    for (const l of matchedLessons) {
      parts.push(`
        <button class="finder-item" type="button" data-jump-slug="${escapeHtml(l.slug)}">
          <div>
            <div class="finder-item__title">${escapeHtml(l.title)}</div>
            <div class="finder-item__sub">${escapeHtml(l.subtitle)}</div>
          </div>
          <span class="chip chip--tag">${l.steps.length} 步</span>
        </button>
      `);
    }
  }

  if (parts.length === 0) {
    return `<div style="padding:28px;text-align:center;color:var(--ink-3);font-size:13.5px;">${escapeHtml(UI_STRINGS[lang].finderEmpty)}</div>`;
  }
  return parts.join('');
}

/* ==========================================================================
   Conjugation Cheat Sheet Modal (活用表)
   ========================================================================== */
const CHEAT_COLUMNS: Array<{ key: ConjugationKey; label: string; slug: string }> = [
  { key: 'dict', label: '辞書形', slug: 'groups' },
  { key: 'masu', label: 'ます形', slug: 'masu' },
  { key: 'nai', label: 'ない形', slug: 'nai' },
  { key: 'te', label: 'て形', slug: 'te-sokuon' },
  { key: 'ta', label: 'た形', slug: 'ta-past' },
  { key: 'potential', label: '可能形', slug: 'potential' },
  { key: 'volitional', label: '意向形', slug: 'volitional' },
  { key: 'ba', label: 'ば形', slug: 'conditional-ba' },
  { key: 'passive', label: '被动形', slug: 'passive' },
  { key: 'causative', label: '使役形', slug: 'causative' },
];

export function renderCheatSheetBody(): string {
  const verbsList: VerbEntry[] = Object.values(VERBS);
  const headCells = CHEAT_COLUMNS.map(
    (c) =>
      `<th><button class="cheat-jump" type="button" data-jump-slug="${c.slug}" title="跳转到课程">${escapeHtml(c.label)}</button></th>`
  ).join('');

  const rows = verbsList
    .map((v) => {
      const cells = CHEAT_COLUMNS.map(
        (c) => `<td class="jp" title="${escapeHtml(v.forms[c.key].reading)}">${escapeHtml(v.forms[c.key].text)}</td>`
      ).join('');
      return `
        <tr>
          <td><strong>${escapeHtml(v.kanji)}</strong> <span style="color:var(--ink-3);font-size:11.5px;">${escapeHtml(v.rowLabel)}</span></td>
          ${cells}
        </tr>
      `;
    })
    .join('');

  return `
    <p style="margin:0 0 12px;font-size:13px;color:var(--ink-3);">点击表头任意活用名称，即可直接跳转到对应动画讲解课程。</p>
    <div class="cheat-table-wrap">
      <table class="cheat-table">
        <thead>
          <tr>
            <th>动词 / 分类</th>
            ${headCells}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

/* ==========================================================================
   Interactive Practice Drill (练习)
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

const PRACTICE_FORMS: Array<{ key: ConjugationKey; label: string; slug: string }> = [
  { key: 'masu', label: 'ます形（礼貌体）', slug: 'masu' },
  { key: 'nai', label: 'ない形（简体否定）', slug: 'nai' },
  { key: 'te', label: 'て形', slug: 'te-sokuon' },
  { key: 'ta', label: 'た形（过去式）', slug: 'ta-past' },
  { key: 'potential', label: '可能形（能够…）', slug: 'potential' },
  { key: 'volitional', label: '意向形（…吧）', slug: 'volitional' },
  { key: 'ba', label: '假定形「ば形」', slug: 'conditional-ba' },
  { key: 'passive', label: '被动形', slug: 'passive' },
  { key: 'causative', label: '使役形', slug: 'causative' },
];

export function createPracticeQuestion(): PracticeQuestion {
  const verbsList = Object.values(VERBS);
  const verb = verbsList[Math.floor(Math.random() * verbsList.length)];
  const formSpec = PRACTICE_FORMS[Math.floor(Math.random() * PRACTICE_FORMS.length)];
  const correct = verb.forms[formSpec.key];

  // Build 3 plausible distractors from other forms of the same verb
  const pool = new Set<string>([correct.text]);
  for (const other of PRACTICE_FORMS) {
    if (pool.size >= 4) break;
    const candidate = verb.forms[other.key].text;
    if (candidate !== correct.text) {
      pool.add(candidate);
    }
  }
  const options = Array.from(pool).sort(() => Math.random() - 0.5);

  return {
    verb,
    targetKey: formSpec.key,
    targetLabel: formSpec.label,
    lessonSlug: formSpec.slug,
    options,
    answerText: correct.text,
    answerReading: correct.reading,
  };
}
