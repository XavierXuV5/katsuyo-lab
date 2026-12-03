import './styles/tokens.css';
import './styles/layout.css';
import './styles/stage.css';

import { ALL_LESSONS, CHAPTERS, findLesson, getVerb } from './data/curriculum';
import { UI_STRINGS } from './i18n';
import { renderStageSvg } from './engine/stageRenderer';
import {
  createPracticeQuestion,
  isPracticeInputCorrect,
  renderFinderResults,
} from './components/modals';
import {
  GOJUON_ROWS_DATA,
  renderGojuonPageHtml,
  type GojuonFilter,
  type GojuonViewState,
  type KanaScriptMode,
} from './components/gojuonPage';
import {
  renderPracticePageHtml,
  type PracticeMode,
  type PracticeViewState,
} from './components/practicePage';
import {
  renderChartPageHtml,
  renderChartRowsHtml,
  type ChartGroupFilter,
  type ChartViewState,
} from './components/chartPage';
import {
  CHALLENGE_DURATION_SEC,
  renderChallengePageHtml,
  type ChallengeViewState,
} from './components/challengePage';
import type { FormulaLine, Lang, Theme } from './types';
import { escapeHtml } from './utils/html';
import {
  canNativeInstall,
  initPwaInstall,
  isPwaStandalone,
  renderPwaGuideHtml,
  triggerNativeInstall,
} from './pwa/installGuide';
import { createAiDrawerController } from './components/aiDrawer';
import type { AiExtraContext } from './shared/aiTypes';

/* ==========================================================================
   State & Persistence
   ========================================================================== */
const STORAGE_PROGRESS = 'katsuyo_done_v1';
const STORAGE_THEME = 'katsuyo_theme_v1';
const STORAGE_LANG = 'katsuyo_lang_v1';
const STORAGE_BEST_SCORE = 'katsuyo_best_score_v1';

type PageId = 'learn' | 'gojuon' | 'practice' | 'chart' | 'challenge';

interface AppState {
  activePage: PageId;
  lessonSlug: string;
  stepIndex: number; // 0-indexed
  verbId: string;
  lang: Lang;
  theme: Theme;
  openChapters: Set<string>;
  completedSlugs: Set<string>;
  sidebarOpen: boolean;
  lastNavDir: 'forward' | 'back';
  gojuon: GojuonViewState;
  practice: PracticeViewState;
  chart: ChartViewState;
  challenge: ChallengeViewState;
}

function loadCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function saveCompleted(set: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

function loadBestScore(): number {
  try {
    const raw = Number.parseInt(localStorage.getItem(STORAGE_BEST_SCORE) || '0', 10);
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    localStorage.setItem(STORAGE_BEST_SCORE, String(score));
  } catch {
    // ignore storage errors
  }
}

function parseHash(): { page: PageId; slug: string; stepIndex: number } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'gojuon' || hash === 'practice' || hash === 'chart' || hash === 'challenge') {
    return { page: hash, slug: ALL_LESSONS[0].slug, stepIndex: 0 };
  }
  const [rawSlug, rawStep] = hash.split('/');
  const { lesson } = findLesson(rawSlug || ALL_LESSONS[0].slug);
  const parsed = Number.parseInt(rawStep || '1', 10);
  const clampedStep = Number.isFinite(parsed)
    ? Math.max(0, Math.min(lesson.steps.length - 1, parsed - 1))
    : 0;
  return { page: 'learn', slug: lesson.slug, stepIndex: clampedStep };
}

const initialRoute = parseHash();
const initialLessonInfo = findLesson(initialRoute.slug);
const initialLang: Lang = localStorage.getItem(STORAGE_LANG) === 'ja' ? 'ja' : 'zh';

const state: AppState = {
  activePage: initialRoute.page,
  lessonSlug: initialLessonInfo.lesson.slug,
  stepIndex: initialRoute.stepIndex,
  verbId: initialLessonInfo.lesson.verbIds[0],
  lang: initialLang,
  theme: localStorage.getItem(STORAGE_THEME) === 'dark' ? 'dark' : 'light',
  openChapters: new Set([initialLessonInfo.chapter.id]),
  completedSlugs: loadCompleted(),
  sidebarOpen: false,
  lastNavDir: 'forward',
  gojuon: {
    filter: 'seion',
    script: 'both',
    selectedRowId: 'ka',
    selectedCol: 2,
  },
  practice: {
    mode: 'choice',
    question: createPracticeQuestion(initialLang),
    answered: null,
    isCorrect: false,
    total: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    history: [],
  },
  chart: {
    filter: 'all',
    query: '',
  },
  challenge: {
    status: 'running',
    timeLeft: CHALLENGE_DURATION_SEC,
    score: 0,
    total: 0,
    streak: 0,
    maxStreak: 0,
    best: loadBestScore(),
    question: createPracticeQuestion(initialLang),
    lastResult: null,
  },
};

document.documentElement.dataset.theme = state.theme;
document.documentElement.lang = state.lang === 'ja' ? 'ja' : 'zh-CN';

function syncMetaThemeColor(): void {
  const meta = document.getElementById('metaThemeColor');
  if (meta) {
    meta.setAttribute('content', state.theme === 'dark' ? '#111827' : '#ffffff');
  }
}
syncMetaThemeColor();

/* ==========================================================================
   Icons & SVG Helpers
   ========================================================================== */
const ICONS = {
  brand: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M12 3L21 7.5L12 12L3 7.5L12 3Z" fill="#38bdf8"/>
    <path d="M3 12L12 16.5L21 12" stroke="#f8fafc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3 16.5L12 21L21 16.5" stroke="#f8fafc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>
  </svg>`,
  learn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  gojuon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
  practice: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  chart: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`,
  challenge: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  search: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  globe: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  moon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  sun: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  chevRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
  chevLeft: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  doc: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  checkCircle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>`,
  bulb: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`,
  formula: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>`,
  speaker: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  replay: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  install: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg>`,
  spark: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/></svg>`,
  send: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
};

/** Isometric staircase badge matching Algo Lab's top-right lesson progress visual */
function renderStairsSvg(currentIndex: number, totalInChapter: number): string {
  const steps = Math.max(2, Math.min(4, totalInChapter));
  const activeStep = Math.min(steps - 1, currentIndex);
  const parts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const x = 6 + i * 11;
    const y = 26 - i * 6;
    const isCur = i === activeStep;
    parts.push(
      `<polygon points="${x},${y} ${x + 11},${y - 5} ${x + 21},${y} ${x + 10},${y + 5}" fill="${isCur ? 'var(--coral)' : 'var(--paper-raised)'}" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`,
      `<polygon points="${x},${y} ${x + 10},${y + 5} ${x + 10},${y + 12} ${x},${y + 7}" fill="${isCur ? 'var(--coral-deep)' : 'var(--paper-sunk)'}" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`,
      `<polygon points="${x + 10},${y + 5} ${x + 21},${y} ${x + 21},${y + 7} ${x + 10},${y + 12}" fill="${isCur ? 'var(--coral-200)' : 'var(--paper-sunk-strong)'}" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`
    );
  }
  return `<svg class="stairs" viewBox="0 0 58 40" aria-hidden="true">${parts.join('')}</svg>`;
}

function renderFormulaHtml(lines: FormulaLine[], activeLines: number[]): string {
  return lines
    .map((line, idx) => {
      const lineNo = idx + 1;
      const isActive = activeLines.includes(lineNo);
      const tokensHtml = line.tokens
        .map((t) => {
          const safe = escapeHtml(t.text);
          if (t.kind === 'plain') return safe;
          return `<span class="tok-${t.kind}">${safe}</span>`;
        })
        .join('');
      return `<div class="code__line ${isActive ? 'is-active' : ''}">
        <span class="code__gutter">${lineNo}</span>
        <span class="code__text">${tokensHtml}</span>
      </div>`;
    })
    .join('');
}

/* ==========================================================================
   Toast & Speech Helpers (with cached ja-JP voice lookup)
   ========================================================================== */
let toastTimer: number | undefined;
function showToast(msg: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2600);
}

let cachedJaVoice: SpeechSynthesisVoice | null = null;
function resolveJaVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const matched = voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null;
  if (matched) cachedJaVoice = matched;
  return cachedJaVoice;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  resolveJaVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    resolveJaVoice();
  });
}

function speakJapanese(text: string, btn?: HTMLElement | null): void {
  if (!('speechSynthesis' in window)) {
    showToast(UI_STRINGS[state.lang].toastSpeechUnsupported);
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ja-JP';
  utter.rate = 0.88;
  const jaVoice = resolveJaVoice();
  if (jaVoice) utter.voice = jaVoice;
  if (btn) {
    btn.classList.add('is-speaking');
    const clear = () => btn.classList.remove('is-speaking');
    utter.onend = clear;
    utter.onerror = clear;
  }
  window.speechSynthesis.speak(utter);
}

/* ==========================================================================
   Navigation & State Updates
   ========================================================================== */
function markCurrentIfLast(): void {
  const { lesson } = findLesson(state.lessonSlug);
  if (state.stepIndex === lesson.steps.length - 1) {
    state.completedSlugs.add(lesson.slug);
    saveCompleted(state.completedSlugs);
  }
}

function syncHash(): void {
  const target =
    state.activePage === 'learn'
      ? `#/${state.lessonSlug}/${state.stepIndex + 1}`
      : `#/${state.activePage}`;
  if (window.location.hash !== target) {
    history.replaceState(null, '', target);
  }
}

