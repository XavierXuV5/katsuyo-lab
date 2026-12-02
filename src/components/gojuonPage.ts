import type { ConjugationKey } from '../types';
import { VERBS } from '../data/verbs';

export interface KanaCell {
  hira: string;
  kata: string;
  romaji: string;
  colIndex: number; // 0:あ 1:い 2:う 3:え 4:お
}

export interface GojuonRow {
  id: string;
  label: string;
  consonant: string;
  group: 'seion' | 'dakuon';
  verbId?: string; // representative Godan verb for this consonant row
  cells: Array<KanaCell | null>; // 5 columns: あ い う え お
}

export const VOWEL_COLS: Array<{
  index: number;
  kana: string;
  kata: string;
  romaji: string;
  segmentLabel: string;
  verbRole: string;
  lessonSlug: string;
  formKey: ConjugationKey;
}> = [
  {
    index: 0,
    kana: 'あ',
    kata: 'ア',
    romaji: 'a',
    segmentLabel: 'あ段',
    verbRole: '否定・被动・使役',
    lessonSlug: 'nai',
    formKey: 'nai',
  },
  {
    index: 1,
    kana: 'い',
    kata: 'イ',
    romaji: 'i',
    segmentLabel: 'い段',
    verbRole: '礼貌ます形',
    lessonSlug: 'masu',
    formKey: 'masu',
  },
  {
    index: 2,
    kana: 'う',
    kata: 'ウ',
    romaji: 'u',
    segmentLabel: 'う段',
    verbRole: '原形 (辞書形)',
    lessonSlug: 'gojuon-rail',
    formKey: 'dict',
  },
  {
    index: 3,
    kana: 'え',
    kata: 'エ',
    romaji: 'e',
    segmentLabel: 'え段',
    verbRole: '可能・假定・命令',
    lessonSlug: 'potential',
    formKey: 'potential',
  },
  {
    index: 4,
    kana: 'お',
    kata: 'オ',
    romaji: 'o',
    segmentLabel: 'お段',
    verbRole: '意向形 (〜おう)',
    lessonSlug: 'volitional',
    formKey: 'volitional',
  },
];

const c = (hira: string, kata: string, romaji: string, colIndex: number): KanaCell => ({
  hira,
  kata,
  romaji,
  colIndex,
});

