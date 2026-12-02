import type {
  BreakdownRow,
  Chapter,
  ConjugationKey,
  FormulaLine,
  LessonStep,
  StageSlot,
  VerbEntry,
  VowelColIndex,
} from '../types';
import { GOJUON_ROWS, GROUP_LABELS, VERBS } from './verbs';

const f = (
  tokens: Array<[kind: 'kw' | 'op' | 'val' | 'com' | 'plain', text: string]>
): FormulaLine => ({
  tokens: tokens.map(([kind, text]) => ({ kind, text })),
});

function rowForVerb(v: VerbEntry): [string, string, string, string, string] {
  return GOJUON_ROWS[v.ending] ?? ['ら', 'り', 'る', 'れ', 'ろ'];
}

function groupTag(v: VerbEntry): string {
  return GROUP_LABELS[v.group];
}

function godanShiftSteps(opts: {
  formKey: ConjugationKey;
  formName: string;
  targetVowel: VowelColIndex;
  targetVowelName: string;
  suffix: string;
  tag: string;
  explainRule: (v: VerbEntry, targetKana: string) => string[];
  noteText: string;
  extraIchidanNote?: string;
}): LessonStep[] {
  const { formKey, formName, targetVowel, targetVowelName, suffix, tag, explainRule, noteText } = opts;

  const buildFormula = (v: VerbEntry): FormulaLine[] => {
    const row = rowForVerb(v);
    const targetKana = row[targetVowel];
    const stemDisplay = v.stem || '（无固定词干）';
    if (v.group === 'godan') {
      return [
        f([['kw', '原形  '], ['op', '← '], ['val', `${v.kanji}`], ['com', `  // ${v.rowLabel}`]]),
        f([['kw', '词干  '], ['op', '← '], ['plain', stemDisplay], ['com', '  // 保持不变']]),
        f([
          ['kw', '移位  '],
          ['op', '← '],
          ['val', `${v.ending}(う段) → ${targetKana}(${targetVowelName})`],
        ]),
        f([
          ['kw', '接续  '],
          ['op', '← '],
          ['plain', `${v.stem}${targetKana}`],
          ['op', ' + '],
          ['val', suffix || '∅'],
        ]),
        f([
          ['kw', '完成  '],
          ['op', '← '],
          ['val', v.forms[formKey].text],
          ['com', `  // ${v.forms[formKey].reading}`],
        ]),
      ];
    }
    if (v.group === 'ichidan') {
      return [
        f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // ${v.rowLabel}`]]),
        f([['kw', '去る  '], ['op', '← '], ['plain', `${v.stem}`], ['com', '  // 去掉词尾「る」']]),
        f([['kw', '接续  '], ['op', '← '], ['plain', v.stem], ['op', ' + '], ['val', suffix || '∅']]),
        f([
          ['kw', '完成  '],
          ['op', '← '],
          ['val', v.forms[formKey].text],
          ['com', `  // ${v.forms[formKey].reading}`],
        ]),
      ];
    }
    return [
      f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // ${v.rowLabel}`]]),
      f([['kw', '特殊  '], ['op', '← '], ['val', '整体记忆'], ['com', '  // 不规则变化']]),
      f([
        ['kw', '完成  '],
        ['op', '← '],
        ['val', v.forms[formKey].text],
        ['com', `  // ${v.forms[formKey].reading}`],
      ]),
    ];
  };

  const baseBreakdown = (v: VerbEntry, stageIndex: number): BreakdownRow[] => {
    const row = rowForVerb(v);
    const targetKana = v.group === 'godan' ? row[targetVowel] : v.stem;
    const rows: BreakdownRow[] = [
      { key: '动词分类', sub: v.rowLabel, value: groupTag(v) },
      { key: '原形 (辞書形)', sub: v.meaningZh, value: `${v.kanji}（${v.reading}）` },
    ];
    if (stageIndex >= 2) {
      if (v.group === 'irregular') {
        rows.push({
          key: '变化特征',
          sub: 'サ変・カ変不规则',
          value: v.kanji === 'する' ? '词干与词尾一体变化' : '词干「来」读音随形而变 (く/き/こ)',
          highlight: stageIndex === 2,
        });
      } else {
        rows.push({
          key: '词干提取',
          sub: '不参与变形的部分',
          value: v.stem || '—',
          highlight: stageIndex === 2,
        });
      }
    }
    if (stageIndex >= 3) {
      rows.push({
        key: v.group === 'godan' ? '词尾段位变化' : '词尾处理',
        sub:
          v.group === 'godan'
            ? `う段 → ${targetVowelName}`
            : v.group === 'irregular'
            ? '不规则特殊变化'
            : '去掉「る」直连后缀',
        value: v.group === 'godan' ? `${v.ending} → ${targetKana}` : `${v.kanji} → ${v.forms[formKey].text}`,
        highlight: stageIndex === 3,
      });
    }
    if (stageIndex >= 4) {
      rows.push({
        key: `目标形态 (${formName})`,
        sub: v.forms[formKey].reading,
        value: v.forms[formKey].text,
        highlight: true,
      });
    }
    return rows;
  };

  return [
    {
      tag: '原形定位',
      title: `认识起点：${formName}的出发点`,
      paragraphs: [
        `所有动词变形都从<span class="inline-jp">辞書形（原形）</span>出发。点击舞台上方切换不同示例动词，观察五段、一段与不规则动词的区别。`,
        `我们先把动词切分为<span class="inline-jp">词干（語幹）</span>与<span class="inline-jp">词尾（語尾）</span>两块积木。`,
      ],
      activeLines: [1],
      speakKey: 'dict',
      buildFormula,
      buildBreakdown: (v) => baseBreakdown(v, 1),
      buildStage: (v) => ({
        mode: 'strip',
        badge: `${formName} · 切分原形`,
        slots: [
          {
            label: '词干 (語幹)',
            value: v.stem || v.kanji,
            highlight: 'dark',
            raised: true,
            pin: '固定不动',
          },
          {
            label: '词尾 (語尾)',
            value: v.group === 'irregular' && v.kanji === 'する' ? 'する' : v.ending,
            highlight: 'coral',
            raised: true,
            pin: '即将变形',
          },
          { label: '接续槽位', value: '?', highlight: 'none', raised: false },
        ],
      }),
    },
    {
      tag: '词干锁定',
      title: '锁定词干，准备移动词尾',
      paragraphs: [
        `对于绝大部分规则动词，变形时只有最后一个假名会发生变化，前面的<span class="inline-jp">词干</span>稳稳留在原位。`,
        `现在把视线聚焦在最后那一个假名所在的五十音行上。`,
      ],
      activeLines: [2],
      speakKey: 'dict',
      buildFormula,
      buildBreakdown: (v) => baseBreakdown(v, 2),
      buildStage: (v) => {
        if (v.group === 'godan') {
          const row = rowForVerb(v);
          return {
            mode: 'gojuon',
            badge: `${v.rowLabel} · 定位「う段」`,
            gojuon: {
              rowKana: row,
              stem: v.stem,
              activeVowel: 2,
              note: `原形停在う段「${row[2]}」`,
            },
          };
        }
        if (v.group === 'irregular') {
          if (v.kanji === 'する') {
            return {
              mode: 'strip',
              badge: `${v.rowLabel} · 整体特殊变形`,
              slots: [
                { label: 'サ变动词', value: 'する', highlight: 'dark', raised: true, pin: '整体变化' },
                { label: '目标形态', value: formName, highlight: 'coral', raised: true, pin: '不规则记忆' },
              ],
            };
          }
          return {
            mode: 'strip',
            badge: `${v.rowLabel} · 词干读音随形变化`,
            slots: [
              { label: 'カ变动词', value: '来る', highlight: 'dark', raised: true, pin: 'く→き/こ' },
              { label: '剥离词尾', value: 'る', highlight: 'none', raised: false, pin: '替换' },
              { label: '目标后缀', value: suffix || '∅', highlight: 'none', raised: false },
            ],
          };
        }
        return {
          mode: 'strip',
          badge: `${v.rowLabel} · 去掉「る」`,
          slots: [
            { label: '保留词干', value: v.stem || '—', highlight: 'dark', raised: true, pin: '保留' },
            { label: '剥离词尾', value: v.ending, highlight: 'none', raised: false, pin: '舍弃' },
            { label: '目标后缀', value: suffix || '∅', highlight: 'none', raised: false },
          ],
        };
      },
    },
    {
      tag,
      title: `五段移到「${targetVowelName}」/ 一段去る`,
      paragraphs: [
        `观察核心规则：如果是<span class="inline-jp">五段动词</span>，词尾假名沿五十音同一行滑动到<span class="inline-coral">${targetVowelName}</span>；如果是<span class="inline-jp">一段动词</span>，直接去掉「る」即可。`,
      ],
      note: { label: '核心提示', text: noteText },
      activeLines: [3],
      speakKey: formKey,
      buildFormula,
      buildBreakdown: (v) => baseBreakdown(v, 3),
      buildStage: (v) => {
        if (v.group === 'godan') {
          const row = rowForVerb(v);
          return {
            mode: 'gojuon',
            badge: `う段「${row[2]}」 → ${targetVowelName}「${row[targetVowel]}」`,
            gojuon: {
              rowKana: row,
              stem: v.stem,
              activeVowel: targetVowel,
              fromVowel: 2,
              note: `假名滑块从 ${row[2]} 跳到 ${row[targetVowel]}`,
            },
          };
        }
        if (v.group === 'irregular') {
          return {
            mode: 'strip',
            badge: `${v.rowLabel} · 特殊变形规则`,
            slots: [
              { label: v.kanji === 'する' ? 'サ変原形' : 'カ変原形', value: v.kanji, highlight: 'dark', raised: true },
              { label: formName, value: v.forms[formKey].text, highlight: 'coral', raised: true, pin: v.forms[formKey].reading },
            ],
            arrow: { from: 0, to: 1, label: '整体特殊变形' },
          };
        }
        return {
          mode: 'strip',
          badge: `${v.rowLabel} · 准备接续`,
          slots: [
            { label: '词干', value: v.stem || '特殊', highlight: 'dark', raised: true },
            { label: '接续后缀', value: suffix || '∅', highlight: 'coral', raised: true, pin: '接上' },
          ],
          arrow: { from: 0, to: 1, label: '直接拼接' },
        };
      },
    },
    {
      tag: '完成拼装',
      title: `拼合后缀，得到「${formName}」`,
      paragraphs: [
        `将变化后的词尾与后缀<span class="inline-coral">${suffix || '（零后缀）'}</span>拼合，变形即完成！`,
        `你可以点击右侧「朗读发音」按钮，听一听它的自然日语读音。`,
      ],
      activeLines: [4, 5],
      speakKey: formKey,
      buildFormula,
      buildBreakdown: (v) => baseBreakdown(v, 4),
      buildStage: (v) => {
        const row = rowForVerb(v);
        const targetKana = row[targetVowel];
        const slots: StageSlot[] =
          v.group === 'godan'
            ? [
                { label: '词干', value: v.stem, highlight: 'dark', raised: true },
                {
                  label: targetVowelName,
                  value: targetKana,
                  highlight: 'coral',
                  raised: true,
                  pin: `${v.ending}→${targetKana}`,
                },
                ...(suffix
                  ? [{ label: '后缀', value: suffix, highlight: 'teal' as const, raised: true }]
                  : []),
                {
                  label: formName,
                  value: v.forms[formKey].text,
                  highlight: 'coral',
                  raised: true,
                  pin: v.forms[formKey].reading,
                },
              ]
            : [
                { label: '基础', value: v.stem || v.kanji, highlight: 'dark', raised: true },
                {
                  label: formName,
                  value: v.forms[formKey].text,
                  highlight: 'coral',
                  raised: true,
                  pin: v.forms[formKey].reading,
                },
              ];
        return {
          mode: 'strip',
          badge: `结果：${v.forms[formKey].text}（${v.forms[formKey].reading}）`,
          slots,
          arrow: { from: 0, to: slots.length - 1, label: explainRule(v, targetKana)[0] },
        };
      },
    },
  ];
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'ch01',
    number: '01',
    title: '动词分类基础',
    lessons: [
      {
        slug: 'groups',
        chapterId: 'ch01',
        title: '三类动词的识别法',
        subtitle: '五段（I类）、一段（II类）与不规则（III类）的判断顺序',
        verbIds: ['suru', 'taberu', 'kaku'],
        steps: [
          {
            tag: '全景',
            title: '日语动词只有三大类',
            paragraphs: [
              '初学日语变形时最怕规则混乱，其实所有日语动词都严格归属于三大阵营：<span class="inline-coral">不规则动词（III类）</span>、<span class="inline-jp">一段动词（II类）</span>和<span class="inline-jp">五段动词（I类）</span>。',
              '只要记住「先看特例，再看词尾」的三步漏斗，3 秒就能给任何动词定性。',
            ],
            note: {
              label: '记忆口诀',
              text: '所有日语动词原形（辞書形）一定以「う段」假名结尾（う・く・ぐ・す・つ・ぬ・ぶ・む・る）。',
            },
            activeLines: [1, 2],
            speakKey: 'dict',
            buildFormula: () => [
              f([['kw', 'STEP 1 '], ['plain', '是否为「する」或「来る」？'], ['com', '  → III类']]),
              f([['kw', 'STEP 2 '], ['plain', '词尾是「〜いる / 〜える」吗？'], ['com', '  → II类']]),
              f([['kw', 'STEP 3 '], ['plain', '其余所有う段结尾动词'], ['com', '  → I类']]),
            ],
            buildBreakdown: (v) => [
              { key: '当前示例', sub: v.meaningZh, value: `${v.kanji}（${v.reading}）` },
              { key: '所属分类', sub: v.rowLabel, value: groupTag(v), highlight: true },
            ],
            buildStage: () => ({
              mode: 'classify',
              badge: '动词三大分类漏斗',
              classify: {
                cards: [
                  { title: 'III类 · 不规则', example: 'する / 来る', reading: '仅此 2 个核心', rule: '整体特殊变化', active: true },
                  { title: 'II类 · 一段', example: '食べる / 見る', reading: 'い段/え段 + る', rule: '去る直接接', active: true },
                  { title: 'I类 · 五段', example: '書く / 待つ', reading: 'う段9个词尾', rule: '五十音移位', active: true },
                ],
                footer: '判断顺序：III类 → II类 → I类',
              },
            }),
          },
          {
            tag: 'III类',
            title: '第一步：先排除仅有的 2 个不规则动词',
            paragraphs: [
              '日语是不规则极少的语言！核心不规则动词只有两个：<span class="inline-coral">する（做）</span>和<span class="inline-coral">来る（来）</span>（以及「勉強する」这类「〜する」复合词）。',
              '把这两个记牢，剩下的全部走规则路线。',
            ],
            activeLines: [1],
            speakKey: 'dict',
            buildFormula: () => [
              f([['kw', 'STEP 1 '], ['val', 'する (サ変) / 来る (カ変)'], ['com', '  // 最高优先级判断']]),
              f([['kw', 'STEP 2 '], ['plain', '词尾是「〜いる / 〜える」吗？']]),
              f([['kw', 'STEP 3 '], ['plain', '其余所有う段结尾动词']]),
            ],
            buildBreakdown: () => [
              { key: 'サ变动词', sub: '含「勉強する」等复合词', value: 'する（し / さ / せ）', highlight: true },
              { key: 'カ变动词', sub: '汉字写作「来る」', value: '来る（く / き / こ）', highlight: true },
            ],
            buildStage: () => ({
              mode: 'classify',
              badge: '第 1 关：不规则动词',
              classify: {
                cards: [
                  { title: 'III类 · 不规则', example: 'する / 来る', reading: 'サ変 · カ変', rule: '优先识别', active: true },
                  { title: 'II类 · 一段', example: '食べる / 見る', reading: '待检查', rule: '下一步', active: false },
                  { title: 'I类 · 五段', example: '書く / 待つ', reading: '待检查', rule: '兜底分类', active: false },
                ],
              },
            }),
          },
          {
            tag: 'II类',
            title: '第二步：检查「い段 / え段 + る」',
            paragraphs: [
              '如果动词以<span class="inline-coral">る</span>结尾，再看「る」前面的那个假名：如果处于五十音的<span class="inline-jp">い段（i）</span>或<span class="inline-jp">え段（e）</span>，绝大多数就是<span class="inline-coral">一段动词</span>！',
              '例如：<span class="inline-jp">た・べ・る</span>（「べ」在え段）、<span class="inline-jp">み・る</span>（「み」在い段）。',
            ],
            note: {
              label: '注意',
              text: '少数形似一段的五段例外（如「帰る」「知る」），我们会在第 3 课专门拆解。',
            },
            activeLines: [2],
            speakKey: 'dict',
            buildFormula: () => [
              f([['kw', 'STEP 1 '], ['plain', '是否为「する」或「来る」？']]),
              f([['kw', 'STEP 2 '], ['val', '倒数第2音 ∈ {い段, え段} 且 尾音 = る'], ['com', '  → 一段']]),
              f([['kw', 'STEP 3 '], ['plain', '其余所有う段结尾动词']]),
            ],
            buildBreakdown: () => [
              { key: '上一段动词', sub: 'い段 + る', value: '見(mi)る・起き(ki)る', highlight: true },
              { key: '下一段动词', sub: 'え段 + る', value: '食べ(be)る・寝(ne)る', highlight: true },
            ],
            buildStage: () => ({
              mode: 'strip',
              badge: '结构拆解：食べる (ta-be-ru)',
              slots: [
                { label: '词头', value: 'た', highlight: 'dark', raised: true },
                { label: 'る前假名', value: 'べ (e段)', highlight: 'coral', raised: true, pin: '关键信号' },
                { label: '词尾', value: 'る', highlight: 'teal', raised: true, pin: '去掉即可变形' },
              ],
              arrow: { from: 1, to: 2, label: 'い/え段 + る = 一段' },
            }),
          },
          {
            tag: 'I类',
            title: '第三步：其余全部归入「五段动词」',
            paragraphs: [
              '只要词尾不是「る」（例如 <span class="inline-jp">書く・話す・待つ・読む・買う</span>），或者「る」前面是 あ/う/お段（例如 <span class="inline-jp">作る・終わる・乗る</span>），100% 是<span class="inline-coral">五段动词</span>！',
            ],
            activeLines: [3],
            speakKey: 'dict',
            buildFormula: () => [
              f([['kw', 'STEP 1 '], ['plain', '是否为「する」或「来る」？']]),
              f([['kw', 'STEP 2 '], ['plain', '词尾是「〜いる / 〜える」吗？']]),
              f([['kw', 'STEP 3 '], ['val', '非「る」结尾 或 あ/う/お段+る'], ['com', '  → 100% 五段']]),
            ],
            buildBreakdown: (v) => [
              { key: '例词', sub: v.reading, value: v.kanji },
              { key: '判定依据', sub: v.rowLabel, value: groupTag(v), highlight: true },
            ],
            buildStage: () => ({
              mode: 'classify',
              badge: '第 3 关：五段动词兜底',
              classify: {
                cards: [
                  { title: 'III类 · 不规则', example: 'する / 来る', reading: '已排除', rule: '2 个', active: false },
                  { title: 'II类 · 一段', example: '食べる / 見る', reading: 'い/え段 + る', rule: '去る接续', active: false },
                  { title: 'I类 · 五段', example: '書く / 作る / 買う', reading: '其余全部', rule: 'あいうえお五段滑动', active: true },
                ],
              },
            }),
          },
        ],
      },
      {
        slug: 'gojuon-rail',
        chapterId: 'ch01',
        title: '五十音与五段活用原理',
        subtitle: '为什么叫「五段」？理解あ・い・う・え・お滑轨',
        verbIds: ['kaku', 'hanasu', 'matsu', 'kau'],
        steps: [
          {
            tag: '命名由来',
            title: '词尾在五个元音段之间滑动',
            paragraphs: [
              '「五段动词」这个名字，源自它的词尾假名会在五十音同一行的<span class="inline-coral">あ・い・う・え・お</span>五个元音段之间来回切换。',
              '以<span class="inline-jp">書く（かく）</span>为例，它的词尾处于か行，因此它拥有 <span class="inline-jp">か・き・く・け・こ</span> 五个形态位！',
            ],
            activeLines: [1],
            speakKey: 'dict',
            buildFormula: (v) => {
              const r = rowForVerb(v);
              return [
                f([['kw', 'あ段 '], ['op', '→ '], ['val', `${v.stem}${r[0]}ない`], ['com', '  // 否定 (未然形)']]),
                f([['kw', 'い段 '], ['op', '→ '], ['val', `${v.stem}${r[1]}ます`], ['com', '  // 礼貌 (連用形)']]),
                f([['kw', 'う段 '], ['op', '→ '], ['val', `${v.stem}${r[2]}`], ['com', '  // 原形 (終止形)']]),
                f([['kw', 'え段 '], ['op', '→ '], ['val', `${v.stem}${r[3]}る / ば`], ['com', '  // 可能 / 假定']]),
                f([['kw', 'お段 '], ['op', '→ '], ['val', `${v.stem}${r[4]}う`], ['com', '  // 意向 (意志形)']]),
              ];
            },
            buildBreakdown: (v) => {
              const r = rowForVerb(v);
              return [
                { key: '词干', value: v.stem },
                { key: '所在五十音行', sub: v.rowLabel, value: r.join(' · '), highlight: true },
                { key: '原形落点', sub: '总是落在第 3 格', value: `${r[2]}（う段）` },
              ];
            },
            buildStage: (v) => ({
              mode: 'gojuon',
              badge: `${v.kanji} 的五段滑轨 (${v.rowLabel})`,
              gojuon: {
                rowKana: rowForVerb(v),
                stem: v.stem,
                activeVowel: 2,
                note: '原形永远停在正中央的「う段」',
              },
            }),
          },
          {
            tag: 'あ段',
            title: '向左滑到「あ段」：否定与被动/使役',
            paragraphs: [
              '需要接<span class="inline-coral">ない（否定）</span>、<span class="inline-jp">れる（被动）</span>、<span class="inline-jp">せる（使役）</span>时，词尾滑到最左侧的<span class="inline-coral">あ段</span>。',
              '特例提示：以「う」结尾的动词（如「買う」），あ段用的是<span class="inline-coral">わ</span>而不是「あ」，读作「買わない」。',
            ],
            activeLines: [1],
            speakKey: 'nai',
            buildFormula: (v) => {
              const r = rowForVerb(v);
              return [
                f([['kw', 'あ段 '], ['op', '→ '], ['val', `${v.stem}${r[0]}ない`], ['com', '  // 否定 (未然形)']]),
                f([['kw', 'い段 '], ['op', '→ '], ['plain', `${v.stem}${r[1]}ます`]]),
                f([['kw', 'う段 '], ['op', '→ '], ['plain', `${v.stem}${r[2]}`]]),
                f([['kw', 'え段 '], ['op', '→ '], ['plain', `${v.stem}${r[3]}る`]]),
                f([['kw', 'お段 '], ['op', '→ '], ['plain', `${v.stem}${r[4]}う`]]),
              ];
            },
            buildBreakdown: (v) => {
              const r = rowForVerb(v);
              return [
                { key: '移动方向', value: `${r[2]} → ${r[0]}` },
                { key: '否定形结果', sub: v.forms.nai.reading, value: v.forms.nai.text, highlight: true },
              ];
            },
            buildStage: (v) => ({
              mode: 'gojuon',
              badge: `滑向あ段：${v.forms.nai.text}`,
              gojuon: {
                rowKana: rowForVerb(v),
                stem: v.stem,
                activeVowel: 0,
                fromVowel: 2,
                suffix: 'ない',
                result: v.forms.nai.text,
              },
            }),
          },
          {
            tag: 'い段',
            title: '向左一格「い段」：礼貌体ます形',
            paragraphs: [
              '往左移一格来到<span class="inline-coral">い段</span>，接上「ます」就变成礼貌体，同时也是连接「〜たい（想做）」「〜ながら（一边…一边…）」的通用接口。',
            ],
            activeLines: [2],
            speakKey: 'masu',
            buildFormula: (v) => {
              const r = rowForVerb(v);
              return [
                f([['kw', 'あ段 '], ['op', '→ '], ['plain', `${v.stem}${r[0]}ない`]]),
                f([['kw', 'い段 '], ['op', '→ '], ['val', `${v.stem}${r[1]}ます`], ['com', '  // 礼貌体接口']]),
                f([['kw', 'う段 '], ['op', '→ '], ['plain', `${v.stem}${r[2]}`]]),
                f([['kw', 'え段 '], ['op', '→ '], ['plain', `${v.stem}${r[3]}る`]]),
                f([['kw', 'お段 '], ['op', '→ '], ['plain', `${v.stem}${r[4]}う`]]),
              ];
            },
            buildBreakdown: (v) => {
              const r = rowForVerb(v);
              return [
                { key: '移动方向', value: `${r[2]} → ${r[1]}` },
                { key: 'ます形结果', sub: v.forms.masu.reading, value: v.forms.masu.text, highlight: true },
              ];
            },
            buildStage: (v) => ({
              mode: 'gojuon',
              badge: `滑向い段：${v.forms.masu.text}`,
              gojuon: {
                rowKana: rowForVerb(v),
                stem: v.stem,
                activeVowel: 1,
                fromVowel: 2,
                suffix: 'ます',
                result: v.forms.masu.text,
              },
            }),
          },
          {
            tag: 'え・お段',
            title: '向右滑到「え段」「お段」：能力、假设与意志',
            paragraphs: [
              '向右移一格到<span class="inline-coral">え段</span>：接「る」表<span class="inline-jp">可能（能做）</span>，接「ば」表<span class="inline-jp">假定（如果）</span>，单独使用则是<span class="inline-jp">命令形</span>。',
              '再向右到<span class="inline-coral">お段</span>加「う」，就变成表示邀请或打算的<span class="inline-jp">意向形</span>。',
            ],
            activeLines: [4, 5],
            speakKey: 'volitional',
            buildFormula: (v) => {
              const r = rowForVerb(v);
              return [
                f([['kw', 'あ段 '], ['op', '→ '], ['plain', `${v.stem}${r[0]}ない`]]),
                f([['kw', 'い段 '], ['op', '→ '], ['plain', `${v.stem}${r[1]}ます`]]),
                f([['kw', 'う段 '], ['op', '→ '], ['plain', `${v.stem}${r[2]}`]]),
                f([['kw', 'え段 '], ['op', '→ '], ['val', `${v.stem}${r[3]}る / ば`], ['com', '  // 可能 / 假定']]),
                f([['kw', 'お段 '], ['op', '→ '], ['val', `${v.stem}${r[4]}う`], ['com', '  // 意向 (吧)']]),
              ];
            },
            buildBreakdown: (v) => [
              { key: 'え段 · 可能形', sub: v.forms.potential.reading, value: v.forms.potential.text },
              { key: 'お段 · 意向形', sub: v.forms.volitional.reading, value: v.forms.volitional.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'gojuon',
              badge: `滑向お段：${v.forms.volitional.text}`,
              gojuon: {
                rowKana: rowForVerb(v),
                stem: v.stem,
                activeVowel: 4,
                fromVowel: 2,
                suffix: 'う',
                result: v.forms.volitional.text,
              },
            }),
          },
        ],
      },
      {
        slug: 'ru-traps',
        chapterId: 'ch01',
        title: '容易混淆的「る」动词',
        subtitle: '为什么「帰る」「知る」长得像一段，却是五段？',
        verbIds: ['kaeru', 'taberu'],
        steps: [
          {
            tag: '陷阱识别',
            title: '长着一段的脸，却按五段规则变',
            paragraphs: [
              '前面学过「い段/え段 + る」通常是一段动词，但有少量高频日常动词虽然满足这个外形，却实际上是<span class="inline-coral">五段动词</span>！',
              '比如<span class="inline-jp">帰る（かえる · 回去）</span>，它的「え」确实在え段，但它的ます形是<span class="inline-coral">帰ります</span>，而不是「帰ます」！',
            ],
            activeLines: [1, 2],
            speakKey: 'masu',
            buildFormula: () => [
              f([['kw', '一段外观 '], ['plain', '帰(かえ)る  ← 「え」在え段']]),
              f([['kw', '实际分类 '], ['val', '五段动词 (ら行)'], ['com', '  // 例外！']]),
              f([['kw', 'ます形   '], ['op', '← '], ['val', '帰ります'], ['com', '  // 保留「り」']]),
              f([['kw', 'て形     '], ['op', '← '], ['val', '帰って'], ['com', '  // 触发促音便']]),
            ],
            buildBreakdown: (v) => [
              { key: '示例动词', sub: v.reading, value: v.kanji },
              { key: '真实分类', value: groupTag(v), highlight: true },
              { key: 'ます形对比', sub: '观察「り」是否保留', value: v.forms.masu.text },
              { key: 'て形对比', value: v.forms.te.text },
            ],
            buildStage: () => ({
              mode: 'matrix',
              badge: '外形对比：帰る vs 食べる',
              matrix: {
                title: '同为「え段 + る」，变化截然不同',
                tiles: [
                  { endings: '帰る (五段)', target: '帰ります', example: '帰って · 帰らない', active: true, tag: '陷阱例外' },
                  { endings: '食べる (一段)', target: '食べます', example: '食べて · 食べない', active: false, tag: '标准一段' },
                  { endings: '切る (五段)', target: '切ります', example: '切って · 切らない', active: true, tag: '陷阱例外' },
                  { endings: '着る (一段)', target: '着ます', example: '着て · 着ない', active: false, tag: '标准一段' },
                ],
              },
            }),
          },
          {
            tag: '高频清单',
            title: '必背的 7 个「假一段」五段动词',
            paragraphs: [
              '初级阶段最常遇到的例外其实就这几个，建议连同它们的「て形 / ない形」一起形成肌肉记忆：',
              '<span class="inline-coral">帰る</span>（回去）、<span class="inline-coral">走る</span>（跑）、<span class="inline-coral">知る</span>（知道）、<span class="inline-coral">入る</span>（进入）、<span class="inline-coral">切る</span>（切）、<span class="inline-coral">要る</span>（需要）、<span class="inline-coral">しゃべる</span>（聊天）。',
            ],
            note: {
              label: '快速区分技巧',
              text: '听歌或看例句时只要记住它的「ない形」或「ます形」（如知らない、走ります），就不会再分错！',
            },
            activeLines: [3, 4],
            speakKey: 'te',
            buildFormula: () => [
              f([['kw', '帰る '], ['op', '→ '], ['val', '帰ります / 帰らない / 帰って']]),
              f([['kw', '走る '], ['op', '→ '], ['val', '走ります / 走らない / 走って']]),
              f([['kw', '知る '], ['op', '→ '], ['val', '知ります / 知らない / 知って']]),
              f([['kw', '入る '], ['op', '→ '], ['val', '入ります / 入らない / 入って']]),
            ],
            buildBreakdown: () => [
              { key: '核心特征', value: '全按「ら行五段」变', highlight: true },
              { key: '口诀记忆', value: '归跑知入切需要' },
            ],
            buildStage: () => ({
              mode: 'matrix',
              badge: '高频假一段 · 全按五段变形',
              matrix: {
                title: '必背 4 大高频例外（ます形均带「り」）',
                tiles: [
                  { endings: '帰る (かえる)', target: '帰って', example: '帰らない', active: true, tag: '回去' },
                  { endings: '走る (はしる)', target: '走って', example: '走らない', active: true, tag: '奔跑' },
                  { endings: '知る (しる)', target: '知って', example: '知らない', active: true, tag: '知道' },
                  { endings: '切る (きる)', target: '切って', example: '切らない', active: true, tag: '切/剪' },
                ],
              },
            }),
          },
        ],
      },
    ],
  },
  {
    id: 'ch02',
    number: '02',
    title: '基础礼貌与否定',
    lessons: [
      {
        slug: 'masu',
        chapterId: 'ch02',
        title: 'ます形（礼貌体 / 連用形）',
        subtitle: '五段移至い段 + ます，一段去る + ます',
        verbIds: ['kaku', 'matsu', 'taberu', 'suru', 'kuru'],
        steps: godanShiftSteps({
          formKey: 'masu',
          formName: 'ます形',
          targetVowel: 1,
          targetVowelName: 'い段',
          suffix: 'ます',
          tag: 'い段移位',
          explainRule: (v, targetKana) =>
            v.group === 'godan'
              ? [`${v.ending}→${targetKana} 再接 ます`]
              : ['去掉「る」直接接 ます'],
          noteText: '「ます」前面连着的这个形式叫「ます形词干（連用形）」，以后接「〜たい（想）」「〜やすい（容易）」全都用它！',
        }),
      },
      {
        slug: 'nai',
        chapterId: 'ch02',
        title: 'ない形（简体否定 / 未然形）',
        subtitle: '五段移至あ段 + ない（注意「う → わ」陷阱）',
        verbIds: ['kaku', 'kau', 'taberu', 'suru', 'kuru'],
        steps: godanShiftSteps({
          formKey: 'nai',
          formName: 'ない形',
          targetVowel: 0,
          targetVowelName: 'あ段',
          suffix: 'ない',
          tag: 'あ段移位',
          explainRule: (v, targetKana) =>
            v.group === 'godan'
              ? [`${v.ending}→${targetKana} 再接 ない`]
              : ['去掉「る」或特殊变化 + ない'],
          noteText: '特别注意「買う・会う・言う」等以「う」结尾的五段动词：あ段不是「あ」，而是「わ」（買わない），这是历史上わ行残留下来的读音！',
        }),
      },
      {
        slug: 'ta-past',
        chapterId: 'ch02',
        title: '过去与过去否定（た形・なかった）',
        subtitle: '掌握了「て形」和「ない形」，过去式只需一步替换',
        verbIds: ['kaku', 'yomu', 'taberu', 'kuru'],
        steps: [
          {
            tag: '过去肯定',
            title: '「た形」与「て形」完全共用音便规则',
            paragraphs: [
              '好消息：日语动词的简体过去式<span class="inline-coral">た形</span>，不需要重新背规则！',
              '你只需要把「て形」末尾的 <span class="inline-jp">て</span> 换成 <span class="inline-coral">た</span>，把浊音 <span class="inline-jp">で</span> 换成 <span class="inline-coral">だ</span> 即可。',
            ],
            activeLines: [1, 2],
            speakKey: 'ta',
            buildFormula: (v) => [
              f([['kw', 'て形  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
              f([['kw', '替换  '], ['op', '← '], ['plain', 'て → た  /  で → だ']]),
              f([['kw', 'た形  '], ['op', '← '], ['val', v.forms.ta.text], ['com', `  // ${v.forms.ta.reading}`]]),
              f([['kw', 'ない形'], ['op', '← '], ['plain', v.forms.nai.text]]),
              f([['kw', '过去否'], ['op', '← '], ['val', v.forms.nakatta.text], ['com', '  // い → かった']]),
            ],
            buildBreakdown: (v) => [
              { key: 'て形基础', value: v.forms.te.text },
              { key: '替换规则', value: v.forms.te.text.endsWith('で') ? 'で → だ' : 'て → た' },
              { key: 'た形结果', sub: v.forms.ta.reading, value: v.forms.ta.text, highlight: true },
            ],
            buildStage: (v) => {
              const te = v.forms.te.text;
              const ta = v.forms.ta.text;
              return {
                mode: 'strip',
                badge: `て → た 平行替换`,
                slots: [
                  { label: 'て形', value: te, highlight: 'dark', raised: true, pin: `尾音 ${te.slice(-1)}` },
                  { label: 'た形 (过去)', value: ta, highlight: 'coral', raised: true, pin: `尾音 ${ta.slice(-1)}` },
                ],
                arrow: { from: 0, to: 1, label: te.endsWith('で') ? 'で → だ' : 'て → た' },
              };
            },
          },
          {
            tag: '过去否定',
            title: '「なかった」：按い形容词规律变化',
            paragraphs: [
              '在日语语法中，<span class="inline-jp">ない</span>本身遵循「い形容词」的变形规律。',
              '因此把「ない形」末尾的 <span class="inline-jp">い</span> 换成 <span class="inline-coral">かった</span>，就得到表示「当时没有做…」的<span class="inline-coral">なかった形</span>。',
            ],
            note: {
              label: '礼貌体过去',
              text: '礼貌体同样简单：〜ます → 〜ました（过去），〜ません → 〜ませんでした（过去否定）。',
            },
            activeLines: [4, 5],
            speakKey: 'nakatta',
            buildFormula: (v) => [
              f([['kw', 'て形  '], ['op', '← '], ['plain', v.forms.te.text]]),
              f([['kw', '替换  '], ['op', '← '], ['plain', 'て → た  /  で → だ']]),
              f([['kw', 'た形  '], ['op', '← '], ['plain', v.forms.ta.text]]),
              f([['kw', 'ない形'], ['op', '← '], ['val', v.forms.nai.text]]),
              f([['kw', '过去否'], ['op', '← '], ['val', v.forms.nakatta.text], ['com', '  // ない → なかった']]),
            ],
            buildBreakdown: (v) => [
              { key: 'ない形', value: v.forms.nai.text },
              { key: 'い → かった', value: 'ない → なかった' },
              { key: '过去否定', sub: v.forms.nakatta.reading, value: v.forms.nakatta.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `ない → なかった`,
              slots: [
                { label: '简体否定', value: v.forms.nai.text, highlight: 'dark', raised: true },
                { label: '去掉「い」', value: v.forms.nai.text.slice(0, -1), highlight: 'none', raised: true },
                { label: '过去否定', value: v.forms.nakatta.text, highlight: 'coral', raised: true, pin: '+ かった' },
              ],
              arrow: { from: 0, to: 2, label: 'い → かった' },
            }),
          },
        ],
      },
    ],
  },
  {
    id: 'ch03',
    number: '03',
    title: 'て形与音便规则',
    lessons: [
      {
        slug: 'te-ichidan',
        chapterId: 'ch03',
        title: '一段与サ・カ变动词的「て形」',
        subtitle: '没有音便烦恼：去掉「る」直接加「て」',
        verbIds: ['taberu', 'miru', 'suru', 'kuru'],
        steps: [
          {
            tag: '直接接续',
            title: '一段动词：最简单的去「る」加「て」',
            paragraphs: [
              '在学习复杂的五段音便之前，先享受一段动词的福利：只要去掉原形末尾的<span class="inline-jp">る</span>，直接拼上<span class="inline-coral">て</span>就行。',
              '两个不规则动词也非常短：<span class="inline-jp">する → して</span>，<span class="inline-jp">来る → きて</span>（注意「来」读作 き）。',
            ],
            activeLines: [1, 2, 3],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // ${v.rowLabel}`]]),
              f([['kw', '词干  '], ['op', '← '], ['plain', v.group === 'irregular' ? (v.kanji === 'する' ? 'し' : 'き') : v.stem]]),
              f([['kw', '接て  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '动词分类', value: groupTag(v) },
              { key: 'て形结果', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `一段 / 不规则 · て形拼装`,
              slots: [
                {
                  label: '词干 / 变化基',
                  value: v.kanji === 'する' ? 'し' : v.kanji === '来る' ? 'き(来)' : v.stem,
                  highlight: 'dark',
                  raised: true,
                },
                { label: 'て形后缀', value: 'て', highlight: 'teal', raised: true },
                { label: '结果', value: v.forms.te.text, highlight: 'coral', raised: true, pin: v.forms.te.reading },
              ],
              arrow: { from: 0, to: 2, label: '直接拼接' },
            }),
          },
          {
            tag: '用途预览',
            title: '为什么「て形」是日语核心枢纽？',
            paragraphs: [
              '学会「て形」后，几十个高频句型立刻解锁：<span class="inline-coral">〜ている</span>（正在进行/状态）、<span class="inline-coral">〜てください</span>（请做）、<span class="inline-coral">〜てもいい</span>（可以做）。',
            ],
            activeLines: [3],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', 'て形  '], ['op', '← '], ['val', v.forms.te.text]]),
              f([['kw', '进行  '], ['op', '← '], ['plain', `${v.forms.te.text}いる`], ['com', '  // 正在…']]),
              f([['kw', '请求  '], ['op', '← '], ['plain', `${v.forms.te.text}ください`], ['com', '  // 请…']]),
            ],
            buildBreakdown: (v) => [
              { key: '进行体', value: `${v.forms.te.text}いる` },
              { key: '礼貌请求', value: `${v.forms.te.text}ください`, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `て形句型扩展`,
              slots: [
                { label: 'て形核心', value: v.forms.te.text, highlight: 'coral', raised: true },
                { label: '+ いる', value: `${v.forms.te.text}いる`, highlight: 'dark', raised: true, pin: '正在/状态' },
                { label: '+ ください', value: `${v.forms.te.text}ください`, highlight: 'teal', raised: true, pin: '请…' },
              ],
            }),
          },
        ],
      },
      {
        slug: 'te-sokuon',
        chapterId: 'ch03',
        title: '五段音便①：促音便（う・つ・る → って）',
        subtitle: '词尾是 う・つ・る 时，统统变成小「っ」+ て',
        verbIds: ['kau', 'matsu', 'kaeru'],
        steps: [
          {
            tag: '音便原理',
            title: '为什么会发生「音便」？',
            paragraphs: [
              '古日语中「書きて」「待ちて」「買いて」直接连接「て」时，发音连读起来很拗口。经过几百年口语演变，日本人把中间的辅音磨平了，这就是<span class="inline-coral">音便（おんびん）</span>。',
              '当五段动词以<span class="inline-coral">う・つ・る</span>结尾时，统统发生<span class="inline-jp">促音便</span>：词尾脱落，变成停顿一拍的小<span class="inline-coral">っ</span>，再接<span class="inline-jp">て</span>。',
            ],
            activeLines: [1, 2],
            speakKey: 'dict',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // 词尾「${v.ending}」∈ {う,つ,る}`]]),
              f([['kw', '脱落  '], ['op', '← '], ['plain', v.stem], ['op', ' + '], ['val', `[${v.ending} ✕]`]]),
              f([['kw', '促音便'], ['op', '← '], ['plain', v.stem], ['op', ' + '], ['val', 'っ']]),
              f([['kw', '接て  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '原形词尾', value: v.ending },
              { key: '所属音便组', value: 'う・つ・る → って', highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'matrix',
              badge: '促音便三兄弟：う・つ・る',
              matrix: {
                title: '只要词尾是 う / つ / る，结果一律是「って」',
                tiles: [
                  { endings: '〜う', target: 'って', example: '買う → 買って', active: v.ending === 'う', tag: '促音便' },
                  { endings: '〜つ', target: 'って', example: '待つ → 待って', active: v.ending === 'つ', tag: '促音便' },
                  { endings: '〜る', target: 'って', example: '帰る → 帰って', active: v.ending === 'る', tag: '促音便' },
                  { endings: '记住口诀', target: 'うつる → って', example: '停顿一小拍！', active: true },
                ],
              },
            }),
          },
          {
            tag: '词尾脱落',
            title: '把「う / つ / る」换成促音「っ」',
            paragraphs: [
              '现在看积木动画：词干<span class="inline-jp">保持不动</span>，原本的词尾积木<span class="inline-coral">（う/つ/る）</span>弹出，由小促音<span class="inline-coral">「っ」</span>替补进来。',
            ],
            activeLines: [2, 3],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['plain', v.kanji]]),
              f([['kw', '脱落  '], ['op', '← '], ['plain', v.stem], ['op', ' + '], ['val', `[${v.ending} → っ]`]]),
              f([['kw', '促音便'], ['op', '← '], ['val', `${v.stem}っ`], ['com', '  // 蓄力停顿半拍']]),
              f([['kw', '接て  '], ['op', '← '], ['plain', v.forms.te.text]]),
            ],
            buildBreakdown: (v) => [
              { key: '词干', value: v.stem },
              { key: '词尾替换', value: `${v.ending} → っ`, highlight: true },
              { key: '中间态', value: `${v.stem}っ` },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `词尾变形：${v.ending} → っ`,
              slots: [
                { label: '词干', value: v.stem, highlight: 'dark', raised: true },
                { label: '原词尾', value: v.ending, highlight: 'none', raised: false, pin: '脱落' },
                { label: '促音便', value: 'っ', highlight: 'coral', raised: true, pin: '替补' },
                { label: '准备接て', value: 'て', highlight: 'none', raised: false },
              ],
              arrow: { from: 1, to: 2, label: '变促音っ' },
            }),
          },
          {
            tag: '完成拼合',
            title: '拼上「て」，完成促音便',
            paragraphs: [
              '最后把<span class="inline-coral">て</span>（若为过去式则为<span class="inline-jp">た</span>）接在「っ」后面。读的时候要在「っ」的位置轻轻憋住气流停顿一拍。',
            ],
            note: {
              label: '发音节奏',
              text: '例如「まって」是 3 拍：ま - っ - て，中间停顿的那一拍不能省！',
            },
            activeLines: [4],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['plain', v.kanji]]),
              f([['kw', '脱落  '], ['op', '← '], ['plain', `${v.stem} + [${v.ending}]`]]),
              f([['kw', '促音便'], ['op', '← '], ['plain', `${v.stem} + っ`]]),
              f([['kw', '接て  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '原形', value: `${v.kanji}（${v.reading}）` },
              { key: '促音便规则', value: `${v.ending} → って` },
              { key: 'て形完成', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `结果：${v.forms.te.text}`,
              slots: [
                { label: '词干', value: v.stem, highlight: 'dark', raised: true },
                { label: '促音', value: 'っ', highlight: 'coral', raised: true },
                { label: '后缀', value: 'て', highlight: 'teal', raised: true },
                { label: 'て形', value: v.forms.te.text, highlight: 'coral', raised: true, pin: v.forms.te.reading },
              ],
              arrow: { from: 0, to: 3, label: 'って' },
            }),
          },
        ],
      },
      {
        slug: 'te-hatsuon',
        chapterId: 'ch03',
        title: '五段音便②：拨音便（む・ぶ・ぬ → んで）',
        subtitle: '鼻音「ん」触发浊化：接的不是「て」，而是「で」！',
        verbIds: ['yomu', 'asobu', 'shinu'],
        steps: [
          {
            tag: '拨音便',
            title: 'む・ぶ・ぬ 结尾 → 变成鼻音「ん」',
            paragraphs: [
              '当五段动词以<span class="inline-coral">む・ぶ・ぬ</span>（带有鼻音或浊音色彩的词尾）结尾时，词尾变成拨音<span class="inline-coral">ん</span>。',
              '更重要的是：受鼻音「ん」的影响，后面的「て」也会跟着<span class="inline-coral">浊化为「で」</span>！',
            ],
            note: {
              label: '唯一特产',
              text: '日语现代标准语中，以「ぬ」结尾的五段动词全语言只有「死ぬ（しぬ）」这 1 个词！',
            },
            activeLines: [1, 2, 3],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // 词尾「${v.ending}」∈ {む,ぶ,ぬ}`]]),
              f([['kw', '拨音便'], ['op', '← '], ['plain', v.stem], ['op', ' + '], ['val', `${v.ending} → ん`]]),
              f([['kw', '连浊  '], ['op', '← '], ['val', 'て → で'], ['com', '  // 鼻音后必须浊化！']]),
              f([['kw', '完成  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '原形词尾', value: v.ending },
              { key: '拨音变化', value: `${v.ending} → ん` },
              { key: '后缀浊化', value: 'て → で（だ）', highlight: true },
              { key: 'て形结果', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'matrix',
              badge: '拨音便三兄弟：む・ぶ・ぬ → んで',
              matrix: {
                title: '记住「ん」后面是浊音「で」（过去式则是「だ」）',
                tiles: [
                  { endings: '〜む', target: 'んで', example: '読む → 読んで', active: v.ending === 'む', tag: '拨音便' },
                  { endings: '〜ぶ', target: 'んで', example: '遊ぶ → 遊んで', active: v.ending === 'ぶ', tag: '拨音便' },
                  { endings: '〜ぬ', target: 'んで', example: '死ぬ → 死んで', active: v.ending === 'ぬ', tag: '唯一词汇' },
                  { endings: 'た形同理', target: 'んだ', example: '読んだ・遊んだ', active: true, tag: '浊音だ' },
                ],
              },
            }),
          },
          {
            tag: '拼装过程',
            title: '词干 + 「ん」 + 「で」',
            paragraphs: [
              '看看积木的拼装过程：词尾被替换为鼻音<span class="inline-coral">ん</span>，紧接着吸附浊音积木<span class="inline-coral">で</span>。',
              '千万不要读成「よんて」，一定是柔滑的「よんで」！',
            ],
            activeLines: [2, 3, 4],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['plain', v.kanji]]),
              f([['kw', '拨音便'], ['op', '← '], ['val', `${v.stem}ん`]]),
              f([['kw', '连浊  '], ['op', '← '], ['val', 'て ⇒ で']]),
              f([['kw', '完成  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '词干', value: v.stem },
              { key: '拨音 + 浊化', value: 'ん + で' },
              { key: '最终结果', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `拨音便拼装：${v.forms.te.text}`,
              slots: [
                { label: '词干', value: v.stem, highlight: 'dark', raised: true },
                { label: '拨音便', value: 'ん', highlight: 'coral', raised: true, pin: `${v.ending}→ん` },
                { label: '浊化后缀', value: 'で', highlight: 'teal', raised: true, pin: 'て浊化' },
                { label: '完成', value: v.forms.te.text, highlight: 'coral', raised: true, pin: v.forms.te.reading },
              ],
              arrow: { from: 1, to: 2, label: '触发浊化' },
            }),
          },
        ],
      },
      {
        slug: 'te-ionbin',
        chapterId: 'ch03',
        title: '五段音便③：い音便与「行く」例外',
        subtitle: 'く → いて / ぐ → いで / す → して，外加唯一的例外「行く」',
        verbIds: ['kaku', 'oyogu', 'hanasu', 'iku'],
        steps: [
          {
            tag: 'い音便',
            title: 'く / ぐ 结尾：去掉辅音变「い」',
            paragraphs: [
              '当五段动词以<span class="inline-coral">く</span>结尾（如 書く），变て形时 k 音脱落，只剩元音<span class="inline-coral">い</span>，变成<span class="inline-coral">いて</span>。',
              '如果原形是带浊音的<span class="inline-coral">ぐ</span>（如 泳ぐ），浊音的记忆会延续到后面，变成<span class="inline-coral">いで</span>！',
            ],
            activeLines: [1, 2],
            speakKey: 'te',
            buildFormula: (v) => {
              if (v.id === 'iku') {
                return [
                  f([['kw', '警告  '], ['op', '← '], ['val', '行く (いく)'], ['com', '  // 唯一不走いて的く结尾词！']]),
                  f([['kw', '例外  '], ['op', '← '], ['val', 'く → っ'], ['com', '  // 特例促音便']]),
                  f([['kw', '完成  '], ['op', '← '], ['val', '行って (いって)'], ['com', '  // 绝不是「いいて」']]),
                ];
              }
              if (v.ending === 'す') {
                return [
                  f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', '  // さ行五段']]),
                  f([['kw', '规则  '], ['op', '← '], ['val', 'す → し'], ['com', '  // 无音便，直接变い段']]),
                  f([['kw', '完成  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
                ];
              }
              return [
                f([['kw', '原形  '], ['op', '← '], ['val', v.kanji], ['com', `  // 词尾「${v.ending}」`]]),
                f([['kw', 'い音便'], ['op', '← '], ['val', `${v.ending} → い`], ['com', v.ending === 'ぐ' ? '  // 浊音传导 → で' : '  // 清音 → て']]),
                f([['kw', '完成  '], ['op', '← '], ['val', v.forms.te.text], ['com', `  // ${v.forms.te.reading}`]]),
              ];
            },
            buildBreakdown: (v) => [
              { key: '原形', value: `${v.kanji}（${v.reading}）` },
              {
                key: '变化规则',
                value: v.id === 'iku' ? '特例：く → って' : v.ending === 'ぐ' ? 'ぐ → いで' : v.ending === 'す' ? 'す → して' : 'く → いて',
                highlight: true,
              },
              { key: 'て形结果', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'matrix',
              badge: 'い音便・す行・例外「行く」总览',
              matrix: {
                title: '点击上方动词，观察对应卡片高亮变化',
                tiles: [
                  { endings: '〜く (一般)', target: 'いて', example: '書く → 書いて', active: v.id === 'kaku', tag: 'い音便' },
                  { endings: '〜ぐ (浊音)', target: 'いで', example: '泳ぐ → 泳いで', active: v.id === 'oyogu', tag: '浊音传导' },
                  { endings: '〜す (无音便)', target: 'して', example: '話す → 話して', active: v.id === 'hanasu', tag: 'い段+て' },
                  { endings: '行く (唯一例外)', target: '行って', example: 'いく → いって', active: v.id === 'iku', tag: '特例促音' },
                ],
              },
            }),
          },
          {
            tag: '特例警示',
            title: '「行く → 行って」是全日语唯一例外',
            paragraphs: [
              '按理说「行く（いく）」以く结尾，应该变成「いいて」；但因为「いいて」太难发音，历史演变成了促音便<span class="inline-coral">行って（いって）</span>！',
              '而「話す」这类<span class="inline-jp">す</span>结尾动词则根本不发生音便，老老实实变成い段「し」再加「て」（<span class="inline-jp">話して</span>）。',
            ],
            activeLines: [1, 2, 3],
            speakKey: 'te',
            buildFormula: (v) => [
              f([['kw', 'く  '], ['op', '→ '], ['plain', '書いて'], ['com', '  // い音便']]),
              f([['kw', 'ぐ  '], ['op', '→ '], ['plain', '泳いで'], ['com', '  // い音便 + 浊音']]),
              f([['kw', 'す  '], ['op', '→ '], ['plain', '話して'], ['com', '  // 变い段']]),
              f([['kw', '行く'], ['op', '→ '], ['val', '行って'], ['com', `  // 当前示例：${v.forms.te.text}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '当前示例', value: v.kanji },
              { key: '最终て形', sub: v.forms.te.reading, value: v.forms.te.text, highlight: true },
              { key: '对应た形', sub: v.forms.ta.reading, value: v.forms.ta.text },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `${v.kanji} → ${v.forms.te.text}`,
              slots: [
                { label: '词干', value: v.stem, highlight: 'dark', raised: true },
                {
                  label: '变化部',
                  value: v.forms.te.text.slice(v.stem.length, -1) || 'し',
                  highlight: 'coral',
                  raised: true,
                  pin: v.id === 'iku' ? '特例促音!' : '音便结果',
                },
                {
                  label: '尾音',
                  value: v.forms.te.text.slice(-1),
                  highlight: 'teal',
                  raised: true,
                },
                { label: '完整て形', value: v.forms.te.text, highlight: 'coral', raised: true, pin: v.forms.te.reading },
              ],
              arrow: { from: 0, to: 3, label: v.forms.te.reading },
            }),
          },
        ],
      },
    ],
  },
  {
    id: 'ch04',
    number: '04',
    title: '能力・意向・条件',
    lessons: [
      {
        slug: 'potential',
        chapterId: 'ch04',
        title: '可能形（能够做某事）',
        subtitle: '五段移至「え段 + る」，一段加「られる」',
        verbIds: ['kaku', 'oyogu', 'taberu', 'suru', 'kuru'],
        steps: [
          ...godanShiftSteps({
            formKey: 'potential',
            formName: '可能形',
            targetVowel: 3,
            targetVowelName: 'え段',
            suffix: 'る',
            tag: 'え段移位',
            explainRule: (v, targetKana) =>
              v.group === 'godan'
                ? [`${v.ending}→${targetKana} 再加 る`]
                : ['一段动词加 られる'],
            noteText: '「する」的可能形不是「しられる」，而是完全变成另一个词「できる（能够）」！另外一段动词在现代口语中常省略「ら」说成「食べれる（ら抜き言葉）」，但考试和正式场合请务必用「食べられる」。',
          }),
        ],
      },
      {
        slug: 'volitional',
        chapterId: 'ch04',
        title: '意向形（〜しよう / 一起…吧）',
        subtitle: '「〜ましょう」的简体形式：五段お段 + う，一段 + よう',
        verbIds: ['kaku', 'matsu', 'taberu', 'suru', 'kuru'],
        steps: godanShiftSteps({
          formKey: 'volitional',
          formName: '意向形',
          targetVowel: 4,
          targetVowelName: 'お段',
          suffix: 'う',
          tag: 'お段移位',
          explainRule: (v, targetKana) =>
            v.group === 'godan'
              ? [`${v.ending}→${targetKana} 再加 う`]
              : ['一段去る + よう'],
          noteText: '注意发音！例如「書こう（かこう）」结尾的「う」不是单读 u，而是把前面的「こ」拉长成两拍长音「かこー」。',
        }),
      },
      {
        slug: 'conditional-ba',
        chapterId: 'ch04',
        title: '假定形「ば形」与命令形',
        subtitle: '一举掌握え段的两大实用变形：如果(ば) 与 命令',
        verbIds: ['kaku', 'hanasu', 'taberu', 'kuru'],
        steps: [
          {
            tag: '仮定形',
            title: '假定形「ば形」：如果做…的话',
            paragraphs: [
              '想表达「只要……就……」或「如果……的话」，无论是五段还是二段，统一让词尾变化到<span class="inline-coral">え段</span>再接<span class="inline-coral">ば</span>！',
              '五段：<span class="inline-jp">書く → 書けば</span>；一段：<span class="inline-jp">食べる → 食べれば</span>（去る加「れば」）。',
            ],
            activeLines: [1, 2, 3],
            speakKey: 'ba',
            buildFormula: (v) => {
              const r = rowForVerb(v);
              return [
                f([['kw', '原形  '], ['op', '← '], ['val', v.kanji]]),
                f([
                  ['kw', 'え段  '],
                  ['op', '← '],
                  ['val', v.group === 'godan' ? `${v.stem}${r[3]}` : `${v.stem}れ`],
                  ['com', v.group === 'godan' ? '  // 五段移至え段' : '  // 一段/不规则加「れ」'],
                ]),
                f([['kw', '接ば  '], ['op', '← '], ['val', v.forms.ba.text], ['com', `  // ${v.forms.ba.reading}`]]),
                f([['kw', '命令  '], ['op', '← '], ['plain', v.forms.imperative.text], ['com', '  // 去掉「ば」或改「ろ」']]),
              ];
            },
            buildBreakdown: (v) => [
              { key: '动词分类', value: groupTag(v) },
              { key: 'ば形 (如果…)', sub: v.forms.ba.reading, value: v.forms.ba.text, highlight: true },
              { key: '命令形', sub: v.forms.imperative.reading, value: v.forms.imperative.text },
            ],
            buildStage: (v) => {
              if (v.group === 'godan') {
                return {
                  mode: 'gojuon',
                  badge: `え段假定：${v.forms.ba.text}`,
                  gojuon: {
                    rowKana: rowForVerb(v),
                    stem: v.stem,
                    activeVowel: 3,
                    fromVowel: 2,
                    suffix: 'ば',
                    result: v.forms.ba.text,
                  },
                };
              }
              return {
                mode: 'strip',
                badge: `假定形：${v.forms.ba.text}`,
                slots: [
                  { label: '词干', value: v.stem || v.kanji.slice(0, 1), highlight: 'dark', raised: true },
                  { label: '后缀', value: 'れば', highlight: 'teal', raised: true },
                  { label: 'ば形', value: v.forms.ba.text, highlight: 'coral', raised: true, pin: v.forms.ba.reading },
                ],
                arrow: { from: 0, to: 2, label: '+ れば' },
              };
            },
          },
          {
            tag: '命令・禁止',
            title: '命令形与禁止形（〜な）',
            paragraphs: [
              '五段动词的命令形非常简单，直接停在<span class="inline-coral">え段</span>不加任何后缀（如 <span class="inline-jp">書け！</span> 写！）；一段动词则是去る加<span class="inline-coral">ろ</span>（<span class="inline-jp">食べろ！</span>）。',
              '而表示「不准做…」的禁止形更统一：任何动词都直接用<span class="inline-coral">原形 + な</span>（<span class="inline-jp">書くな / 食べるな</span>）。',
            ],
            note: {
              label: '礼貌提醒',
              text: '直接命令形语气极强，日常中多用于紧急警示（止まれ！）或动漫台词，平时请求请用「〜てください」。',
            },
            activeLines: [4],
            speakKey: 'imperative',
            buildFormula: (v) => [
              f([['kw', '原形  '], ['op', '← '], ['plain', v.kanji]]),
              f([['kw', '命令形'], ['op', '← '], ['val', v.forms.imperative.text], ['com', `  // ${v.forms.imperative.reading}`]]),
              f([['kw', '禁止形'], ['op', '← '], ['val', v.forms.prohibitive.text], ['com', '  // 原形直接 + な']]),
            ],
            buildBreakdown: (v) => [
              { key: '命令形', sub: v.forms.imperative.reading, value: v.forms.imperative.text, highlight: true },
              { key: '禁止形', sub: v.forms.prohibitive.reading, value: v.forms.prohibitive.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `命令 vs 禁止`,
              slots: [
                { label: '命令形', value: v.forms.imperative.text, highlight: 'coral', raised: true, pin: '快做！' },
                { label: '原形 + な', value: v.forms.prohibitive.text, highlight: 'dark', raised: true, pin: '不准做！' },
              ],
            }),
          },
        ],
      },
    ],
  },
  {
    id: 'ch05',
    number: '05',
    title: '语态变化：被动与使役',
    lessons: [
      {
        slug: 'passive',
        chapterId: 'ch05',
        title: '被动形（受け身：れる・られる）',
        subtitle: '五段「あ段 + れる」，一段「去る + られる」',
        verbIds: ['kaku', 'kau', 'taberu', 'suru', 'kuru'],
        steps: godanShiftSteps({
          formKey: 'passive',
          formName: '被动形',
          targetVowel: 0,
          targetVowelName: 'あ段',
          suffix: 'れる',
          tag: 'あ段 + れる',
          explainRule: (v, targetKana) =>
            v.group === 'godan'
              ? [`${v.ending}→${targetKana} 再加 れる`]
              : ['一段加 られる（与可能形同形）'],
          noteText: '变形后的被动形（如「書かれる」「食べられる」）本身全部变成新的一段动词！因此要继续变过去式或礼貌体，直接按一段规律：書かれました、書かれた。',
        }),
      },
      {
        slug: 'causative',
        chapterId: 'ch05',
        title: '使役与使役被动（させる・させられる）',
        subtitle: '让某人做（使役）与被迫做（使役被动及口语缩略）',
        verbIds: ['kaku', 'yomu', 'taberu', 'suru'],
        steps: [
          ...godanShiftSteps({
            formKey: 'causative',
            formName: '使役形',
            targetVowel: 0,
            targetVowelName: 'あ段',
            suffix: 'せる',
            tag: 'あ段 + せる',
            explainRule: (v, targetKana) =>
              v.group === 'godan'
                ? [`${v.ending}→${targetKana} 再加 せる`]
                : ['一段去る + させる'],
            noteText: '使役形和被动形很好区分：被动带 r（れる/られる），使役带 s（せる/させる）。',
          }).slice(0, 3),
          {
            tag: '使役被动',
            title: '叠加组合：使役 + 被动 = 被迫做某事',
            paragraphs: [
              '把使役形「〜せる / 〜させる」继续变成被动形，就得到表示「被迫做某事」的<span class="inline-coral">使役被动形（〜させられる）</span>。',
              '对于五段动词（除「す」结尾外），日常中极常使用缩略形：<span class="inline-coral">あ段 + される</span>（如 書かせられる → <span class="inline-coral">書かされる</span>），读起来轻快很多！',
            ],
            activeLines: [3, 4],
            speakKey: 'causativePassive',
            buildFormula: (v) => [
              f([['kw', '使役形   '], ['op', '← '], ['plain', v.forms.causative.text]]),
              f([['kw', '再变被动 '], ['op', '← '], ['plain', '去掉末尾「る」+ られる']]),
              f([['kw', '完整形式 '], ['op', '← '], ['val', v.group === 'godan' && v.ending !== 'す' ? `${v.forms.causative.text.slice(0, -1)}られる` : v.forms.causativePassive.text]]),
              f([['kw', '高频缩略 '], ['op', '← '], ['val', v.forms.causativePassive.text], ['com', `  // ${v.forms.causativePassive.reading}`]]),
            ],
            buildBreakdown: (v) => [
              { key: '使役形', value: v.forms.causative.text },
              { key: '使役被动', sub: v.forms.causativePassive.reading, value: v.forms.causativePassive.text, highlight: true },
            ],
            buildStage: (v) => ({
              mode: 'strip',
              badge: `两层叠加：使役 + 被动`,
              slots: [
                { label: '使役基础', value: v.forms.causative.text, highlight: 'dark', raised: true },
                { label: '+ 被动', value: 'られる', highlight: 'teal', raised: true },
                { label: '使役被动', value: v.forms.causativePassive.text, highlight: 'coral', raised: true, pin: v.group === 'godan' && v.ending !== 'す' ? '口语缩略 〜される' : '标准形' },
              ],
              arrow: { from: 0, to: 2, label: '使役 → 被迫' },
            }),
          },
        ],
      },
    ],
  },
];

export const ALL_LESSONS = CHAPTERS.flatMap((c) => c.lessons);

export function findLesson(slug: string): { chapter: Chapter; lesson: typeof ALL_LESSONS[number]; indexInChapter: number } {
  for (const ch of CHAPTERS) {
    const idx = ch.lessons.findIndex((l) => l.slug === slug);
    if (idx !== -1) {
      return { chapter: ch, lesson: ch.lessons[idx], indexInChapter: idx };
    }
  }
  return { chapter: CHAPTERS[0], lesson: CHAPTERS[0].lessons[0], indexInChapter: 0 };
}

export function getVerb(id: string): VerbEntry {
  return VERBS[id] ?? VERBS.kaku;
}
