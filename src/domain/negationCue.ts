// Finds the word that turns a question into "pick the one that is NOT…"
// (下列何者「不正確」, 何者非為…, …不包括). Practice uses it only after a wrong
// answer, to point at what the learner may have misread; the question itself
// is never marked while they answer, because the exam won't mark it either.
//
// Precision over recall: a missed cue leaves the screen as it is today, but a
// wrong one teaches a misreading. Ambiguous cases (e.g. 非常見 = 非 + 常見 or
// 非常 + 見) are deliberately left unmatched.

export interface NegationCue {
  start: number
  end: number
  word: string
  /** Which pattern matched; for review reports and tests. */
  rule: string
}

// Words that describe the answer ("the wrong one"). Only a short tail may
// follow them, or they are probably the topic (錯誤次序, 錯誤訊息).
const DESCRIBING = ['不正確', '不適當', '不恰當', '不合理', '錯誤', '無關', '除外', '例外']
// Negated verbs. The rest of the clause is their object, so any tail is fine.
const NEGATED_VERBS = ['不屬於', '不包括', '不包含', '不需要', '不需', '不宜', '不可能', '不可', '不能', '不會', '不是']
// 不可或缺, 不可少, 不可分: "indispensable" is a positive, so 不可 must not be read as one.
const NOT_A_CUE_AFTER = '(?!或缺|缺|少|分|思議)'
const WORDS = [...DESCRIBING, ...NEGATED_VERBS].sort((a, b) => b.length - a.length).join('|')
const CUE = `(?:${WORDS})${NOT_A_CUE_AFTER}`

const ASK = '(?:何者|何項|何種|[哪那]一?[個項種些者]?)'
const STOP = '，。；：？?！!,;:'
const NOT_STOP = `[^${STOP}]`

// A question word, then the cue within the same clause. The gap must not
// contain a verb that makes the cue its object (何者會「造成」錯誤).
const ASK_THEN_WORD = new RegExp(`${ASK}(${NOT_STOP}{0,16}?)(${CUE})`, 'g')
// "…不正確的是", "…不可能的原因是": the cue, 的/之, a short noun, then 是/為 to
// finish. Without 的/之 it is usually a statement (不能馬上再啟動是保護…).
const WORD_THEN_IS = new RegExp(`(${CUE})[」』"]?[的之]${NOT_STOP}{0,4}?(?:是|為)${NOT_STOP}{0,3}[？?]?\\s*$`)
// "…不包括下列何者", "…不會產生下列哪種情況".
// Verb cues only: 錯誤 before a question word is usually the topic (錯誤的檢查多採何種方式).
const WORD_THEN_ASK = new RegExp(`((?:${NEGATED_VERBS.join('|')})${NOT_A_CUE_AFTER})${NOT_STOP}{0,8}(?:下列|以下)?(?:${ASK}|(?<![任如幾為])何)`)
// Fill-in stems with no question word: "使用三用電表不能測量".
// "不屬於削髮效果的是": cues that name a category may take a longer noun before
// 的是. Not the verb cues: 不可修理的主要原因是 asks for a reason, not a flip.
const CATEGORY_THEN_IS = new RegExp(`(不屬於|不包括|不包含|不是|錯誤|不正確|不適當|不恰當)[」』"]?(?:(?!原因)${NOT_STOP}){1,8}?的(?:是|為)${NOT_STOP}{0,3}[？?]?\\s*$`)
const FILL_IN = new RegExp(`((?:${NEGATED_VERBS.join('|')})${NOT_A_CUE_AFTER})${NOT_STOP}{0,4}$`)

// 非 is a common prefix (非破壞, 非金屬, 非常), so it only counts right after a
// question word (何者非…), as 非為/非屬/非是/非係 after one, or as 為非 closing
// the question. A bare 非屬 is often just description (提供非屬就業所需之資料).
const FEI = new RegExp(`(?:${ASK}(?:並|絕)?(非)(?!常)|${ASK}${NOT_STOP}{0,10}?(非)(?=[為屬是係])|為(非)(?=[？?]?\\s*$))`)

// In the gap between the question word and the cue, these mean the cue is
// part of the description, not what is asked (何者會造成錯誤, 何者最符合…又不會…).
const BLOCKING_VERBS = /造成|導致|產生|引起|發生|避免|防止|減少|降低|修正|更正|改正|檢查|偵測|找出|排除|判斷|稱為|屬於|符合|正確|適合|確保|要求|必須|又|且/

const CLAUSE_BREAK = '，。；：,;:'

// The last `count` clauses of the stem, and where they start in it.
function lastClauses(prompt: string, count: number) {
  const text = prompt.trimEnd()
  const breaks = [...text].flatMap((char, index) => (CLAUSE_BREAK.includes(char) ? [index] : []))
  const start = breaks.length >= count ? breaks[breaks.length - count] + 1 : 0
  return { text: text.slice(start), offset: start }
}