export const GOJUON_ROWS_DATA: GojuonRow[] = [
  {
    id: 'a',
    label: 'あ行',
    consonant: '∅',
    group: 'seion',
    cells: [c('あ', 'ア', 'a', 0), c('い', 'イ', 'i', 1), c('う', 'ウ', 'u', 2), c('え', 'エ', 'e', 3), c('お', 'オ', 'o', 4)],
  },
  {
    id: 'ka',
    label: 'か行',
    consonant: 'k',
    group: 'seion',
    verbId: 'kaku',
    cells: [c('か', 'カ', 'ka', 0), c('き', 'キ', 'ki', 1), c('く', 'ク', 'ku', 2), c('け', 'ケ', 'ke', 3), c('こ', 'コ', 'ko', 4)],
  },
  {
    id: 'sa',
    label: 'さ行',
    consonant: 's',
    group: 'seion',
    verbId: 'hanasu',
    cells: [c('さ', 'サ', 'sa', 0), c('し', 'シ', 'shi', 1), c('す', 'ス', 'su', 2), c('せ', 'セ', 'se', 3), c('そ', 'ソ', 'so', 4)],
  },
  {
    id: 'ta',
    label: 'た行',
    consonant: 't',
    group: 'seion',
    verbId: 'matsu',
    cells: [c('た', 'タ', 'ta', 0), c('ち', 'チ', 'chi', 1), c('つ', 'ツ', 'tsu', 2), c('て', 'テ', 'te', 3), c('と', 'ト', 'to', 4)],
  },
  {
    id: 'na',
    label: 'な行',
    consonant: 'n',
    group: 'seion',
    verbId: 'shinu',
    cells: [c('な', 'ナ', 'na', 0), c('に', 'ニ', 'ni', 1), c('ぬ', 'ヌ', 'nu', 2), c('ね', 'ネ', 'ne', 3), c('の', 'ノ', 'no', 4)],
  },
  {
    id: 'ha',
    label: 'は行',
    consonant: 'h',
    group: 'seion',
    cells: [c('は', 'ハ', 'ha', 0), c('ひ', 'ヒ', 'hi', 1), c('ふ', 'フ', 'fu', 2), c('へ', 'ヘ', 'he', 3), c('ほ', 'ホ', 'ho', 4)],
  },
  {
    id: 'ma',
    label: 'ま行',
    consonant: 'm',
    group: 'seion',
    verbId: 'yomu',
    cells: [c('ま', 'マ', 'ma', 0), c('み', 'ミ', 'mi', 1), c('む', 'ム', 'mu', 2), c('め', 'メ', 'me', 3), c('も', 'モ', 'mo', 4)],
  },
  {
    id: 'ya',
    label: 'や行',
    consonant: 'y',
    group: 'seion',
    cells: [c('や', 'ヤ', 'ya', 0), null, c('ゆ', 'ユ', 'yu', 2), null, c('よ', 'ヨ', 'yo', 4)],
  },
  {
    id: 'ra',
    label: 'ら行',
    consonant: 'r',
    group: 'seion',
    verbId: 'kaeru',
    cells: [c('ら', 'ラ', 'ra', 0), c('り', 'リ', 'ri', 1), c('る', 'ル', 'ru', 2), c('れ', 'レ', 're', 3), c('ろ', 'ロ', 'ro', 4)],
  },
  {
    id: 'wa',
    label: 'わ行',
    consonant: 'w',
    group: 'seion',
    verbId: 'kau',
    cells: [c('わ', 'ワ', 'wa', 0), null, null, null, c('を', 'ヲ', 'wo', 4)],
  },
  {
    id: 'ga',
    label: 'が行',
    consonant: 'g',
    group: 'dakuon',
    verbId: 'oyogu',
    cells: [c('が', 'ガ', 'ga', 0), c('ぎ', 'ギ', 'gi', 1), c('ぐ', 'グ', 'gu', 2), c('げ', 'ゲ', 'ge', 3), c('ご', 'ゴ', 'go', 4)],
  },
  {
    id: 'za',
    label: 'ざ行',
    consonant: 'z',
    group: 'dakuon',
    cells: [c('ざ', 'ザ', 'za', 0), c('じ', 'ジ', 'ji', 1), c('ず', 'ズ', 'zu', 2), c('ぜ', 'ゼ', 'ze', 3), c('ぞ', 'ゾ', 'zo', 4)],
  },
  {
    id: 'da',
    label: 'だ行',
    consonant: 'd',
    group: 'dakuon',
    cells: [c('だ', 'ダ', 'da', 0), c('ぢ', 'ヂ', 'ji', 1), c('づ', 'ヅ', 'zu', 2), c('で', 'デ', 'de', 3), c('ど', 'ド', 'do', 4)],
  },
  {
    id: 'ba',
    label: 'ば行',
    consonant: 'b',
    group: 'dakuon',
    verbId: 'asobu',
    cells: [c('ば', 'バ', 'ba', 0), c('び', 'ビ', 'bi', 1), c('ぶ', 'ブ', 'bu', 2), c('べ', 'ベ', 'be', 3), c('ぼ', 'ボ', 'bo', 4)],
  },
  {
    id: 'pa',
    label: 'ぱ行',
    consonant: 'p',
    group: 'dakuon',
    cells: [c('ぱ', 'パ', 'pa', 0), c('ぴ', 'ピ', 'pi', 1), c('ぷ', 'プ', 'pu', 2), c('ぺ', 'ペ', 'pe', 3), c('ぽ', 'ポ', 'po', 4)],
  },
];

export type GojuonFilter = 'seion' | 'dakuon' | 'godan';
export type KanaScriptMode = 'both' | 'hira' | 'kata';

export interface GojuonViewState {
  filter: GojuonFilter;
  script: KanaScriptMode;
  selectedRowId: string;
  selectedCol: number;
}