function switchPage(page: PageId): void {
  if (state.activePage === 'challenge' && page !== 'challenge') {
    stopChallengeTimer();
  }
  state.activePage = page;
  state.sidebarOpen = false;
  syncHash();
  if (page === 'challenge') {
    startChallenge();
    renderAll();
    return;
  }
  renderAll();
}

function navigateToLesson(slug: string, stepIndex = 0): void {
  if (state.activePage === 'challenge') {
    stopChallengeTimer();
  }
  const info = findLesson(slug);
  state.activePage = 'learn';
  state.lessonSlug = info.lesson.slug;
  state.stepIndex = Math.max(0, Math.min(info.lesson.steps.length - 1, stepIndex));
  if (!info.lesson.verbIds.includes(state.verbId)) {
    state.verbId = info.lesson.verbIds[0];
  }
  state.openChapters = new Set([info.chapter.id]);
  state.sidebarOpen = false;
  state.lastNavDir = 'forward';
  markCurrentIfLast();
  syncHash();
  renderAll();
}

function goStep(delta: number): void {
  const info = findLesson(state.lessonSlug);
  const next = state.stepIndex + delta;
  if (next >= 0 && next < info.lesson.steps.length) {
    state.lastNavDir = delta >= 0 ? 'forward' : 'back';
    state.stepIndex = next;
    markCurrentIfLast();
    syncHash();
    renderLessonContent();
  } else if (delta > 0) {
    const flatIdx = ALL_LESSONS.findIndex((l) => l.slug === info.lesson.slug);
    if (flatIdx !== -1 && flatIdx + 1 < ALL_LESSONS.length) {
      navigateToLesson(ALL_LESSONS[flatIdx + 1].slug, 0);
    }
  }
}

function jumpToStep(idx: number): void {
  const info = findLesson(state.lessonSlug);
  if (idx < 0 || idx >= info.lesson.steps.length || idx === state.stepIndex) return;
  state.lastNavDir = idx > state.stepIndex ? 'forward' : 'back';
  state.stepIndex = idx;
  markCurrentIfLast();
  syncHash();
  renderLessonContent();
}

/* ==========================================================================
   DOM Shell & Partial Updaters
   ========================================================================== */
const appRoot = document.getElementById('app')!;

