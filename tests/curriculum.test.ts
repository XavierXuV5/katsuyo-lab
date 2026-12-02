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

describe('Verb dataset integrity & accuracy', () => {
  test('every verb has all 14 conjugation keys with valid text/readings or declared unavailableForms', () => {
    const entries = Object.values(VERBS);
    expect(entries.length).toBe(18);
    for (const verb of entries) {
      const unavailable = new Set(verb.unavailableForms ?? []);
      for (const key of REQUIRED_FORMS) {
        const form = verb.forms[key];
        expect(form).toBeDefined();
        expect(form.text.length).toBeGreaterThan(0);
        expect(form.reading.length).toBeGreaterThan(0);
        if (!unavailable.has(key)) {
          expect(form.text).not.toBe('—');
        }
      }
    }
  });

  test('critical irregular and exception forms are strictly accurate', () => {
    expect(VERBS.aru.forms.nai.text).toBe('ない');
    expect(VERBS.aru.forms.nakatta.text).toBe('なかった');
    expect(VERBS.shiru.forms.masu.text).toBe('知ります');
    expect(VERBS.shiru.forms.te.text).toBe('知って');
    expect(VERBS.irassharu.forms.masu.text).toBe('いらっしゃいます');
    expect(VERBS.irassharu.forms.imperative.text).toBe('いらっしゃい');
    expect(VERBS.benkyou.forms.potential.text).toBe('勉強できる');
    expect(VERBS.hanasu.forms.causativePassive.text).toBe('話させられる');
  });
});

describe('Curriculum step builders', () => {
  test('all 6 progressive chapters and 21 lessons resolve valid verbs and build steps cleanly', () => {
    expect(CHAPTERS.length).toBe(6);
    expect(ALL_LESSONS.length).toBe(21);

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
          for (const line of formula) {
            const lineText = line.tokens.map((t) => t.text).join('');
            expect(lineText).not.toContain('undefined');
          }
          expect(breakdown.length).toBeGreaterThan(0);
          for (const row of breakdown) {
            expect(row.value).not.toContain('undefined');
          }
        }
      }
    }
  });

  test('aru nai lesson never generates fake あらない stage or formula', () => {
    const { lesson } = findLesson('nai');
    const aru = getVerb('aru');
    for (const step of lesson.steps) {
      const stage = step.buildStage(aru);
      const formulaText = step
        .buildFormula(aru)
        .map((l) => l.tokens.map((t) => t.text).join(''))
        .join('\n');
      expect(stage.badge).not.toContain('あ + ら');
      expect(formulaText).toContain('ない');
    }
  });

  test('irregular verb suru does not claim dropping ru in godanShiftSteps', () => {
    const { lesson } = findLesson('masu');
    const suru = getVerb('suru');
    const step2Stage = lesson.steps[1].buildStage(suru);
    expect(step2Stage.badge).not.toContain('去掉「る」');
  });
});

describe('Practice, Chart, Challenge & HTML helpers', () => {
  test('createPracticeQuestion returns 4 unique valid options without unavailable forms', () => {
    for (let i = 0; i < 120; i++) {
      const q = createPracticeQuestion(i % 2 === 0 ? 'zh' : 'ja');
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answerText);
      expect(q.answerText).not.toBe('—');
      expect(q.options).not.toContain('—');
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

  test('renderChartPageHtml and filter rows render unavailable forms as non-clickable', () => {
    const pageHtml = renderChartPageHtml({ filter: 'all', query: '' }, 'zh');
    expect(pageHtml).toContain('chart-page');
    expect(pageHtml).toContain('全部 (18)');
    expect(pageHtml).toContain('chart-na');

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
