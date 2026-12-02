import type { Lang } from './types';

export interface UiStrings {
  brandSub: string;
  navLearn: string;
  navGojuon: string;
  navPractice: string;
  navChart: string;
  navChallenge: string;
  searchPlaceholder: string;
  sidebarTitle: string;
  lessonsCount: (n: number) => string;
  progressLabel: string;
  lessonCounter: (cur: number, total: number) => string;
  stepsTitle: string;
  kbdHint: string;
  stepCounter: (cur: number, total: number) => string;
  stepEyebrow: (cur: number, total: number) => string;
  prevBtn: string;
  nextPrefix: string;
  nextLessonPrefix: string;
  courseComplete: string;
  formulaTitle: string;
  breakdownTitle: string;
  speakBtn: string;
  toastChallenge: string;
  finderPlaceholder: string;
  finderEmpty: string;
  chartTitle: string;
  practiceTitle: string;
  practiceCheck: string;
  practiceNext: string;
  practicePlaceholder: string;
  practiceScore: (ok: number, total: number) => string;
}

export const UI_STRINGS: Record<Lang, UiStrings> = {
  zh: {
    brandSub: 'Lab',
    navLearn: '学习',
    navGojuon: '五十音表',
    navPractice: '练习',
    navChart: '活用表',
    navChallenge: '挑战',
    searchPlaceholder: '搜索课程、变形规则或动词...',
    sidebarTitle: '课程目录',
    lessonsCount: (n) => `${n} 课`,
    progressLabel: '学习进度',
    lessonCounter: (cur, total) => `第 ${cur}/${total} 课`,
    stepsTitle: '本课步骤',
    kbdHint: '切换步骤',
    stepCounter: (cur, total) => `步骤 ${cur}/${total}`,
    stepEyebrow: (cur, total) => `步骤 ${cur} / ${total}`,
    prevBtn: '上一步',
    nextPrefix: '下一步：',
    nextLessonPrefix: '下一课：',
    courseComplete: '已完成全部课程',
    formulaTitle: '变形推导公式',
    breakdownTitle: '当前词形拆解',
    speakBtn: '朗读发音',
    toastChallenge: '限时挑战模式正在开发中，先试试顶部的「练习」测验吧。',
    finderPlaceholder: '输入动词或变形名称（如：て形、音便、可能形、書く）...',
    finderEmpty: '没有找到匹配的课程或动词。',
    chartTitle: '日语动词活用总览表',
    practiceTitle: '动词变形即时练习',
    practiceCheck: '检查答案',
    practiceNext: '下一题',
    practicePlaceholder: '输入变形后的假名或汉字（如：書いて）',
    practiceScore: (ok, total) => `已答对 ${ok} / ${total} 题`,
  },
  ja: {
    brandSub: 'Lab',
    navLearn: '学ぶ',
    navGojuon: '五十音図',
    navPractice: '練習',
    navChart: '活用表',
    navChallenge: 'チャレンジ',
    searchPlaceholder: '活用・ルール・動詞を検索...',
    sidebarTitle: 'コース',
    lessonsCount: (n) => `${n} レッスン`,
    progressLabel: '進捗',
    lessonCounter: (cur, total) => `レッスン ${cur}/${total}`,
    stepsTitle: 'このレッスンの内容',
    kbdHint: 'でステップ移動',
    stepCounter: (cur, total) => `ステップ ${cur}/${total}`,
    stepEyebrow: (cur, total) => `ステップ ${cur} / ${total}`,
    prevBtn: '戻る',
    nextPrefix: '次へ：',
    nextLessonPrefix: '次のレッスン：',
    courseComplete: '全レッスン完了',
    formulaTitle: '活用ステップ',
    breakdownTitle: '語幹と語尾の分解',
    speakBtn: '発音を聞く',
    toastChallenge: 'チャレンジモードは近日公開です。「練習」タブをお試しください。',
    finderPlaceholder: 'トピックや動詞を検索（例：て形、音便、可能形、書く）...',
    finderEmpty: '一致するレッスンが見つかりません。',
    chartTitle: '日本語動詞 活用早見表',
    practiceTitle: '活用ドリル練習',
    practiceCheck: '答え合わせ',
    practiceNext: '次の問題',
    practicePlaceholder: '活用形を入力（例：書いて / かいて）',
    practiceScore: (ok, total) => `正解 ${ok} / ${total}`,
  },
};