function mountShell(): void {
  const t = UI_STRINGS[state.lang];
  appRoot.innerHTML = `
    <div class="app ${state.activePage === 'gojuon' ? 'is-gojuon-active' : ''}">
      <header class="topbar">
        <div class="topbar__left">
          <button class="topbar__menu" id="menuToggle" type="button" aria-label="${escapeHtml(t.sidebarTitle)}">${ICONS.menu}</button>
          <a class="brand" href="#/groups/1" id="brandLink">
            <span class="brand__tile">${ICONS.brand}</span>
            <span class="brand__word">Katsuyo <mark class="brand__mark">${escapeHtml(t.brandSub)}</mark></span>
          </a>
          <nav class="nav" aria-label="Primary">
            <button class="nav__item ${state.activePage === 'learn' ? 'is-active' : ''}" type="button" id="navLearnBtn">${ICONS.learn}<span data-i18n="navLearn">${escapeHtml(t.navLearn)}</span></button>
            <button class="nav__item ${state.activePage === 'gojuon' ? 'is-active' : ''}" type="button" id="navGojuonBtn">${ICONS.gojuon}<span data-i18n="navGojuon">${escapeHtml(t.navGojuon)}</span></button>
            <button class="nav__item" type="button" id="openPracticeBtn">${ICONS.practice}<span data-i18n="navPractice">${escapeHtml(t.navPractice)}</span></button>
            <button class="nav__item" type="button" id="openChartBtn">${ICONS.chart}<span data-i18n="navChart">${escapeHtml(t.navChart)}</span></button>
            <button class="nav__item" type="button" id="challengeBtn">${ICONS.challenge}<span data-i18n="navChallenge">${escapeHtml(t.navChallenge)}</span></button>
          </nav>
        </div>
        <div class="topbar__tools">
          <button class="search-btn" type="button" id="openFinderBtn">
            ${ICONS.search}
            <span class="search-btn__text" data-i18n="searchPlaceholder">${escapeHtml(t.searchPlaceholder)}</span>
            <kbd class="search-btn__kbd">Ctrl K</kbd>
          </button>
          <button class="tool-btn pwa-install-btn ${isPwaStandalone() ? 'is-hidden' : ''}" type="button" id="installPwaBtn" aria-label="${escapeHtml(t.pwaInstallBtn)}" title="${escapeHtml(t.pwaInstallBtn)}">
            ${ICONS.install}
            <span class="pwa-install-btn__text" data-i18n="pwaInstallBtn">${escapeHtml(t.pwaInstallBtn)}</span>
            <span class="pwa-install-btn__dot" aria-hidden="true"></span>
          </button>
          <div class="lang-wrap">
            <button class="tool-btn" type="button" id="langBtn">
              ${ICONS.globe}
              <span id="langCode">${state.lang.toUpperCase()}</span>
            </button>
            <div class="lang-popover" id="langPopover">
              <button class="lang-opt ${state.lang === 'zh' ? 'is-active' : ''}" type="button" data-lang="zh"><span>简体中文</span><span>ZH</span></button>
              <button class="lang-opt ${state.lang === 'ja' ? 'is-active' : ''}" type="button" data-lang="ja"><span>日本語 (UI)</span><span>JA</span></button>
            </div>
          </div>
          <button class="tool-btn tool-btn--icon" type="button" id="themeBtn" aria-label="切换主题">
            ${state.theme === 'dark' ? ICONS.sun : ICONS.moon}
          </button>
        </div>
      </header>

      <div class="workspace">
        <aside class="sidebar" id="sidebar">
          <div class="mobile-drawer-head">
            <span class="brand">
              <span class="brand__tile">${ICONS.brand}</span>
              <span class="brand__word">Katsuyo <mark class="brand__mark">${escapeHtml(t.brandSub)}</mark></span>
            </span>
            <button class="modal-close" type="button" id="drawerCloseBtn" aria-label="Close menu">${ICONS.close}</button>
          </div>
          <div class="mobile-nav" aria-label="Mobile navigation">
            <button class="nav__item ${state.activePage === 'learn' ? 'is-active' : ''}" type="button" data-mobile-nav="learn">${ICONS.learn}<span data-i18n="navLearn">${escapeHtml(t.navLearn)}</span></button>
            <button class="nav__item ${state.activePage === 'gojuon' ? 'is-active' : ''}" type="button" data-mobile-nav="gojuon">${ICONS.gojuon}<span data-i18n="navGojuon">${escapeHtml(t.navGojuon)}</span></button>
            <button class="nav__item" type="button" data-mobile-nav="practice">${ICONS.practice}<span data-i18n="navPractice">${escapeHtml(t.navPractice)}</span></button>
            <button class="nav__item" type="button" data-mobile-nav="chart">${ICONS.chart}<span data-i18n="navChart">${escapeHtml(t.navChart)}</span></button>
            <button class="nav__item" type="button" data-mobile-nav="challenge">${ICONS.challenge}<span data-i18n="navChallenge">${escapeHtml(t.navChallenge)}</span></button>
          </div>
          <div class="sidebar__head">
            <span class="sidebar__head-left" data-i18n="sidebarTitle">${escapeHtml(t.sidebarTitle)}</span>
            <span class="sidebar__count" id="sidebarCount">${escapeHtml(t.lessonsCount(ALL_LESSONS.length))}</span>
          </div>
          <div class="tree" id="chapterTree" role="tree"></div>
          <div class="progress-pill">
            <span data-i18n="progressLabel">${escapeHtml(t.progressLabel)}</span>
            <div class="meter"><div class="meter__fill" id="progressFill"></div></div>
            <span class="progress-pill__num" id="progressNum">0 / ${ALL_LESSONS.length}</span>
          </div>
        </aside>

        <main class="lesson">
          <div class="lesson__head">
            <h1 class="lesson__title" id="lessonTitle"></h1>
            <div class="trail" id="lessonTrail"></div>
          </div>

          <section class="panel system-view">
            <div class="stage-bar">
              <div class="stage-bar__left">
                <div class="stage-badge"><span class="stage-badge__dot"></span><span id="stageBadgeText"></span></div>
                <button class="stage-replay-btn" type="button" id="stageReplayBtn" title="${escapeHtml(t.replayBtn)}">${ICONS.replay}<span data-i18n="replayBtn">${escapeHtml(t.replayBtn)}</span></button>
              </div>
              <div class="verb-pills" id="verbPills"></div>
            </div>
            <div class="stage-svg-wrap">
              <svg class="stage-svg" id="stageSvg"></svg>
            </div>
          </section>

          <section class="card steps">
            <div class="steps__head">
              <span class="steps__title" data-i18n="stepsTitle">${escapeHtml(t.stepsTitle)}</span>
              <div class="steps__meta">
                <span class="kbd-hint"><kbd>←</kbd><kbd>→</kbd><span data-i18n="kbdHint">${escapeHtml(t.kbdHint)}</span></span>
                <span class="steps__counter" id="stepsCounter"></span>
              </div>
            </div>
            <div class="steps__track">
              <button class="steps__arrow" type="button" id="railPrev" aria-label="${escapeHtml(t.prevBtn)}">${ICONS.chevLeft}</button>
              <div class="steps__rail" id="stepsRail"></div>
              <button class="steps__arrow" type="button" id="railNext" aria-label="下一步">${ICONS.chevRight}</button>
            </div>
          </section>
        </main>

        <aside class="rail">
          <section class="card step-card">
            <div class="step-card__top">
              <span class="step-card__eyebrow" id="stepEyebrow"></span>
              <div class="step-card__top-actions">
                <button class="ai-step-btn" type="button" id="askAiStepBtn">${ICONS.spark}<span data-i18n="aiStepAskBtn">${escapeHtml(t.aiStepAskBtn)}</span></button>
                <span class="chip chip--tag" id="stepTag"></span>
              </div>
            </div>
            <div class="step-card__body-wrap" id="stepBodyWrap"></div>
            <div class="step-card__nav">
              <button class="btn" type="button" id="prevStepBtn">${ICONS.chevLeft}<span data-i18n="prevBtn">${escapeHtml(t.prevBtn)}</span></button>
              <button class="btn btn--primary" type="button" id="nextStepBtn">
                <span id="nextStepLabel"></span>
                ${ICONS.chevRight}
              </button>
            </div>
          </section>

          <section class="card code-panel">
            <div class="card__head">
              <h3 class="card__title">${ICONS.formula}<span data-i18n="formulaTitle">${escapeHtml(t.formulaTitle)}</span></h3>
            </div>
            <div class="code" id="formulaCode"></div>
          </section>

          <section class="card memory">
            <div class="card__head">
              <h3 class="card__title" data-i18n="breakdownTitle">${escapeHtml(t.breakdownTitle)}</h3>
              <button class="speak-btn" type="button" id="speakBtn">${ICONS.speaker}<span data-i18n="speakBtn">${escapeHtml(t.speakBtn)}</span></button>
            </div>
            <div class="mem-rows" id="breakdownRows"></div>
          </section>
        </aside>
      </div>

      <div class="gojuon-view is-hidden" id="gojuonView"></div>
      <div class="subpage-view is-hidden" id="practiceView"></div>
      <div class="subpage-view is-hidden" id="chartView"></div>
      <div class="subpage-view is-hidden" id="challengeView"></div>
    </div>

    <div class="drawer-scrim" id="drawerScrim"></div>
    <div class="toast" id="toast"></div>

    <!-- Search Finder Modal -->
    <div class="modal-backdrop" id="finderModal" role="dialog" aria-modal="true" aria-label="Search">
      <div class="modal-box">
        <div class="finder-input-wrap">
          ${ICONS.search}
          <input class="finder-input" id="finderInput" type="text" placeholder="${escapeHtml(t.finderPlaceholder)}" autocomplete="off" />
          <button class="modal-close" type="button" data-close-modal="finderModal" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="finder-list" id="finderList"></div>
        <div class="finder-footer" data-i18n="finderKbdHint">${escapeHtml(t.finderKbdHint)}</div>
      </div>
    </div>

    <!-- PWA Install Guide Modal / Mobile Bottom Sheet -->
    <div class="modal-backdrop modal-backdrop--sheet" id="pwaGuideModal" role="dialog" aria-modal="true" aria-labelledby="pwaGuideTitle">
      <div class="modal-box modal-box--sheet">
        <div class="modal-head">
          <h2 class="modal-title" id="pwaGuideTitle">${ICONS.install}<span data-i18n="pwaModalTitle">${escapeHtml(t.pwaModalTitle)}</span></h2>
          <button class="modal-close" type="button" data-close-modal="pwaGuideModal" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="modal-body" id="pwaGuideBody"></div>
      </div>
    </div>

    <button class="ai-fab" type="button" id="aiFabBtn" aria-label="${escapeHtml(t.aiTriggerLabel)}">
      ${ICONS.spark}
      <span data-i18n="aiTriggerLabel">${escapeHtml(t.aiTriggerLabel)}</span>
    </button>
    <div class="ai-drawer-host" id="aiDrawerHost"></div>
  `;
}

