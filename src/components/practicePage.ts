import type { Lang } from '../types';
import type { PracticeQuestion } from './modals';
import { UI_STRINGS } from '../i18n';
import { escapeHtml } from '../utils/html';

export type PracticeMode = 'choice' | 'input';

export interface PracticeHistoryItem {
  verbKanji: string;
  targetLabel: string;
  answerText: string;
  answerReading: string;
  lessonSlug: string;
  isCorrect: boolean;
}

export interface PracticeViewState {
  mode: PracticeMode;
  question: PracticeQuestion;
  answered: string | null;
  isCorrect: boolean;
  total: number;
  correct: number;
  streak: number;
  bestStreak: number;
  history: PracticeHistoryItem[];
}

export function renderPracticePageHtml(pState: PracticeViewState, speakIcon: string, lang: Lang): string {
  const t = UI_STRINGS[lang];
  const { mode, question, answered, isCorrect, total, correct, streak, bestStreak, history } = pState;
  const meaning = lang === 'ja' ? question.verb.meaningJa : question.verb.meaningZh;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

  const answerAreaHtml =
    mode === 'choice'
      ? `<div class="practice-options">
          ${question.options
            .map((opt) => {
              let cls = 'practice-opt';
              if (answered !== null) {
                if (opt === question.answerText) cls += ' is-correct';
                else if (opt === answered) cls += ' is-wrong';
              }
              return `<button class="${cls}" type="button" data-practice-opt="${escapeHtml(opt)}" ${answered !== null ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
            })
            .join('')}
        </div>`
      : `<form class="practice-input-form" id="practiceInputForm">
          <input
            class="practice-input ${answered !== null ? (isCorrect ? 'is-correct' : 'is-wrong') : ''}"
            id="practiceAnswerInput"
            type="text"
            value="${answered !== null ? escapeHtml(answered) : ''}"
            placeholder="${escapeHtml(t.practicePlaceholder)}"
            autocomplete="off"
            ${answered !== null ? 'disabled' : ''}
          />
          <button class="btn btn--primary" type="submit" style="flex:0 0 auto;height:38px;" ${answered !== null ? 'disabled' : ''}>${escapeHtml(t.practiceCheck)}</button>
        </form>`;

  const feedbackHtml =
    answered !== null
      ? `<div class="practice-feedback">
          <div>
            <strong>${isCorrect ? escapeHtml(t.practiceCorrect) : escapeHtml(t.practiceWrong(question.answerText))}</strong>
            <span style="color:var(--ink-3);margin-left:6px;">${escapeHtml(t.practiceReading(question.answerReading, question.verb.rowLabel))}</span>
          </div>
          <div class="practice-feedback__actions">
            <button class="speak-btn" type="button" data-speak-text="${escapeHtml(question.answerReading)}">${speakIcon}<span>${escapeHtml(t.practiceSpeakAnswer)}</span></button>
            <button class="cheat-jump" type="button" id="askAiPracticeBtn">${escapeHtml(t.aiPracticeExplainBtn)}</button>
            <button class="cheat-jump" type="button" data-jump-slug="${question.lessonSlug}">${escapeHtml(t.practiceReviewBtn)}</button>
            <button class="btn btn--primary" style="flex:0 0 auto;height:34px;" type="button" id="nextQuestionBtn">${escapeHtml(t.practiceNext)}</button>
          </div>
        </div>`
      : '';

  const historyHtml =
    history.length > 0
      ? history
          .map(
            (item) => `
            <div class="practice-history-item">
              <div class="practice-history-item__main">
                <span class="practice-history-badge ${item.isCorrect ? 'is-ok' : 'is-err'}">${item.isCorrect ? '✓' : '✕'}</span>
                <span class="jp" style="font-weight:700;">${escapeHtml(item.verbKanji)}</span>
                <span style="color:var(--ink-3);font-size:12px;">→ ${escapeHtml(item.targetLabel)}</span>
              </div>
              <div class="practice-history-item__right">
                <button class="cheat-cell-btn jp" type="button" data-speak-text="${escapeHtml(item.answerReading)}" title="${escapeHtml(item.answerReading)}">${escapeHtml(item.answerText)}</button>
                <button class="cheat-jump" type="button" data-jump-slug="${item.lessonSlug}">↗</button>
              </div>
            </div>
          `
          )
          .join('')
      : `<div class="practice-history-empty">${escapeHtml(t.practiceHistoryEmpty)}</div>`;

  return `
    <div class="subpage practice-page">
      <div class="subpage-toolbar">
        <div class="subpage-toolbar__left">
          <h1 class="subpage-title">${escapeHtml(t.practiceTitle)}</h1>
          <span class="subpage-sub">${escapeHtml(t.practiceSub)}</span>
        </div>
        <div class="subpage-toolbar__controls">
          <div class="seg-group" role="group">
            <button class="seg-btn ${mode === 'choice' ? 'is-active' : ''}" type="button" data-practice-mode="choice">${escapeHtml(t.practiceModeChoice)}</button>
            <button class="seg-btn ${mode === 'input' ? 'is-active' : ''}" type="button" data-practice-mode="input">${escapeHtml(t.practiceModeInput)}</button>
          </div>
        </div>
      </div>

      <div class="practice-layout">
        <section class="card practice-main-card">
          <div class="practice-topbar">
            <span>${mode === 'choice' ? escapeHtml(t.practicePromptChoice) : escapeHtml(t.practicePromptInput)}</span>
            <strong>${escapeHtml(t.practiceScore(correct, total))}</strong>
          </div>
          <div class="practice-prompt practice-prompt--page">
            <div class="practice-meta">${escapeHtml(question.verb.rowLabel)} · ${escapeHtml(meaning)}（${escapeHtml(question.verb.reading)}）</div>
            <div class="practice-verb-row">
              <div class="practice-verb">${escapeHtml(question.verb.kanji)}</div>
              <button class="speak-btn" type="button" data-speak-text="${escapeHtml(question.verb.reading)}" aria-label="${escapeHtml(t.speakBtn)}">${speakIcon}</button>
            </div>
            <span class="practice-target">${escapeHtml(t.practiceTargetPrefix)}${escapeHtml(question.targetLabel)}</span>
          </div>
          ${answerAreaHtml}
          ${feedbackHtml}
        </section>

        <aside class="practice-side">
          <section class="card practice-stats-card">
            <div class="card__head">
              <h3 class="card__title">${escapeHtml(t.practiceStatsTitle)}</h3>
            </div>
            <div class="practice-kpi-grid">
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceAccuracy)}</span>
                <strong class="practice-kpi__val">${accuracy}%</strong>
              </div>
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceStreakLabel)}</span>
                <strong class="practice-kpi__val">${streak}</strong>
              </div>
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceBestStreakLabel)}</span>
                <strong class="practice-kpi__val">${bestStreak}</strong>
              </div>
            </div>
          </section>

          <section class="card practice-history-card">
            <div class="card__head">
              <h3 class="card__title">${escapeHtml(t.practiceHistoryTitle)}</h3>
            </div>
            <div class="practice-history-list">${historyHtml}</div>
          </section>
        </aside>
      </div>
    </div>
  `;
}
