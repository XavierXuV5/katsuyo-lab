import { describe, expect, test } from 'bun:test';
import { ALL_LESSONS, CHAPTERS, findLesson, getVerb } from '../src/data/curriculum';
import { VERBS } from '../src/data/verbs';
import { createPracticeQuestion, isPracticeInputCorrect } from '../src/components/modals';
import { renderPracticePageHtml } from '../src/components/practicePage';
import { renderChartPageHtml, renderChartRowsHtml } from '../src/components/chartPage';
import { renderChallengePageHtml } from '../src/components/challengePage';
import { escapeHtml } from '../src/utils/html';
import type { ConjugationKey } from '../src/types';

const REQUIRED_FORMS: ConjugationKey[] = [
  'dict',
  'masu',
  'nai',
  'ta',
  'nakatta',
  'te',
  'potential',
  'volitional',
  'ba',
  'imperative',
  'prohibitive',
  'passive',
  'causative',
  'causativePassive',
];

describe('Verb dataset integrity', () => {
  test('every verb has all 14 non-empty conjugation forms with readings', () => {
    const entries = Object.values(VERBS);
    expect(entries.length).toBeGreaterThanOrEqual(14);
    for (const verb of entries) {
      for (const key of REQUIRED_FORMS) {
        const form = verb.forms[key];
        expect(form).toBeDefined();
        expect(form.text.length).toBeGreaterThan(0);
        expect(form.reading.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('Curriculum step builders', () => {
  test('all chapters and lessons resolve valid verbs and build steps cleanly', () => {
    expect(CHAPTERS.length).toBe(5);
    expect(ALL_LESSONS.length).toBe(15);

    for (const lesson of ALL_LESSONS) {
      expect(lesson.verbIds.length).toBeGreaterThan(0);
      expect(lesson.steps.length).toBeGreaterThan(0);
      const found = findLesson(lesson.slug);
      expect(found.lesson.slug).toBe(lesson.slug);

      for (const verbId of lesson.verbIds) {
        const verb = getVerb(verbId);
        expect(verb.id).toBe(verbId);

        for (const step of lesson.steps) {
          const stage = step.buildStage(verb);
          const formula = step.buildFormula(verb);
          const breakdown = step.buildBreakdown(verb);

          expect(stage.badge.length).toBeGreaterThan(0);
          expect(stage.badge).not.toContain('undefined');
          expect(formula.length).toBeGreaterThan(0);
          expect(breakdown.length).toBeGreaterThan(0);
          for (const row of breakdown) {
            expect(row.value).not.toContain('undefined');
          }
        }
      }
    }
  });

  test('irregular verb suru does not claim dropping ru in godanShiftSteps', () => {
    const { lesson } = findLesson('masu');
    const suru = getVerb('suru');
    const step2Stage = lesson.steps[1].buildStage(suru);
    expect(step2Stage.badge).not.toContain('去掉「る」');
  });
});

describe('Practice & HTML helpers', () => {
  test('createPracticeQuestion returns 4 unique options including the answer', () => {
    for (let i = 0; i < 30; i++) {
      const q = createPracticeQuestion(i % 2 === 0 ? 'zh' : 'ja');
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answerText);
    }
  });

  test('isPracticeInputCorrect accepts both kanji form and kana reading', () => {
    const kaku = getVerb('kaku');
    const sample = {
      verb: kaku,
      targetKey: 'te' as const,
      targetLabel: 'て形',
      lessonSlug: 'te-sokuon',
      options: ['書いて', '書きます', '書かない', '書いた'],
      answerText: kaku.forms.te.text,
      answerReading: kaku.forms.te.reading,
    };
    expect(isPracticeInputCorrect('書いて', sample)).toBe(true);
    expect(isPracticeInputCorrect(' かいて ', sample)).toBe(true);
    expect(isPracticeInputCorrect('書きます', sample)).toBe(false);
    expect(isPracticeInputCorrect('', sample)).toBe(false);
  });

  test('escapeHtml escapes special HTML characters', () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe('&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
  });

  test('renderPracticePageHtml renders choice/input views and KPIs', () => {
    const q = createPracticeQuestion('zh');
    const html = renderPracticePageHtml(
      {
        mode: 'choice',
        question: q,
        answered: null,
        isCorrect: false,
        total: 4,
        correct: 3,
        streak: 2,
        bestStreak: 3,
        history: [],
      },
      '<svg></svg>',
      'zh'
    );
    expect(html).toContain('practice-page');
    expect(html).toContain('75%');
    expect(html).toContain(escapeHtml(q.verb.kanji));
  });

  test('renderChartPageHtml and filter rows work for godan/search', () => {
    const pageHtml = renderChartPageHtml({ filter: 'all', query: '' }, 'zh');
    expect(pageHtml).toContain('chart-page');
    expect(pageHtml).toContain('書く');

    const filtered = renderChartRowsHtml({ filter: 'irregular', query: 'する' }, 'ja');
    expect(filtered).toContain('する');
    expect(filtered).not.toContain('書く');
  });

  test('renderChallengePageHtml renders live countdown bar and finished summary', () => {
    const q = createPracticeQuestion('zh');
    const runningHtml = renderChallengePageHtml(
      {
        status: 'running',
        timeLeft: 45,
        score: 5,
        total: 6,
        streak: 3,
        maxStreak: 3,
        best: 8,
        question: q,
        lastResult: { verbKanji: '書く', answerText: '書いて', isCorrect: true },
      },
      '<svg></svg>',
      'zh'
    );
    expect(runningHtml).toContain('challenge-page');
    expect(runningHtml).toContain('剩余 45s');
    expect(runningHtml).toContain('width:75%');

    const finishedHtml = renderChallengePageHtml(
      {
        status: 'finished',
        timeLeft: 0,
        score: 10,
        total: 12,
        streak: 0,
        maxStreak: 5,
        best: 10,
        question: q,
        lastResult: null,
      },
      '<svg></svg>',
      'zh'
    );
    expect(finishedHtml).toContain('挑战结束');
    expect(finishedHtml).toContain('再来一局');
  });
});