function renderSidebar(): void {
  const tree = document.getElementById('chapterTree')!;
  tree.innerHTML = CHAPTERS.map((ch) => {
    const isOpen = state.openChapters.has(ch.id);
    const doneCount = ch.lessons.filter((l) => state.completedSlugs.has(l.slug)).length;
    const lessonsHtml = ch.lessons
      .map((l) => {
        const isActive = l.slug === state.lessonSlug;
        const isDone = state.completedSlugs.has(l.slug);
        return `<button class="lesson-link ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}" type="button" data-lesson-slug="${l.slug}" title="${escapeHtml(l.title)}">
          <span class="lesson-link__icon">${isDone ? ICONS.checkCircle : ICONS.doc}</span>
          <span class="lesson-link__label">${escapeHtml(l.title)}</span>
        </button>`;
      })
      .join('');

    return `<div class="chapter-group ${isOpen ? 'is-open' : ''}" data-chapter-id="${ch.id}">
      <button class="chapter-btn" type="button" data-toggle-chapter="${ch.id}" title="${escapeHtml(ch.number)}. ${escapeHtml(ch.title)}">
        <span class="chapter-btn__chev">${ICONS.chevRight}</span>
        <span class="chapter-btn__title">${escapeHtml(ch.number)}. ${escapeHtml(ch.title)}</span>
        <span class="chapter-btn__ratio">${doneCount}/${ch.lessons.length}</span>
      </button>
      <div class="tree__fold"><div class="tree__fold-inner">${lessonsHtml}</div></div>
    </div>`;
  }).join('');

  syncSidebarState();
  aiDrawer?.syncContext();
}

/** Updates active/done/open classes and progress bar without tearing down #chapterTree DOM. */
function syncSidebarState(): void {
  const tree = document.getElementById('chapterTree')!;
  CHAPTERS.forEach((ch) => {
    const groupEl = tree.querySelector<HTMLElement>(`[data-chapter-id="${ch.id}"]`);
    if (!groupEl) return;
    groupEl.classList.toggle('is-open', state.openChapters.has(ch.id));
    const doneCount = ch.lessons.filter((l) => state.completedSlugs.has(l.slug)).length;
    const ratioEl = groupEl.querySelector('.chapter-btn__ratio');
    if (ratioEl) ratioEl.textContent = `${doneCount}/${ch.lessons.length}`;
  });

  tree.querySelectorAll<HTMLElement>('[data-lesson-slug]').forEach((btn) => {
    const slug = btn.dataset.lessonSlug!;
    const isActive = slug === state.lessonSlug;
    const isDone = state.completedSlugs.has(slug);
    btn.classList.toggle('is-active', isActive);
    btn.classList.toggle('is-done', isDone);
    const icon = btn.querySelector('.lesson-link__icon');
    if (icon) {
      const targetSvg = isDone ? ICONS.checkCircle : ICONS.doc;
      if (icon.innerHTML !== targetSvg) icon.innerHTML = targetSvg;
    }
  });

  const sidebar = document.getElementById('sidebar')!;
  const scrim = document.getElementById('drawerScrim')!;
  sidebar.classList.toggle('is-open', state.sidebarOpen);
  scrim.classList.toggle('is-open', state.sidebarOpen);

  const total = ALL_LESSONS.length;
  const completed = state.completedSlugs.size;
  const fill = document.getElementById('progressFill')!;
  const num = document.getElementById('progressNum')!;
  fill.style.width = `${Math.round((completed / total) * 100)}%`;
  num.textContent = `${completed} / ${total}`;
}

function renderLessonHeaderAndVerbs(): void {
  const t = UI_STRINGS[state.lang];
  const { chapter, lesson, indexInChapter } = findLesson(state.lessonSlug);

  document.getElementById('lessonTitle')!.textContent = lesson.title;
  document.getElementById('lessonTrail')!.innerHTML = `
    <div class="trail__meta">
      <div class="trail__chap"><span class="trail__num">${chapter.number}</span><span>${escapeHtml(chapter.title)}</span></div>
      <div class="trail__sub">${escapeHtml(t.lessonCounter(indexInChapter + 1, chapter.lessons.length))}</div>
    </div>
    ${renderStairsSvg(indexInChapter, chapter.lessons.length)}
  `;

  const pillsWrap = document.getElementById('verbPills')!;
  pillsWrap.innerHTML = lesson.verbIds
    .map((id) => {
      const v = getVerb(id);
      const active = v.id === state.verbId;
      const title = state.lang === 'ja' ? v.meaningJa : v.meaningZh;
      return `<button class="verb-pill ${active ? 'is-active' : ''}" type="button" data-verb-id="${v.id}" title="${escapeHtml(title)}">${escapeHtml(v.kanji)}</button>`;
    })
    .join('');
}

let lastFormulaSig = '';
let lastBreakdownContext = '';
let lastBreakdownValues = new Map<string, string>();

