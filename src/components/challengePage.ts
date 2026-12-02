import type { Lang } from '../types';
import type { PracticeQuestion } from './modals';
import { UI_STRINGS } from '../i18n';
import { escapeHtml } from '../utils/html';

export const CHALLENGE_DURATION_SEC = 60;

export interface ChallengeViewState {
  status: 'running' | 'finished';
  timeLeft: number;
  score: number;
  total: number;
  streak: number;
  maxStreak: number;
  best: number;
  question: PracticeQuestion;
  lastResult: {
    verbKanji: string;
    answerText: string;
    isCorrect: boolean;
  } | null;
  timerId?: number;
}

export function renderChallengePageHtml(ch: ChallengeViewState, speakIcon: string, lang: Lang): string {
  const t = UI_STRINGS[lang];
  const pct = Math.max(0, Math.min(100, Math.round((ch.timeLeft / CHALLENGE_DURATION_SEC) * 100)));
  const isUrgent = ch.status === 'running' && ch.timeLeft <= 10;
  const accuracy = ch.total > 0 ? Math.round((ch.score / ch.total) * 100) : 0;

  const mainCardHtml =
    ch.status === 'finished'
      ? `
        <section class="card practice-main-card">
          <div class="challenge-summary">
            <div style="font-weight:800;font-size:18px;">${escapeHtml(t.challengeOver)}</div>
            <div class="challenge-summary__score">${ch.score}</div>
            <div style="font-size:13.5px;color:var(--ink-2);">${escapeHtml(t.challengeFinalScore(ch.score, ch.total))}</div>
            <div class="challenge-pill">${escapeHtml(t.challengeBest(ch.best))}</div>
            <button class="btn btn--primary" type="button" id="startChallengeBtn" style="flex:0 0 auto;padding:0 22px;height:38px;">${escapeHtml(t.challengeRestart)}</button>
          </div>
        </section>
      `
      : `
        <section class="card practice-main-card">
          <div class="challenge-timer-wrap">
            <div class="challenge-timer-head">
              <span class="challenge-pill is-timer ${isUrgent ? 'is-urgent' : ''}" id="challengeTimerText">${escapeHtml(t.challengeTimeLeft(ch.timeLeft))}</span>
              <span style="font-size:12px;color:var(--ink-3);">${escapeHtml(t.practicePromptChoice)}</span>
            </div>
            <div class="challenge-timer-bar" aria-hidden="true">
              <div class="challenge-timer-fill ${isUrgent ? 'is-urgent' : ''}" id="challengeTimerFill" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="practice-prompt practice-prompt--page">
            <div class="practice-meta">${escapeHtml(ch.question.verb.rowLabel)} · ${escapeHtml(lang === 'ja' ? ch.question.verb.meaningJa : ch.question.verb.meaningZh)}（${escapeHtml(ch.question.verb.reading)}）</div>
            <div class="practice-verb-row">
              <div class="practice-verb">${escapeHtml(ch.question.verb.kanji)}</div>
              <button class="speak-btn" type="button" data-speak-text="${escapeHtml(ch.question.verb.reading)}" aria-label="${escapeHtml(t.speakBtn)}">${speakIcon}</button>
            </div>
            <span class="practice-target">${escapeHtml(t.practiceTargetPrefix)}${escapeHtml(ch.question.targetLabel)}</span>
          </div>

          <div class="practice-options">
            ${ch.question.options
              .map(
                (opt) =>
                  `<button class="practice-opt" type="button" data-challenge-opt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`
              )
              .join('')}
          </div>

          ${
            ch.lastResult
              ? `<div class="challenge-last-toast ${ch.lastResult.isCorrect ? 'is-ok' : 'is-err'}">
                  <span>${ch.lastResult.isCorrect ? '✓' : '✕'}</span>
                  <span class="jp">${escapeHtml(ch.lastResult.verbKanji)} → <strong>${escapeHtml(ch.lastResult.answerText)}</strong></span>
                </div>`
              : ''
          }
        </section>
      `;

  return `
    <div class="subpage practice-page challenge-page">
      <div class="subpage-toolbar">
        <div class="subpage-toolbar__left">
          <h1 class="subpage-title">${escapeHtml(t.challengeTitle)}</h1>
          <span class="subpage-sub">${escapeHtml(t.challengeDesc)}</span>
        </div>
        <div class="subpage-toolbar__controls">
          <button class="btn" type="button" id="startChallengeBtn">${escapeHtml(t.challengeRestart)}</button>
        </div>
      </div>

      <div class="practice-layout">
        ${mainCardHtml}

        <aside class="practice-side">
          <section class="card practice-stats-card">
            <div class="card__head">
              <h3 class="card__title">${escapeHtml(t.practiceStatsTitle)}</h3>
            </div>
            <div class="challenge-kpi-grid">
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceScore(ch.score, ch.total))}</span>
                <strong class="practice-kpi__val">${ch.score}</strong>
              </div>
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceStreakLabel)}</span>
                <strong class="practice-kpi__val">${ch.streak}</strong>
              </div>
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.challengeBest(ch.best))}</span>
                <strong class="practice-kpi__val">${ch.best}</strong>
              </div>
              <div class="practice-kpi">
                <span class="practice-kpi__label">${escapeHtml(t.practiceAccuracy)}</span>
                <strong class="practice-kpi__val">${accuracy}%</strong>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  `;
}
