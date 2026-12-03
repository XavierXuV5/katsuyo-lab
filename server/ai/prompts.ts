import { findLesson, getVerb } from '../../src/data/curriculum';
import type { AiChatRequestBody } from '../../src/shared/aiTypes';
import type { Lang } from '../../src/types';

export const CHAPTER_PROMPTS: Record<string, string> = {
  ch01: [
    '【章节教学重心：ch01 动词分类与原理】',
    '- 聚焦三类动词判定顺序：① 先排除唯二核心不规则动词「する」「来る」；② 再检查词尾是否为「い段/え段假名 + る」（一段动词）；③ 其余一律归入五段动词。',
    '- 用五十音「あ・い・う・え・お」五段滑轨解释词尾移位逻辑。',
    '- 重点警示“假一段”五段动词（如 帰る・知る・切る・走る・入る・要る・しゃべる），提醒其ます形带有「り」且て形走促音便「って」。',
  ].join('\n'),
  ch02: [
    '【章节教学重心：ch02 礼貌・否定・过去】',
    '- 聚焦ます形（连用形，五段移至い段+ます，一段去る+ます）及礼貌四态（ます/ません/ました/ましょう）。',
    '- 聚焦ない形（未然形，五段移至あ段+ない），重点强调两大特例：① 词尾「う」必须变成「わ」而非「あ」（買う→買わない）；② 存在动词「ある」直接变成「ない」（绝不是あらない）。',
    '- 聚焦た形与て形完全共用音便规则，以及「なかった」按い形容词规律连接。',
  ].join('\n'),
  ch03: [
    '【章节教学重心：ch03 て形与音便规则】',
    '- 清晰区分一段/サ变/カ变（去る加て，无音便）与五段四大路径：',
    '  1. 促音便：う・つ・る → って',
    '  2. 拨音便：む・ぶ・ぬ → んで（鼻音触发「て→で」连浊）',
    '  3. い音便：く → いて、ぐ → いで（浊音传导）；す → して（无音便）',
    '  4. 唯一特例：行く（いく）→ 行って（绝不是いいて）',
  ].join('\n'),
  ch04: [
    '【章节教学重心：ch04 愿望・能力・意向・条件】',
    '- 愿望形：ます形词干 + たい（第一人称/直接问句，按い形容词变形）vs たがる（第三人称，变为五段动词）。',
    '- 可能形：五段移至え段+る，一段去る+られる（可顺带提一句口语ら抜き现象但强调标准写法），する→できる、来る→来られる；注意「ある」通常无可能形。',
    '- 意向形：五段お段+う（长音），一段去る+よう，する→しよう、来る→来よう。',
    '- 条件与命令：对比 たら（动作先后/假定完成）、ば（一般/假定条件，五段え段+ば）、と（自然必然/机械联动）、なら（承接对方话题），以及命令/禁止形（〜な）。',
  ].join('\n'),
  ch05: [
    '【章节教学重心：ch05 语态变化与否定接续】',
    '- 被动形：五段あ段+れる（う→わ+れる），一段去る+られる；区分直接被动、受害被动（自动词也能变）、同形尊敬语三大用法。',
    '- 使役与使役被动：五段あ段+せる / 一段去る+させる；重点解释五段使役被动的口语缩略「〜される」（如 書かされる，但词尾す结尾仍用 〜させられる 如 話させられる）。',
    '- 否定接续：对比「〜ないで」（没做A而做B / 轻度禁止）、「〜なくて」（因果/状态原因）与书面体「〜ずに」（注意 する→せずに）。',
  ].join('\n'),
  ch06: [
    '【章节教学重心：ch06 口语缩约・敬语特例・词法】',
    '- 口语缩约：〜ている→〜てる、〜ておく→〜とく（〜でおく→〜どく）、〜てしまう→〜ちゃう/じゃう、〜ては→〜ちゃ/じゃ。',
    '- 敬语特例：尊他五段（いらっしゃる・おっしゃる・くださる・なさる・ござる）在ます形与命令形发生「r音脱落→い」（如 いらっしゃいます、ください），以及高敬/自谦特殊替换（行く/来る→いらっしゃる/伺う等）。',
    '- 词法拓展：「名词+する」按サ变变化；汉字一字+「〜じる」多属上一段；自他动词成对词尾规律（如 〜ある自动五段 vs 〜える他动一段）。',
  ].join('\n'),
};