function renderLessonContent(): void {
  const t = UI_STRINGS[state.lang];
  const { lesson } = findLesson(state.lessonSlug);
  const step = lesson.steps[state.stepIndex];
  const verb = getVerb(state.verbId);
  const totalSteps = lesson.steps.length;
  const stageContextKey = `${lesson.slug}:${verb.id}`;

  // 1. Visual Stage SVG (persistent keyed tweening)
  const stageState = step.buildStage(verb);
  document.getElementById('stageBadgeText')!.textContent = stageState.badge;
  const stageSvg = document.getElementById('stageSvg') as unknown as SVGSVGElement;
  renderStageSvg(stageSvg, stageState, { animate: true, contextKey: stageContextKey });

  // 2. Bottom Step Rail (reuse buttons within same lesson/lang to avoid DOM churn)
  document.getElementById('stepsCounter')!.textContent = t.stepCounter(state.stepIndex + 1, totalSteps);
  const rail = document.getElementById('stepsRail')!;
  const railKey = `${lesson.slug}:${state.lang}`;
  if (rail.dataset.railKey !== railKey) {
    rail.dataset.railKey = railKey;
    rail.innerHTML = lesson.steps
      .map((s, idx) => {
        const isDone = idx < state.stepIndex;
        const isActive = idx === state.stepIndex;
        return `<button class="steps__item ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}" type="button" data-step-idx="${idx}">
          <span class="steps__dot">${idx + 1}</span>
          <span class="steps__label">${escapeHtml(s.title)}</span>
        </button>`;
      })
      .join('');
  } else {
    const items = rail.children;
    for (let idx = 0; idx < items.length; idx++) {
      items[idx].classList.toggle('is-done', idx < state.stepIndex);
      items[idx].classList.toggle('is-active', idx === state.stepIndex);
    }
  }
  const activeRailItem = rail.querySelector('.steps__item.is-active') as HTMLElement | null;
  activeRailItem?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

  (document.getElementById('railPrev') as HTMLButtonElement).disabled = state.stepIndex === 0;
  (document.getElementById('railNext') as HTMLButtonElement).disabled = state.stepIndex === totalSteps - 1;

  // 3. Story Card
  document.getElementById('stepEyebrow')!.textContent = t.stepEyebrow(state.stepIndex + 1, totalSteps);
  document.getElementById('stepTag')!.textContent = step.tag;

  const noteHtml = step.note
    ? `<div class="note">
        <div class="note__icon">${ICONS.bulb}</div>
        <div>
          <div class="note__label">${escapeHtml(step.note.label)}</div>
          <div class="note__text">${escapeHtml(step.note.text)}</div>
        </div>
      </div>`
    : '';

  document.getElementById('stepBodyWrap')!.innerHTML = `
    <div class="step-card__content ${state.lastNavDir === 'back' ? 'is-back' : ''}">
      <h2 class="step-card__title">${escapeHtml(step.title)}</h2>
      <div class="step-card__text">${step.paragraphs.map((p) => `<p>${p}</p>`).join('')}</div>
      ${noteHtml}
    </div>
  `;

  const prevBtn = document.getElementById('prevStepBtn') as HTMLButtonElement;
  const nextBtn = document.getElementById('nextStepBtn') as HTMLButtonElement;
  const nextLabel = document.getElementById('nextStepLabel')!;
  prevBtn.disabled = state.stepIndex === 0;

  if (state.stepIndex < totalSteps - 1) {
    nextBtn.disabled = false;
    nextLabel.textContent = `${t.nextPrefix}${lesson.steps[state.stepIndex + 1].title}`;
  } else {
    const flatIdx = ALL_LESSONS.findIndex((l) => l.slug === lesson.slug);
    if (flatIdx !== -1 && flatIdx + 1 < ALL_LESSONS.length) {
      nextBtn.disabled = false;
      nextLabel.textContent = `${t.nextLessonPrefix}${ALL_LESSONS[flatIdx + 1].title}`;
    } else {
      nextBtn.disabled = true;
      nextLabel.textContent = t.courseComplete;
    }
  }

  // 4. Formula Code Card (preserve DOM when lines unchanged so active highlight glides smoothly)
  const formulaLines = step.buildFormula(verb);
  const formulaSig = formulaLines.map((l) => l.tokens.map((tok) => tok.text).join('')).join('\n');
  const formulaCodeEl = document.getElementById('formulaCode')!;
  const existingLines = formulaCodeEl.querySelectorAll<HTMLElement>('.code__line');
  if (formulaSig === lastFormulaSig && existingLines.length === formulaLines.length) {
    existingLines.forEach((lineEl, idx) => {
      lineEl.classList.toggle('is-active', step.activeLines.includes(idx + 1));
    });
  } else {
    lastFormulaSig = formulaSig;
    formulaCodeEl.innerHTML = renderFormulaHtml(formulaLines, step.activeLines);
  }

  // 5. Breakdown Card (animate only newly added or changed values)
  const rows = step.buildBreakdown(verb);
  const sameContext = lastBreakdownContext === stageContextKey;
  document.getElementById('breakdownRows')!.innerHTML = rows
    .map((r) => {
      const prevVal = sameContext ? lastBreakdownValues.get(r.key) : undefined;
      const isChanged = sameContext && prevVal !== r.value;
      return `<div class="mem-row ${r.highlight ? 'is-here' : ''} ${isChanged ? 'is-changed' : ''}">
        <div class="mem-row__left">
          <span class="mem-row__key">${escapeHtml(r.key)}</span>
          ${r.sub ? `<span class="mem-row__sub">${escapeHtml(r.sub)}</span>` : ''}
        </div>
        <span class="mem-row__val">${escapeHtml(r.value)}</span>
      </div>`;
    })
    .join('');
  lastBreakdownContext = stageContextKey;
  lastBreakdownValues = new Map(rows.map((r) => [r.key, r.value]));

  syncSidebarState();
  aiDrawer?.syncContext();
}

function renderGojuonView(): void {
  const container = document.getElementById('gojuonView')!;
  container.innerHTML = renderGojuonPageHtml(state.gojuon, ICONS.speaker, state.lang);
}

function renderPracticeView(): void {
  const container = document.getElementById('practiceView')!;
  container.innerHTML = renderPracticePageHtml(state.practice, ICONS.speaker, state.lang);
  if (state.practice.mode === 'input' && state.practice.answered === null) {
    window.setTimeout(() => document.getElementById('practiceAnswerInput')?.focus(), 20);
  }
}

function renderChartView(): void {
  const container = document.getElementById('chartView')!;
  container.innerHTML = renderChartPageHtml(state.chart, state.lang);
}

function renderChallengeView(): void {
  const container = document.getElementById('challengeView')!;
  container.innerHTML = renderChallengePageHtml(state.challenge, ICONS.speaker, state.lang);
}

function syncNavActiveState(): void {
  const p = state.activePage;
  document.getElementById('navLearnBtn')!.classList.toggle('is-active', p === 'learn');
  document.getElementById('navGojuonBtn')!.classList.toggle('is-active', p === 'gojuon');
  document.getElementById('openPracticeBtn')!.classList.toggle('is-active', p === 'practice');
  document.getElementById('openChartBtn')!.classList.toggle('is-active', p === 'chart');
  document.getElementById('challengeBtn')!.classList.toggle('is-active', p === 'challenge');
  document.querySelector('[data-mobile-nav="learn"]')?.classList.toggle('is-active', p === 'learn');
  document.querySelector('[data-mobile-nav="gojuon"]')?.classList.toggle('is-active', p === 'gojuon');
  document.querySelector('[data-mobile-nav="practice"]')?.classList.toggle('is-active', p === 'practice');
  document.querySelector('[data-mobile-nav="chart"]')?.classList.toggle('is-active', p === 'chart');
  document.querySelector('[data-mobile-nav="challenge"]')?.classList.toggle('is-active', p === 'challenge');
}

function renderAll(): void {
  const p = state.activePage;
  appRoot.querySelector('.app')?.classList.toggle('is-gojuon-active', p === 'gojuon');
  appRoot.querySelector('.app')?.classList.toggle('is-chart-active', p === 'chart');
  appRoot
    .querySelector('.app')
    ?.classList.toggle('is-subpage-active', p === 'practice' || p === 'chart' || p === 'challenge');
  document.querySelector('.workspace')!.classList.toggle('is-hidden', p !== 'learn');
  document.getElementById('gojuonView')!.classList.toggle('is-hidden', p !== 'gojuon');
  document.getElementById('practiceView')!.classList.toggle('is-hidden', p !== 'practice');
  document.getElementById('chartView')!.classList.toggle('is-hidden', p !== 'chart');
  document.getElementById('challengeView')!.classList.toggle('is-hidden', p !== 'challenge');
  syncNavActiveState();

  if (p === 'gojuon') {
    renderGojuonView();
    syncSidebarState();
  } else if (p === 'practice') {
    renderPracticeView();
    syncSidebarState();
  } else if (p === 'chart') {
    renderChartView();
    syncSidebarState();
  } else if (p === 'challenge') {
    if (state.challenge.status === 'running' && state.challenge.timerId === undefined) {
      startChallenge();
    } else {
      renderChallengeView();
    }
    syncSidebarState();
  } else {
    syncSidebarState();
    renderLessonHeaderAndVerbs();
    renderLessonContent();
  }
  aiDrawer?.syncContext();
}

