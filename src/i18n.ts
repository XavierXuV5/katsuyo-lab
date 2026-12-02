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
  replayBtn: string;
  toastSpeechUnsupported: string;
  finderPlaceholder: string;
  finderEmpty: string;
  finderSteps: (n: number) => string;
  finderKbdHint: string;
  chartTitle: string;
  chartHint: string;
  chartColVerb: string;
  chartJumpTitle: string;
  chartFilterAll: (n: number) => string;
  chartFilterGodan: string;
  chartFilterIchidan: string;
  chartFilterIrregular: string;
  chartSearchPlaceholder: string;
  chartEmpty: string;
  practiceTitle: string;
  practiceSub: string;
  practiceModeChoice: string;
  practiceModeInput: string;
  practiceCheck: string;
  practiceNext: string;
  practicePlaceholder: string;
  practiceScore: (ok: number, total: number) => string;
  practicePromptChoice: string;
  practicePromptInput: string;
  practiceTargetPrefix: string;
  practiceCorrect: string;
  practiceWrong: (ans: string) => string;
  practiceReading: (reading: string, rowLabel: string) => string;
  practiceReviewBtn: string;
  practiceSpeakAnswer: string;
  practiceStatsTitle: string;
  practiceAccuracy: string;
  practiceStreakLabel: string;
  practiceBestStreakLabel: string;
  practiceHistoryTitle: string;
  practiceHistoryEmpty: string;
  challengeTitle: string;
  challengeDesc: string;
  challengeStart: string;
  challengeRestart: string;
  challengeTimeLeft: (sec: number) => string;
  challengeStreak: (n: number) => string;
  challengeBest: (n: number) => string;
  challengeOver: string;
  challengeFinalScore: (ok: number, total: number) => string;
  gojuonTitle: string;
  gojuonSub: string;
  gojuonFilterSeion: string;
  gojuonFilterDakuon: string;
  gojuonFilterGodan: string;
  gojuonScriptBoth: string;
  gojuonScriptHira: string;
  gojuonScriptKata: string;
  gojuonCornerX: string;
  gojuonCornerY: string;
  gojuonVowelOnly: string;
  gojuonCoordPrefix: string;
  gojuonSpeakKana: string;
  gojuonAxisRow: string;
  gojuonAxisCol: string;
  gojuonPureVowel: string;
  gojuonConsonant: (c: string) => string;
  gojuonHatsuon: string;
  gojuonVerbRoleTitle: string;
  gojuonJumpLesson: (role: string) => string;
  gojuonHintTitle: string;
  gojuonHintBody: (rowLabel: string) => string;
  gojuonHiraTag: (k: string) => string;
  gojuonKataTag: (k: string) => string;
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
    replayBtn: '重播动画',
    toastSpeechUnsupported: '当前浏览器不支持语音合成朗读。',
    finderPlaceholder: '输入动词或变形名称（如：て形、音便、可能形、書く）...',
    finderEmpty: '没有找到匹配的课程或动词。',
    finderSteps: (n) => `${n} 步`,
    finderKbdHint: '↑↓ 选择 · Enter 跳转 · Esc 关闭',
    chartTitle: '日语动词活用总览表',
    chartHint: '点击表头跳转到对应动画课程；点击任意变形词形即可朗读发音。',
    chartColVerb: '动词 / 分类',
    chartJumpTitle: '跳转到课程',
    chartFilterAll: (n) => `全部 (${n})`,
    chartFilterGodan: '五段 (I类)',
    chartFilterIchidan: '一段 (II类)',
    chartFilterIrregular: '不规则 (III类)',
    chartSearchPlaceholder: '筛选动词或读音（如：書く / かく / 吃）...',
    chartEmpty: '没有匹配的动词。',
    practiceTitle: '动词变形即时练习',
    practiceSub: '支持四选一辨析与假名/汉字拼写输入，即时发音与课程回跳复习',
    practiceModeChoice: '四选一',
    practiceModeInput: '拼写输入',
    practiceCheck: '检查答案',
    practiceNext: '下一题',
    practicePlaceholder: '输入变形后的假名或汉字（如：書いて / かいて）',
    practiceScore: (ok, total) => `已答对 ${ok} / ${total} 题`,
    practicePromptChoice: '选择正确的变形形式',
    practicePromptInput: '输入变形后的完整形式',
    practiceTargetPrefix: '请变形为：',
    practiceCorrect: '回答正确！',
    practiceWrong: (ans) => `正确答案是：${ans}`,
    practiceReading: (reading, rowLabel) => `读音：${reading}（${rowLabel}）`,
    practiceReviewBtn: '复习对应课程',
    practiceSpeakAnswer: '朗读答案',
    practiceStatsTitle: '练习统计',
    practiceAccuracy: '正确率',
    practiceStreakLabel: '当前连对',
    practiceBestStreakLabel: '最高连对',
    practiceHistoryTitle: '最近作答记录',
    practiceHistoryEmpty: '作答后将在这里显示最近题目与正误记录。',
    challengeTitle: '60 秒限时活用挑战',
    challengeDesc: '在 60 秒内尽可能多地选出正确的动词活用形式，连续答对可累计连击！',
    challengeStart: '开始挑战',
    challengeRestart: '再来一局',
    challengeTimeLeft: (sec) => `剩余 ${sec}s`,
    challengeStreak: (n) => `连击 ×${n}`,
    challengeBest: (n) => `最高分 ${n}`,
    challengeOver: '时间到！挑战结束',
    challengeFinalScore: (ok, total) => `共作答 ${total} 题，答对 ${ok} 题`,
    gojuonTitle: '五十音纵横坐标表',
    gojuonSub: '纵轴为辅音「行」 · 横轴为元音「段」 · 点击任意假名联动十字坐标与发音',
    gojuonFilterSeion: '清音 46 音',
    gojuonFilterDakuon: '浊音・半浊音',
    gojuonFilterGodan: '五段活用行 (9行)',
    gojuonScriptBoth: '平+片',
    gojuonScriptHira: '平假名',
    gojuonScriptKata: '片假名',
    gojuonCornerX: '段 (横轴) →',
    gojuonCornerY: '↓ 行 (纵轴)',
    gojuonVowelOnly: '母音',
    gojuonCoordPrefix: '坐标交点',
    gojuonSpeakKana: '朗读假名',
    gojuonAxisRow: '纵轴 (辅音行)',
    gojuonAxisCol: '横轴 (元音段)',
    gojuonPureVowel: '纯元音',
    gojuonConsonant: (c) => `辅音 ${c}`,
    gojuonHatsuon: '拨音 (独立鼻音)',
    gojuonVerbRoleTitle: '该坐标在动词变形中的作用',
    gojuonJumpLesson: (role) => `去「${role}」动画课`,
    gojuonHintTitle: '提示',
    gojuonHintBody: (rowLabel) =>
      `当前行（${rowLabel}）一般不作为五段动词词尾；可切换上方「五段活用行」或点击 か・さ・た・な・ば・ま・ら・わ・が 行查看动词移位示例。`,
    gojuonHiraTag: (k) => `平 ${k}`,
    gojuonKataTag: (k) => `片 ${k}`,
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
    replayBtn: '再生',
    toastSpeechUnsupported: 'お使いのブラウザは音声読み上げに対応していません。',
    finderPlaceholder: 'トピックや動詞を検索（例：て形、音便、可能形、書く）...',
    finderEmpty: '一致するレッスンが見つかりません。',
    finderSteps: (n) => `${n} ステップ`,
    finderKbdHint: '↑↓ 選択 · Enter 移動 · Esc 閉じる',
    chartTitle: '日本語動詞 活用早見表',
    chartHint: '見出しクリックで該当レッスンへ移動、活用形クリックで発音を再生します。',
    chartColVerb: '動詞 / 分類',
    chartJumpTitle: 'レッスンへ移動',
    chartFilterAll: (n) => `すべて (${n})`,
    chartFilterGodan: '五段 (I類)',
    chartFilterIchidan: '一段 (II類)',
    chartFilterIrregular: '変格 (III類)',
    chartSearchPlaceholder: '動詞や読みで絞り込み（例：書く / かく）...',
    chartEmpty: '一致する動詞がありません。',
    practiceTitle: '活用ドリル練習',
    practiceSub: '4択クイズと記述入力の両方に対応。音声確認や該当レッスンへの復習も可能です',
    practiceModeChoice: '4択',
    practiceModeInput: '入力',
    practiceCheck: '答え合わせ',
    practiceNext: '次の問題',
    practicePlaceholder: '活用形を入力（例：書いて / かいて）',
    practiceScore: (ok, total) => `正解 ${ok} / ${total}`,
    practicePromptChoice: '正しい活用形を選んでください',
    practicePromptInput: '正しい活用形を入力してください',
    practiceTargetPrefix: '活用目標：',
    practiceCorrect: '正解！',
    practiceWrong: (ans) => `正解は：${ans}`,
    practiceReading: (reading, rowLabel) => `読み：${reading}（${rowLabel}）`,
    practiceReviewBtn: '該当レッスンを復習',
    practiceSpeakAnswer: '発音を聞く',
    practiceStatsTitle: '練習スコア',
    practiceAccuracy: '正答率',
    practiceStreakLabel: '連続正解',
    practiceBestStreakLabel: '最高連続',
    practiceHistoryTitle: '最近の解答履歴',
    practiceHistoryEmpty: '解答するとここに最近の履歴が表示されます。',
    challengeTitle: '60秒 活用タイムアタック',
    challengeDesc: '60秒以内にできるだけ多く正しい活用形を選びましょう。連続正解でコンボが伸びます！',
    challengeStart: 'スタート',
    challengeRestart: 'もう一度挑戦',
    challengeTimeLeft: (sec) => `残り ${sec}秒`,
    challengeStreak: (n) => `連続 ×${n}`,
    challengeBest: (n) => `ベスト ${n}`,
    challengeOver: 'タイムアップ！',
    challengeFinalScore: (ok, total) => `${total} 問中 ${ok} 問正解`,
    gojuonTitle: '五十音 縦横マトリクス',
    gojuonSub: '縦軸＝子音「行」 · 横軸＝母音「段」 · クリックで十字座標と発音を確認',
    gojuonFilterSeion: '清音 46音',
    gojuonFilterDakuon: '濁音・半濁音',
    gojuonFilterGodan: '五段活用の行 (9行)',
    gojuonScriptBoth: '平+片',
    gojuonScriptHira: 'ひらがな',
    gojuonScriptKata: 'カタカナ',
    gojuonCornerX: '段 (横軸) →',
    gojuonCornerY: '↓ 行 (縦軸)',
    gojuonVowelOnly: '母音',
    gojuonCoordPrefix: '選択位置',
    gojuonSpeakKana: '発音を聞く',
    gojuonAxisRow: '縦軸 (子音行)',
    gojuonAxisCol: '横軸 (母音段)',
    gojuonPureVowel: '母音のみ',
    gojuonConsonant: (c) => `子音 ${c}`,
    gojuonHatsuon: '撥音 (独立鼻音)',
    gojuonVerbRoleTitle: 'この段の動詞活用での役割',
    gojuonJumpLesson: (role) => `「${role}」レッスンへ`,
    gojuonHintTitle: 'ヒント',
    gojuonHintBody: (rowLabel) =>
      `この行（${rowLabel}）は通常の五段動詞の語尾にはなりません。「五段活用の行」に切り替えて か・さ・た・な・ば・ま・ら・わ・が 行を確認できます。`,
    gojuonHiraTag: (k) => `平 ${k}`,
    gojuonKataTag: (k) => `片 ${k}`,
  },
};