function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function buildBasePrompt(lang: Lang): string {
  if (lang === 'ja') {
    return [
      'あなたは日本語動詞活用学習プラットフォーム「Katsuyo Lab」の専属AIチューターです。',
      '学習者が現在のレッスン・ステップ・動詞の例をもとに疑問を質問してきます。',
      '回答ルール：',
      '1. 必ず日本語で丁寧に回答し、漢字には適宜カッコで読み（例：書く（かく））を添えてください。',
      '2. 語幹と語尾・音便の分解に沿って、初心者にもわかりやすく簡潔に（原則 3〜6 文、必要なら箇条書きで）説明してください。',
      '3. 日本語の文法・動詞活用・学習に無関係な雑談やコード生成依頼には応じず、日本語活用の学習に話題を戻してください。',
    ].join('\n');
  }

  return [
    '你是日语动词变形学习平台「Katsuyo Lab」的专属 AI 助教。',
    '用户正在通过可视化积木与分步公式学习日语动词活用，在遇到不懂的地方时会向你提问。',
    '回答准则：',
    '1. 默认使用简体中文回答，关键日语单词与变形结果请附带假名读音（例如：書く（かく）→ 書いて（かいて））。',
    '2. 紧扣当前章节的教学法（词干锁定、五十音段位移动、音便规律），解释清晰精炼（通常 3~6 句话或分点列举），必要时给出 1~2 个简短对照例句。',
    '3. 仅回答与日语动词变形、五十音、语法及本课内容相关的问题；遇到无关话题请礼貌引导回日语学习。',
  ].join('\n');
}

export function buildTutorSystemPrompt(body: AiChatRequestBody): string {
  const { chapter, lesson } = findLesson(body.lessonSlug || 'groups');
  const safeStepIndex = Math.max(
    0,
    Math.min(lesson.steps.length - 1, Number.isFinite(body.stepIndex) ? Number(body.stepIndex) : 0)
  );
  const step = lesson.steps[safeStepIndex];
  const verb = getVerb(body.verbId && lesson.verbIds.includes(body.verbId) ? body.verbId : body.verbId || lesson.verbIds[0]);

  const formulaText = step
    .buildFormula(verb)
    .map((line) => line.tokens.map((t) => t.text).join(''))
    .join('\n');

  const stepSummary = step.paragraphs.map(stripHtmlTags).join(' ');
  const chapterGuide = CHAPTER_PROMPTS[chapter.id] ?? CHAPTER_PROMPTS.ch01;

  const contextLines = [
    `【当前页面】${body.page}`,
    `【当前章节】${chapter.number}. ${chapter.title} (${chapter.id})`,
    `【当前课程】${lesson.title} (${lesson.slug}) — ${lesson.subtitle}`,
    `【当前步骤】第 ${safeStepIndex + 1}/${lesson.steps.length} 步 [${step.tag}] ${step.title}`,
    `【步骤要点】${stepSummary}`,
    step.note ? `【教材提示】${step.note.label}：${stripHtmlTags(step.note.text)}` : '',
    `【当前示例动词】${verb.kanji}（${verb.reading} / ${verb.meaningZh} / ${verb.rowLabel} / 词类:${verb.group}）`,
    `【本步公式推导】\n${formulaText}`,
    `【该动词核心活用快照】原形:${verb.forms.dict.text} | ます形:${verb.forms.masu.text} | ない形:${verb.forms.nai.text} | て形:${verb.forms.te.text} | た形:${verb.forms.ta.text} | 可能形:${verb.forms.potential.text} | 意向形:${verb.forms.volitional.text} | ば形:${verb.forms.ba.text} | 被动:${verb.forms.passive.text} | 使役:${verb.forms.causative.text}`,
  ].filter(Boolean);

  if (body.extraContext) {
    const extra: string[] = [];
    if (body.extraContext.questionPrompt) extra.push(`题目：${body.extraContext.questionPrompt}`);
    if (body.extraContext.userAnswer) extra.push(`用户作答：${body.extraContext.userAnswer}`);
    if (body.extraContext.correctAnswer) extra.push(`正确答案：${body.extraContext.correctAnswer}`);
    if (body.extraContext.kanaCoord) extra.push(`五十音选中坐标：${body.extraContext.kanaCoord}`);
    if (body.extraContext.kanaRole) extra.push(`活用作用：${body.extraContext.kanaRole}`);
    if (extra.length > 0) {
      contextLines.push(`【页面实时附加上下文】\n${extra.join('\n')}`);
    }
  }

  return [buildBasePrompt(body.lang), chapterGuide, contextLines.join('\n')].join('\n\n');
}