function applyUiLanguage(): void {
  const t = UI_STRINGS[state.lang];
  document.documentElement.lang = state.lang === 'ja' ? 'ja' : 'zh-CN';
  document.getElementById('langCode')!.textContent = state.lang.toUpperCase();
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as keyof typeof t;
    const val = t[key];
    if (typeof val === 'string') {
      node.textContent = val;
    }
  });
  document.getElementById('sidebarCount')!.textContent = t.lessonsCount(ALL_LESSONS.length);
  (document.getElementById('finderInput') as HTMLInputElement).placeholder = t.finderPlaceholder;
  document.querySelectorAll<HTMLElement>('.lang-opt').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.lang === state.lang);
  });

  state.practice.question = createPracticeQuestion(state.lang);
  state.practice.answered = null;
  state.practice.isCorrect = false;
  state.challenge.question = createPracticeQuestion(state.lang);

  renderSidebar();
  if (state.activePage === 'gojuon') {
    renderGojuonView();
  } else if (state.activePage === 'practice') {
    renderPracticeView();
  } else if (state.activePage === 'chart') {
    renderChartView();
  } else if (state.activePage === 'challenge') {
    renderChallengeView();
  }
  renderLessonHeaderAndVerbs();
  renderLessonContent();

  if (document.getElementById('finderModal')?.classList.contains('is-open')) {
    const finderInput = document.getElementById('finderInput') as HTMLInputElement;
    document.getElementById('finderList')!.innerHTML = renderFinderResults(finderInput.value, state.lang);
  }
  if (document.getElementById('pwaGuideModal')?.classList.contains('is-open')) {
    document.getElementById('pwaGuideBody')!.innerHTML = renderPwaGuideHtml(state.lang);
  }
  const installBtn = document.getElementById('installPwaBtn');
  if (installBtn) {
    installBtn.setAttribute('aria-label', t.pwaInstallBtn);
    installBtn.setAttribute('title', t.pwaInstallBtn);
  }
  aiDrawer?.syncContext();
}

/* ==========================================================================
   Practice State Updater & Challenge Modal Renderer
   ========================================================================== */
function recordPracticeAnswer(choice: string, isCorrect: boolean): void {
  const q = state.practice.question;
  state.practice.answered = choice;
  state.practice.isCorrect = isCorrect;
  state.practice.total += 1;
  if (isCorrect) {
    state.practice.correct += 1;
    state.practice.streak += 1;
    if (state.practice.streak > state.practice.bestStreak) {
      state.practice.bestStreak = state.practice.streak;
    }
  } else {
    state.practice.streak = 0;
  }
  state.practice.history.unshift({
    verbKanji: q.verb.kanji,
    targetLabel: q.targetLabel,
    answerText: q.answerText,
    answerReading: q.answerReading,
    lessonSlug: q.lessonSlug,
    isCorrect,
  });
  if (state.practice.history.length > 6) {
    state.practice.history.length = 6;
  }
  renderPracticeView();
}

function stopChallengeTimer(): void {
  if (state.challenge.timerId !== undefined) {
    window.clearInterval(state.challenge.timerId);
    state.challenge.timerId = undefined;
  }
}

function updateChallengeCountdownDom(): void {
  const t = UI_STRINGS[state.lang];
  const timerEl = document.getElementById('challengeTimerText');
  const fillEl = document.getElementById('challengeTimerFill');
  const isUrgent = state.challenge.timeLeft <= 10;
  if (timerEl) {
    timerEl.textContent = t.challengeTimeLeft(state.challenge.timeLeft);
    timerEl.classList.toggle('is-urgent', isUrgent);
  }
  if (fillEl) {
    const pct = Math.max(0, Math.min(100, Math.round((state.challenge.timeLeft / CHALLENGE_DURATION_SEC) * 100)));
    fillEl.style.width = `${pct}%`;
    fillEl.classList.toggle('is-urgent', isUrgent);
  }
}

function startChallenge(): void {
  stopChallengeTimer();
  state.challenge.status = 'running';
  state.challenge.timeLeft = CHALLENGE_DURATION_SEC;
  state.challenge.score = 0;
  state.challenge.total = 0;
  state.challenge.streak = 0;
  state.challenge.maxStreak = 0;
  state.challenge.lastResult = null;
  state.challenge.question = createPracticeQuestion(state.lang);
  if (state.activePage === 'challenge') {
    renderChallengeView();
  }

  state.challenge.timerId = window.setInterval(() => {
    state.challenge.timeLeft -= 1;
    if (state.challenge.timeLeft <= 0) {
      state.challenge.timeLeft = 0;
      state.challenge.status = 'finished';
      stopChallengeTimer();
      if (state.challenge.score > state.challenge.best) {
        state.challenge.best = state.challenge.score;
        saveBestScore(state.challenge.best);
      }
      if (state.activePage === 'challenge') {
        renderChallengeView();
      }
      return;
    }
    if (state.activePage === 'challenge') {
      updateChallengeCountdownDom();
    }
  }, 1000);
}

/* ==========================================================================
   Modal & Event Wiring
   ========================================================================== */
let lastFocusedBeforeModal: HTMLElement | null = null;

function openModal(id: string): void {
  lastFocusedBeforeModal = document.activeElement as HTMLElement | null;
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('is-open');
  const firstFocus = modal.querySelector<HTMLElement>('input, button:not([data-close-modal])') ?? modal.querySelector<HTMLElement>('button');
  window.setTimeout(() => firstFocus?.focus(), 20);
}

function closeModal(id: string): void {
  document.getElementById(id)?.classList.remove('is-open');
  if (!document.querySelector('.modal-backdrop.is-open')) {
    lastFocusedBeforeModal?.focus?.();
    lastFocusedBeforeModal = null;
  }
}

function closeAllModals(): void {
  document.querySelectorAll('.modal-backdrop.is-open').forEach((m) => m.classList.remove('is-open'));
  lastFocusedBeforeModal?.focus?.();
  lastFocusedBeforeModal = null;
}

function moveFinderSelection(delta: number): void {
  const list = document.getElementById('finderList');
  if (!list) return;
  const items = Array.from(list.querySelectorAll<HTMLElement>('.finder-item'));
  if (items.length === 0) return;
  const currentIdx = items.findIndex((el) => el.classList.contains('is-selected'));
  const nextIdx =
    currentIdx === -1
      ? 0
      : (currentIdx + delta + items.length) % items.length;
  items.forEach((el, idx) => el.classList.toggle('is-selected', idx === nextIdx));
  items[nextIdx].scrollIntoView({ block: 'nearest' });
}