export function renderGojuonPageHtml(gState: GojuonViewState, speakIcon: string): string {
  const rows = GOJUON_ROWS_DATA.filter((r) => {
    if (gState.filter === 'seion') return r.group === 'seion';
    if (gState.filter === 'dakuon') return r.group === 'dakuon';
    return Boolean(r.verbId);
  });

  // Ensure selected row is visible under current filter
  const activeRow = rows.find((r) => r.id === gState.selectedRowId) ?? rows[0];
  const activeCol = gState.selectedCol;
  const activeCell = activeRow.cells[activeCol] ?? activeRow.cells.find((x): x is KanaCell => x !== null)!;
  const colMeta = VOWEL_COLS[activeCell.colIndex];

  const colHeadersHtml = VOWEL_COLS.map((col) => {
    const isActiveCol = col.index === activeCell.colIndex;
    const isDictCol = col.index === 2;
    return `
      <div class="gx-col-head ${isActiveCol ? 'is-axis-active' : ''} ${isDictCol ? 'is-dict-col' : ''}">
        <div class="gx-col-head__top">
          <span class="gx-col-head__kana jp">${col.segmentLabel}</span>
          <span class="gx-col-head__romaji mono">${col.romaji}</span>
        </div>
        <div class="gx-col-head__role">${col.verbRole}</div>
      </div>
    `;
  }).join('');

  const rowsHtml = rows
    .map((row) => {
      const isActiveRow = row.id === activeRow.id;
      const cellsHtml = row.cells
        .map((cell, colIdx) => {
          const isColHit = colIdx === activeCell.colIndex;
          if (!cell) {
            return `<div class="gx-cell gx-cell--empty ${isActiveRow ? 'is-row-hit' : ''} ${isColHit ? 'is-col-hit' : ''}" aria-hidden="true">·</div>`;
          }
          const isExact = isActiveRow && isColHit;
          const mainKana = gState.script === 'kata' ? cell.kata : cell.hira;
          const subKana = gState.script === 'both' ? cell.kata : '';
          return `
            <button
              class="gx-cell ${isExact ? 'is-exact' : ''} ${isActiveRow ? 'is-row-hit' : ''} ${isColHit ? 'is-col-hit' : ''}"
              type="button"
              data-gx-row="${row.id}"
              data-gx-col="${colIdx}"
              title="${cell.hira} (${cell.romaji})"
            >
              <div class="gx-cell__top">
                <span class="gx-cell__main jp">${mainKana}</span>
                ${subKana ? `<span class="gx-cell__sub jp">${subKana}</span>` : ''}
              </div>
              <span class="gx-cell__romaji mono">${cell.romaji}</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="gx-row ${isActiveRow ? 'is-row-active' : ''}">
          <div class="gx-row-head ${isActiveRow ? 'is-axis-active' : ''}">
            <span class="gx-row-head__label jp">${row.label}</span>
            <span class="gx-row-head__cons mono">${row.consonant === '∅' ? '母音' : `${row.consonant}-`}</span>
          </div>
          ${cellsHtml}
        </div>
      `;
    })
    .join('');

  const verbExample = activeRow.verbId ? VERBS[activeRow.verbId] : null;
  const verbConjugationHtml = verbExample
    ? `
      <div class="gx-verb-box">
        <div class="gx-verb-box__head">
          <span class="chip chip--tag">${verbExample.rowLabel}</span>
          <span class="gx-verb-box__dict jp">${verbExample.kanji}（${verbExample.reading}）· ${verbExample.meaningZh}</span>
        </div>
        <div class="gx-verb-form">
          <span class="gx-verb-form__label">${colMeta.segmentLabel} · ${colMeta.verbRole}</span>
          <strong class="gx-verb-form__val jp">${verbExample.forms[colMeta.formKey].text}</strong>
        </div>
        <button class="btn btn--primary gx-jump-btn" type="button" data-jump-slug="${colMeta.lessonSlug}">
          <span>去「${colMeta.verbRole}」动画课</span>
        </button>
      </div>
    `
    : `
      <div class="gx-verb-box gx-verb-box--muted">
        <div class="gx-verb-form__label">提示</div>
        <p style="margin:4px 0 0;font-size:12px;color:var(--ink-2);line-height:1.45;">
          当前行（${activeRow.label}）一般不作为五段动词词尾；可切换上方「五段活用行」或点击 か・さ・た・な・ば・ま・ら・わ・が 行查看动词移位示例。
        </p>
      </div>
    `;

  return `
    <div class="gojuon-page">
      <div class="gojuon-toolbar">
        <div class="gojuon-toolbar__left">
          <h1 class="gojuon-title">五十音纵横坐标表</h1>
          <span class="gojuon-sub">纵轴为辅音「行」 · 横轴为元音「段」 · 点击任意假名联动十字坐标与发音</span>
        </div>
        <div class="gojuon-toolbar__controls">
          <div class="seg-group" role="group" aria-label="假名分类">
            <button class="seg-btn ${gState.filter === 'seion' ? 'is-active' : ''}" type="button" data-gx-filter="seion">清音 46 音</button>
            <button class="seg-btn ${gState.filter === 'dakuon' ? 'is-active' : ''}" type="button" data-gx-filter="dakuon">浊音・半浊音</button>
            <button class="seg-btn ${gState.filter === 'godan' ? 'is-active' : ''}" type="button" data-gx-filter="godan">五段活用行 (9行)</button>
          </div>
          <div class="seg-group" role="group" aria-label="文字显示">
            <button class="seg-btn ${gState.script === 'both' ? 'is-active' : ''}" type="button" data-gx-script="both">平+片</button>
            <button class="seg-btn ${gState.script === 'hira' ? 'is-active' : ''}" type="button" data-gx-script="hira">平假名</button>
            <button class="seg-btn ${gState.script === 'kata' ? 'is-active' : ''}" type="button" data-gx-script="kata">片假名</button>
          </div>
        </div>
      </div>

      <div class="gojuon-body">
        <section class="panel gx-matrix-panel">
          <div class="gx-grid-head">
            <div class="gx-corner">
              <span class="gx-corner__x">段 (横轴) →</span>
              <span class="gx-corner__y">↓ 行 (纵轴)</span>
            </div>
            ${colHeadersHtml}
          </div>
          <div class="gx-grid-rows">
            ${rowsHtml}
          </div>
        </section>

        <aside class="gx-inspector">
          <section class="card gx-detail-card">
            <div class="card__head">
              <span class="step-card__eyebrow">坐标交点 · ${activeRow.label} × ${colMeta.segmentLabel}</span>
              <button class="speak-btn" type="button" id="gxSpeakBtn">${speakIcon}<span>朗读假名</span></button>
            </div>
            <div class="gx-hero">
              <div class="gx-hero__kana jp">${activeCell.hira}</div>
              <div class="gx-hero__meta">
                <div class="gx-hero__pair">
                  <span class="inline-jp">平 ${activeCell.hira}</span>
                  <span class="inline-coral">片 ${activeCell.kata}</span>
                </div>
                <div class="gx-hero__romaji mono">/${activeCell.romaji}/</div>
              </div>
            </div>
            <div class="mem-rows">
              <div class="mem-row">
                <div class="mem-row__left"><span class="mem-row__key">纵轴 (辅音行)</span></div>
                <span class="mem-row__val">${activeRow.label}（${activeRow.consonant === '∅' ? '纯元音' : `辅音 ${activeRow.consonant}`}）</span>
              </div>
              <div class="mem-row is-here">
                <div class="mem-row__left"><span class="mem-row__key">横轴 (元音段)</span></div>
                <span class="mem-row__val">${colMeta.segmentLabel}（${colMeta.romaji}）</span>
              </div>
              <div class="mem-row">
                <div class="mem-row__left"><span class="mem-row__key">拨音 (独立鼻音)</span></div>
                <button class="cheat-jump jp" type="button" data-gx-speak-kana="ん">ん / ン (n) 🔊</button>
              </div>
            </div>
          </section>

          <section class="card gx-verb-card">
            <div class="card__head">
              <h3 class="card__title">该坐标在动词变形中的作用</h3>
            </div>
            ${verbConjugationHtml}
          </section>
        </aside>
      </div>
    </div>
  `;
}
