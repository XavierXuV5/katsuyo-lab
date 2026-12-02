import { VERBS } from '../data/verbs';
import type { ConjugationKey, Lang, VerbEntry, VerbGroup } from '../types';
import { UI_STRINGS } from '../i18n';
import { escapeHtml } from '../utils/html';

export type ChartGroupFilter = 'all' | VerbGroup;

export interface ChartViewState {
  filter: ChartGroupFilter;
  query: string;
}

const CHEAT_COLUMNS: Array<{ key: ConjugationKey; label: Record<Lang, string>; slug: string }> = [
  { key: 'dict', label: { zh: '辞書形', ja: '辞書形' }, slug: 'groups' },
  { key: 'masu', label: { zh: 'ます形', ja: 'ます形' }, slug: 'masu' },
  { key: 'nai', label: { zh: 'ない形', ja: 'ない形' }, slug: 'nai' },
  { key: 'te', label: { zh: 'て形', ja: 'て形' }, slug: 'te-sokuon' },
  { key: 'ta', label: { zh: 'た形', ja: 'た形' }, slug: 'ta-past' },
  { key: 'potential', label: { zh: '可能形', ja: '可能形' }, slug: 'potential' },
  { key: 'volitional', label: { zh: '意向形', ja: '意向形' }, slug: 'volitional' },
  { key: 'ba', label: { zh: 'ば形', ja: 'ば形' }, slug: 'conditional-ba' },
  { key: 'passive', label: { zh: '被动形', ja: '受身形' }, slug: 'passive' },
  { key: 'causative', label: { zh: '使役形', ja: '使役形' }, slug: 'causative' },
];

export function renderChartRowsHtml(cState: ChartViewState, lang: Lang): string {
  const t = UI_STRINGS[lang];
  const q = cState.query.trim().toLowerCase();
  const verbsList: VerbEntry[] = Object.values(VERBS).filter((v) => {
    if (cState.filter !== 'all' && v.group !== cState.filter) return false;
    if (!q) return true;
    const haystack = `${v.kanji} ${v.reading} ${v.meaningZh} ${v.meaningJa} ${v.rowLabel}`.toLowerCase();
    return haystack.includes(q);
  });

  if (verbsList.length === 0) {
    return `<tr><td colspan="${CHEAT_COLUMNS.length + 1}" class="chart-empty-cell">${escapeHtml(t.chartEmpty)}</td></tr>`;
  }

  return verbsList
    .map((v) => {
      const meaning = lang === 'ja' ? v.meaningJa : v.meaningZh;
      const unavailable = new Set(v.unavailableForms ?? []);
      const cells = CHEAT_COLUMNS.map((c) => {
        const form = v.forms[c.key];
        if (unavailable.has(c.key) || form.text === '—') {
          return `<td class="jp"><span class="chart-na" title="${lang === 'ja' ? '現代語では通常使いません' : '现代日语中通常无此变形'}">—</span></td>`;
        }
        return `<td class="jp"><button class="cheat-cell-btn" type="button" data-speak-text="${escapeHtml(form.reading)}" title="${escapeHtml(form.reading)}">${escapeHtml(form.text)}</button></td>`;
      }).join('');
      return `
        <tr>
          <th scope="row" class="chart-sticky-col">
            <button class="chart-verb-btn" type="button" data-speak-text="${escapeHtml(v.reading)}" title="${escapeHtml(v.reading)} · ${escapeHtml(meaning)}">
              <strong>${escapeHtml(v.kanji)}</strong>
              <span class="chart-verb-meta">${escapeHtml(v.rowLabel)} · ${escapeHtml(meaning)}</span>
            </button>
          </th>
          ${cells}
        </tr>
      `;
    })
    .join('');
}

export function renderChartPageHtml(cState: ChartViewState, lang: Lang): string {
  const t = UI_STRINGS[lang];
  const totalCount = Object.keys(VERBS).length;
  const headCells = CHEAT_COLUMNS.map(
    (c) =>
      `<th><button class="cheat-jump" type="button" data-jump-slug="${c.slug}" title="${escapeHtml(t.chartJumpTitle)}">${escapeHtml(c.label[lang])}</button></th>`
  ).join('');

  return `
    <div class="subpage chart-page">
      <div class="subpage-toolbar">
        <div class="subpage-toolbar__left">
          <h1 class="subpage-title">${escapeHtml(t.chartTitle)}</h1>
          <span class="subpage-sub">${escapeHtml(t.chartHint)}</span>
        </div>
        <div class="subpage-toolbar__controls chart-controls">
          <div class="seg-group" role="group">
            <button class="seg-btn ${cState.filter === 'all' ? 'is-active' : ''}" type="button" data-chart-filter="all">${escapeHtml(t.chartFilterAll(totalCount))}</button>
            <button class="seg-btn ${cState.filter === 'godan' ? 'is-active' : ''}" type="button" data-chart-filter="godan">${escapeHtml(t.chartFilterGodan)}</button>
            <button class="seg-btn ${cState.filter === 'ichidan' ? 'is-active' : ''}" type="button" data-chart-filter="ichidan">${escapeHtml(t.chartFilterIchidan)}</button>
            <button class="seg-btn ${cState.filter === 'irregular' ? 'is-active' : ''}" type="button" data-chart-filter="irregular">${escapeHtml(t.chartFilterIrregular)}</button>
          </div>
          <input
            class="chart-search-input"
            id="chartSearchInput"
            type="search"
            value="${escapeHtml(cState.query)}"
            placeholder="${escapeHtml(t.chartSearchPlaceholder)}"
            autocomplete="off"
          />
        </div>
      </div>

      <section class="panel chart-table-panel">
        <div class="chart-scroll">
          <table class="cheat-table cheat-table--page">
            <thead>
              <tr>
                <th class="chart-sticky-col chart-sticky-corner">${escapeHtml(t.chartColVerb)}</th>
                ${headCells}
              </tr>
            </thead>
            <tbody id="chartTableBody">${renderChartRowsHtml(cState, lang)}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}