function bindEvents(): void {
  // Sidebar chapter toggles, lesson links, and mobile nav
  document.getElementById('sidebar')!.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const mobileNavBtn = target.closest<HTMLElement>('[data-mobile-nav]');
    if (mobileNavBtn) {
      const action = mobileNavBtn.dataset.mobileNav as PageId | undefined;
      if (action) {
        switchPage(action);
      }
      return;
    }

    const chBtn = target.closest<HTMLElement>('[data-toggle-chapter]');
    if (chBtn) {
      const chId = chBtn.dataset.toggleChapter!;
      if (state.openChapters.has(chId)) {
        state.openChapters.delete(chId);
      } else {
        state.openChapters = new Set([chId]);
      }
      syncSidebarState();
      return;
    }

    const lessonBtn = target.closest<HTMLElement>('[data-lesson-slug]');
    if (lessonBtn) {
      navigateToLesson(lessonBtn.dataset.lessonSlug!, 0);
    }
  });

  // Mobile drawer
  document.getElementById('menuToggle')!.addEventListener('click', () => {
    state.sidebarOpen = !state.sidebarOpen;
    syncSidebarState();
  });
  document.getElementById('drawerScrim')!.addEventListener('click', () => {
    state.sidebarOpen = false;
    syncSidebarState();
  });
  document.getElementById('drawerCloseBtn')!.addEventListener('click', () => {
    state.sidebarOpen = false;
    syncSidebarState();
  });

  // Example verb switcher & replay animation on stage
  document.getElementById('verbPills')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-verb-id]');
    if (!btn) return;
    state.verbId = btn.dataset.verbId!;
    renderLessonHeaderAndVerbs();
    renderLessonContent();
  });
  document.getElementById('stageReplayBtn')!.addEventListener('click', () => {
    const { lesson } = findLesson(state.lessonSlug);
    const step = lesson.steps[state.stepIndex];
    const verb = getVerb(state.verbId);
    const stageSvg = document.getElementById('stageSvg') as unknown as SVGSVGElement;
    renderStageSvg(stageSvg, step.buildStage(verb), {
      animate: true,
      replay: true,
      contextKey: `${lesson.slug}:${verb.id}`,
    });
  });

  // Step rail & story nav buttons
  document.getElementById('stepsRail')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-step-idx]');
    if (!btn) return;
    jumpToStep(Number.parseInt(btn.dataset.stepIdx!, 10));
  });
  document.getElementById('railPrev')!.addEventListener('click', () => goStep(-1));
  document.getElementById('railNext')!.addEventListener('click', () => goStep(1));
  document.getElementById('prevStepBtn')!.addEventListener('click', () => goStep(-1));
  document.getElementById('nextStepBtn')!.addEventListener('click', () => goStep(1));

  // Speak Japanese verb audio
  document.getElementById('speakBtn')!.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLElement;
    const { lesson } = findLesson(state.lessonSlug);
    const step = lesson.steps[state.stepIndex];
    const verb = getVerb(state.verbId);
    const key = step.speakKey ?? 'dict';
    speakJapanese(verb.forms[key].reading, btn);
  });

  // Topbar Theme Toggle
  document.getElementById('themeBtn')!.addEventListener('click', (e) => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem(STORAGE_THEME, state.theme);
    syncMetaThemeColor();
    (e.currentTarget as HTMLElement).innerHTML = state.theme === 'dark' ? ICONS.sun : ICONS.moon;
  });

  // PWA Install Button & Guide Sheet
  const syncInstallBtn = () => {
    const btn = document.getElementById('installPwaBtn');
    if (!btn) return;
    btn.classList.toggle('is-hidden', isPwaStandalone());
    btn.classList.toggle('is-ready', canNativeInstall());
  };
  initPwaInstall({
    onStateChange: syncInstallBtn,
    onInstalled: () => showToast(UI_STRINGS[state.lang].pwaInstalledToast),
  });
  syncInstallBtn();
  document.getElementById('installPwaBtn')?.addEventListener('click', () => {
    document.getElementById('pwaGuideBody')!.innerHTML = renderPwaGuideHtml(state.lang);
    openModal('pwaGuideModal');
  });

  // Language popover
  const langPopover = document.getElementById('langPopover')!;
  document.getElementById('langBtn')!.addEventListener('click', (e) => {
    e.stopPropagation();
    langPopover.classList.toggle('is-open');
  });
  langPopover.addEventListener('click', (e) => {
    const opt = (e.target as HTMLElement).closest<HTMLElement>('[data-lang]');
    if (!opt) return;
    state.lang = opt.dataset.lang as Lang;
    localStorage.setItem(STORAGE_LANG, state.lang);
    langPopover.classList.remove('is-open');
    applyUiLanguage();
  });
  document.addEventListener('click', () => langPopover.classList.remove('is-open'));

  // Topbar primary view switchers
  document.getElementById('brandLink')!.addEventListener('click', (e) => {
    e.preventDefault();
    navigateToLesson(ALL_LESSONS[0].slug, 0);
  });
  document.getElementById('navLearnBtn')!.addEventListener('click', () => {
    switchPage('learn');
  });
  document.getElementById('navGojuonBtn')!.addEventListener('click', () => {
    switchPage('gojuon');
  });

  // Gojuon axis page interactions
  document.getElementById('gojuonView')!.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;

    const filterBtn = target.closest<HTMLElement>('[data-gx-filter]');
    if (filterBtn) {
      state.gojuon.filter = filterBtn.dataset.gxFilter as GojuonFilter;
      renderGojuonView();
      return;
    }

    const scriptBtn = target.closest<HTMLElement>('[data-gx-script]');
    if (scriptBtn) {
      state.gojuon.script = scriptBtn.dataset.gxScript as KanaScriptMode;
      renderGojuonView();
      return;
    }

    const cellBtn = target.closest<HTMLElement>('[data-gx-row]');
    if (cellBtn) {
      const rowId = cellBtn.dataset.gxRow!;
      const colIdx = Number.parseInt(cellBtn.dataset.gxCol!, 10);
      state.gojuon.selectedRowId = rowId;
      state.gojuon.selectedCol = colIdx;
      const row = GOJUON_ROWS_DATA.find((r) => r.id === rowId);
      const cell = row?.cells[colIdx];
      renderGojuonView();
      if (cell) speakJapanese(cell.hira);
      return;
    }

    const speakKanaBtn = target.closest<HTMLElement>('[data-gx-speak-kana]');
    if (speakKanaBtn) {
      speakJapanese(speakKanaBtn.dataset.gxSpeakKana!, speakKanaBtn);
      return;
    }

    if (target.closest('#gxSpeakBtn')) {
      const row = GOJUON_ROWS_DATA.find((r) => r.id === state.gojuon.selectedRowId);
      const cell = row?.cells[state.gojuon.selectedCol] ?? row?.cells.find((x) => x !== null);
      if (cell) speakJapanese(cell.hira, target.closest('#gxSpeakBtn') as HTMLElement);
    }
  });

  // Topbar primary pages
  document.getElementById('challengeBtn')!.addEventListener('click', () => switchPage('challenge'));
  document.getElementById('openChartBtn')!.addEventListener('click', () => switchPage('chart'));
  document.getElementById('openPracticeBtn')!.addEventListener('click', () => switchPage('practice'));

  // Chart single-page filter & search
  const chartView = document.getElementById('chartView')!;
  chartView.addEventListener('click', (e) => {
    const filterBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-chart-filter]');
    if (!filterBtn) return;
    state.chart.filter = filterBtn.dataset.chartFilter as ChartGroupFilter;
    renderChartView();
  });
  chartView.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.id !== 'chartSearchInput') return;
    state.chart.query = input.value;
    const tbody = document.getElementById('chartTableBody');
    if (tbody) tbody.innerHTML = renderChartRowsHtml(state.chart, state.lang);
  });

  // Practice single-page typed input form submission
  document.getElementById('practiceView')!.addEventListener('submit', (e) => {
    if ((e.target as HTMLElement).id !== 'practiceInputForm') return;
    e.preventDefault();
    if (state.practice.answered !== null) return;
    const inputEl = document.getElementById('practiceAnswerInput') as HTMLInputElement | null;
    if (!inputEl) return;
    const raw = inputEl.value.trim();
    if (!raw) return;
    recordPracticeAnswer(raw, isPracticeInputCorrect(raw, state.practice.question));
  });

  const finderInput = document.getElementById('finderInput') as HTMLInputElement;
  const finderList = document.getElementById('finderList')!;
  const openFinder = () => {
    finderInput.value = '';
    finderList.innerHTML = renderFinderResults('', state.lang);
    openModal('finderModal');
  };
  document.getElementById('openFinderBtn')!.addEventListener('click', openFinder);
  finderInput.addEventListener('input', () => {
    finderList.innerHTML = renderFinderResults(finderInput.value, state.lang);
  });
  finderInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveFinderSelection(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveFinderSelection(-1);
    } else if (e.key === 'Enter') {
      const selected =
        finderList.querySelector<HTMLElement>('.finder-item.is-selected') ??
        finderList.querySelector<HTMLElement>('.finder-item');
      const slug = selected?.dataset.jumpSlug;
      if (slug) {
        e.preventDefault();
        closeAllModals();
        navigateToLesson(slug, 0);
      }
    }
  });

  // Global modal interactions, jump links, speak triggers, practice/challenge actions
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const closeBtn = target.closest<HTMLElement>('[data-close-modal]');
    if (closeBtn) {
      closeModal(closeBtn.dataset.closeModal!);
      return;
    }
    if (target.closest('#pwaNativeInstallBtn')) {
      void triggerNativeInstall().then((outcome) => {
        if (outcome === 'accepted') {
          closeModal('pwaGuideModal');
          document.getElementById('installPwaBtn')?.classList.add('is-hidden');
        } else {
          document.getElementById('pwaGuideBody')!.innerHTML = renderPwaGuideHtml(state.lang);
        }
      });
      return;
    }
    if (target.classList.contains('modal-backdrop')) {
      closeAllModals();
      return;
    }
    const speakTextBtn = target.closest<HTMLElement>('[data-speak-text]');
    if (speakTextBtn) {
      speakJapanese(speakTextBtn.dataset.speakText!, speakTextBtn);
      return;
    }
    const jumpBtn = target.closest<HTMLElement>('[data-jump-slug]');
    if (jumpBtn) {
      closeAllModals();
      navigateToLesson(jumpBtn.dataset.jumpSlug!, 0);
      return;
    }
    const practiceModeBtn = target.closest<HTMLElement>('[data-practice-mode]');
    if (practiceModeBtn) {
      const nextMode = practiceModeBtn.dataset.practiceMode as PracticeMode;
      if (nextMode !== state.practice.mode) {
        state.practice.mode = nextMode;
        state.practice.question = createPracticeQuestion(state.lang);
        state.practice.answered = null;
        state.practice.isCorrect = false;
        renderPracticeView();
      }
      return;
    }
    const practiceOpt = target.closest<HTMLElement>('[data-practice-opt]');
    if (practiceOpt && state.practice.answered === null) {
      const choice = practiceOpt.dataset.practiceOpt!;
      recordPracticeAnswer(choice, choice === state.practice.question.answerText);
      return;
    }
    if (target.closest('#askAiPracticeBtn')) {
      const q = state.practice.question;
      const prompt =
        state.lang === 'ja'
          ? `「${q.verb.kanji}（${q.verb.reading}）」の「${q.targetLabel}」が「${q.answerText}」になる理由をわかりやすく教えてください。`
          : `请帮我讲解一下「${q.verb.kanji}（${q.verb.reading}）」变成「${q.targetLabel}」为什么是「${q.answerText}」。`;
      aiDrawer.open({
        prompt,
        extraContext: {
          questionPrompt: `${q.verb.kanji} → ${q.targetLabel}`,
          userAnswer: state.practice.answered ?? undefined,
          correctAnswer: q.answerText,
        },
      });
      return;
    }
    if (target.closest('#nextQuestionBtn')) {
      state.practice.question = createPracticeQuestion(state.lang);
      state.practice.answered = null;
      state.practice.isCorrect = false;
      renderPracticeView();
      return;
    }
    if (target.closest('#startChallengeBtn')) {
      startChallenge();
      return;
    }
    const challengeOpt = target.closest<HTMLElement>('[data-challenge-opt]');
    if (challengeOpt && state.challenge.status === 'running') {
      const choice = challengeOpt.dataset.challengeOpt!;
      const prevQ = state.challenge.question;
      const ok = choice === prevQ.answerText;
      state.challenge.total += 1;
      if (ok) {
        state.challenge.score += 1;
        state.challenge.streak += 1;
        if (state.challenge.streak > state.challenge.maxStreak) {
          state.challenge.maxStreak = state.challenge.streak;
        }
        if (state.challenge.score > state.challenge.best) {
          state.challenge.best = state.challenge.score;
          saveBestScore(state.challenge.best);
        }
      } else {
        state.challenge.streak = 0;
      }
      state.challenge.lastResult = {
        verbKanji: prevQ.verb.kanji,
        answerText: prevQ.answerText,
        isCorrect: ok,
      };
      state.challenge.question = createPracticeQuestion(state.lang);
      renderChallengeView();
    }
  });

  // Keyboard shortcuts (ArrowLeft / ArrowRight / Ctrl+K / Escape)
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openFinder();
      return;
    }
    if (e.key === 'Escape') {
      if (aiDrawer.isOpen()) {
        aiDrawer.close();
        return;
      }
      if (state.sidebarOpen) {
        state.sidebarOpen = false;
        syncSidebarState();
      }
      closeAllModals();
      return;
    }
    if (aiDrawer.isOpen() || document.querySelector('.modal-backdrop.is-open')) return;
    if (state.activePage === 'learn') {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goStep(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goStep(1);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    const route = parseHash();
    if (route.page !== 'learn') {
      if (state.activePage !== route.page) switchPage(route.page);
    } else if (state.activePage !== 'learn' || route.slug !== state.lessonSlug || route.stepIndex !== state.stepIndex) {
      navigateToLesson(route.slug, route.stepIndex);
    }
  });
}