function tailAfter(text: string, end: number) {
  const rest = text.slice(end).replace(new RegExp(`^或(?:${WORDS})`), '')
  const stop = rest.search(new RegExp(`[${STOP}]`))
  return (stop === -1 ? rest : rest.slice(0, stop)).replace(/[」』"]/g, '')
}

export function findNegationCue(prompt: string): NegationCue | null {
  if (!prompt) return null
  const last = lastClauses(prompt, 1)
  const lastTwo = lastClauses(prompt, 2)
  const candidates: NegationCue[] = []
  const add = (offset: number, index: number, word: string, rule: string) => candidates.push({ start: offset + index, end: offset + index + word.length, word, rule })

  for (const scope of [last, lastTwo]) {
    for (const match of scope.text.matchAll(ASK_THEN_WORD)) {
      const [, gap, word] = match
      // 與…無關 always wraps a topic (與黑斑的產生無關), so the gap can't block it.
      if (word !== '無關' && BLOCKING_VERBS.test(gap)) continue
      const index = (match.index ?? 0) + match[0].length - word.length
      if (DESCRIBING.includes(word) && tailAfter(scope.text, index + word.length).length > 6) continue
      add(scope.offset, index, word, 'ask-then-word')
    }
  }

  const isMatch = last.text.match(WORD_THEN_IS)
  // 發現錯誤之更正分錄為: what follows the cue is an action on it, so it's the topic.
  if (isMatch?.index !== undefined && !BLOCKING_VERBS.test(isMatch[0].slice(isMatch[1].length))) add(last.offset, isMatch.index, isMatch[1], 'word-then-is')

  const categoryMatch = last.text.match(CATEGORY_THEN_IS)
  if (categoryMatch?.index !== undefined) add(last.offset, categoryMatch.index, categoryMatch[1], 'category-then-is')

  const askMatch = last.text.match(WORD_THEN_ASK)
  if (askMatch?.index !== undefined) add(last.offset, askMatch.index, askMatch[1], 'word-then-ask')

  if (!/[？?]/.test(last.text) && !new RegExp(ASK).test(last.text)) {
    const fill = last.text.match(FILL_IN)
    if (fill?.index !== undefined) add(last.offset, fill.index, fill[1], 'fill-in')
  }

  for (const scope of [last, lastTwo]) {
    const fei = scope.text.match(FEI)
    if (fei?.index !== undefined) {
      const index = fei.index + fei[0].lastIndexOf('非')
      add(scope.offset, index, '非', 'fei')
    }
  }

  // A parenthetical aside (肉毒桿菌中毒除外) qualifies a definition; it is not the question.
  const inParens = (cue: NegationCue) => {
    const before = prompt.slice(0, cue.start)
    return before.lastIndexOf('（') > before.lastIndexOf('）') || before.lastIndexOf('(') > before.lastIndexOf(')')
  }
  // 不可配戴飾物是何原因 asks for a reason, not for the option that doesn't fit.
  const asksReason = (cue: NegationCue) => cue.word !== '不可能' && NEGATED_VERBS.includes(cue.word) && /原因|理由|何故|為何|為什麼/.test(prompt.slice(cue.end))
  // 不可超過, 不宜低於: asks for a limit (a number), not for the option that doesn't fit.
  const asksLimit = (cue: NegationCue) => /^[」』"]?(?:以)?(?:超過|低於|高於|少於|多於|大於|小於)/.test(prompt.slice(cue.end))
  // 何種記憶體…不需使用燒錄器，而其…: the cue is one property in a description.
  const describesProperty = (cue: NegationCue) => /^[^，。；？?]*[，,]\s*而/.test(prompt.slice(cue.end)) || /可以$/.test(prompt.slice(0, cue.start))
  // 除外/例外 count only when they close the question (下列何者除外？), not 所列例外情形.
  const notClosing = (cue: NegationCue) => /除外|例外/.test(cue.word) && prompt.slice(cue.end).replace(/[？?\s]/g, '').length > 1
  const kept = candidates.filter((cue) => !inParens(cue) && !asksReason(cue) && !asksLimit(cue) && !describesProperty(cue) && !notClosing(cue))
  if (!kept.length) return null
  // The cue nearest the end is the one the question finally asks about.
  const cue = kept.sort((a, b) => b.start - a.start)[0]
  // "錯誤或不正確": mark both words as one cue.
  const pair = prompt.slice(cue.end).match(new RegExp(`^或(${WORDS})`))
  return pair ? { start: cue.start, end: cue.end + pair[0].length, word: prompt.slice(cue.start, cue.end + pair[0].length), rule: cue.rule } : cue
}