/* ==========================================================================
   AI Tutor Drawer & Bootstrap
   ========================================================================== */
function buildDynamicExtraContext(): AiExtraContext | undefined {
  if (state.activePage === 'gojuon') {
    const row = GOJUON_ROWS_DATA.find((r) => r.id === state.gojuon.selectedRowId);
    const cell = row?.cells[state.gojuon.selectedCol];
    if (row && cell) {
      return {
        kanaCoord: `${row.label} × 第${state.gojuon.selectedCol + 1}段 (${cell.hira}/${cell.kata})`,
      };
    }
  }
  if (state.activePage === 'practice') {
    const q = state.practice.question;
    return {
      questionPrompt: `${q.verb.kanji} → ${q.targetLabel}`,
      userAnswer: state.practice.answered ?? undefined,
      correctAnswer: state.practice.answered !== null ? q.answerText : undefined,
    };
  }
  return undefined;
}

const aiDrawer = createAiDrawerController(
  () => ({
    page: state.activePage,
    lessonSlug: state.lessonSlug,
    stepIndex: state.stepIndex,
    verbId: state.verbId,
    lang: state.lang,
    extraContext: buildDynamicExtraContext(),
  }),
  {
    spark: ICONS.spark,
    close: ICONS.close,
    send: ICONS.send,
    trash: ICONS.trash,
  }
);

mountShell();
aiDrawer.mount(document.getElementById('aiDrawerHost')!);
document.getElementById('askAiStepBtn')?.addEventListener('click', () => aiDrawer.open());
document.getElementById('aiFabBtn')?.addEventListener('click', () => aiDrawer.open());
renderSidebar();
bindEvents();
syncHash();
markCurrentIfLast();
renderAll();
