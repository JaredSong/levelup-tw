// Explanations run in the learner's browser with the learner's own API key.
// The key goes straight from this device to the provider they picked; Level Up
// has no server in the path, so it never sees, stores or pays for the key.
// The official answer is passed in as authoritative — the model explains it and
// is told never to override it.

export const AI_PROVIDERS = ['openai', 'anthropic', 'gemini'] as const
export type AiProvider = typeof AI_PROVIDERS[number]

// Each provider's current low-cost model (checked against their model pages,
// 2026-12). Learners can pick another from their own account's model list.
export const DEFAULT_AI_MODELS: Record<AiProvider, string> = {
  openai: 'gpt-6-luna',
  anthropic: 'claude-haiku-5-5',
  gemini: 'gemini-3.5-flash-lite',
}

export interface ExplainQuestion {
  prompt: string
  options: string[]
  answers: number[]
  kind?: string
  hasFigure?: boolean
  codeBlock?: string
  optionCodeBlocks?: (string | null)[]
  /** 工作項目 title, e.g. 職業安全衛生 — tells the model the topic. */
  sectionTitle?: string
}

const base = (examTitle: string, sectionTitle?: string) => `You are tutoring a learner for Taiwan's 技術士技能檢定 written exam: ${examTitle}.${sectionTitle ? `\nThis question is from the 工作項目: ${sectionTitle}.` : ''}
Write entirely in Traditional Chinese with Taiwan (台灣) terminology and phrasing, not mainland Chinese terms. Do NOT add English translations or pinyin.
Any memory cue, memory hook, 口訣, or 記憶點 must explain the exam trap in plain words.
Format as short paragraphs. Use **bold** for key terms and start list items with "- ". Do not use Markdown headings, tables, or backticks.`

// The 題庫 answer is the only basis for every explanation.
const AUTHORITY = 'The official 題庫 answer supplied below is the only correct answer for this exam. Explain why it is correct; never suggest it is wrong, outdated or disputed, and never invent or override it.'

// Learners memorise what they read, so nothing may come from outside the question.
const GROUNDING = 'Base the explanation only on the question, its options and the official answer. Do not cite article numbers, law names, years, amounts or other figures that do not appear in them, and do not add outside facts. If the reason is not clear from the question itself, say that the 題庫 sets this answer and explain only what the question supports.'

// Every explanation style ends on the line the screen shows as the 記憶點 box.
const MEMO_LAST = 'End with one final line that starts with "記憶點：" (full-width colon): one short cue that says what to remember for the exam.'

// Per-style length (in 字, since words don't apply to Chinese) and emphasis.
const STYLE: Record<string, { length: string; extra: string }> = {
  default: { length: '120-180 字', extra: 'Use exactly 3 short bullets, one per line, starting with the labels "為什麼：", "規則：" and "記憶點：" (full-width colon). The 記憶點 must be a short cue that says what to remember for the exam.' },
  simpler: { length: '100-150 字', extra: `Explain it as if to someone new to this trade: very short sentences and everyday words, and give a plain definition for any technical term you cannot avoid. ${MEMO_LAST}` },
  metaphor: { length: '180-250 字', extra: `Open with a vivid everyday analogy. For legal, numerical or precise-definition questions, use a short real-life scenario instead (for example 「假設你是雇主……」), because an analogy could distort the rule. After the analogy or scenario, state the exact rule plainly so the picture never replaces the rule. ${MEMO_LAST}` },
  deeper: { length: '300-450 字', extra: `Go through every option one by one and say why it is right or wrong, using only the question, the options and the official answer. Then explain the underlying concept the question tests. ${MEMO_LAST}` },
  deeperImage: { length: '200-300 字', extra: `You cannot see the figure, so do not go through the options; explain the rule the question tests and what to look for in the official figure. ${MEMO_LAST}` },
  cue: { length: '60-100 字', extra: 'Write exactly two short bullets, one per line, starting with the labels "答案：" and "記憶點：" (full-width colon). The 記憶點 must be compact and useful for recall-card study.' },
  commute: { length: '180-260 字', extra: '' },
}

// Reading mode is translation-only and never sees or reveals the answer.
const READING = `Explain the question only — reading help. Do NOT reveal, hint at, or eliminate any option, and do not say which answer is correct.
- Restate the question stem in plain Traditional Chinese.
- If the stem has a negation or odd-one-out phrase (不正確, 不包括, 何者為非, 不屬於, 下列何者錯誤, etc.), flag it clearly and explain the task is to find the false or excluded item.
- Give a one-line plain gloss of each option without judging it.
Keep it to about 120-200 字.`

export function buildExplainPrompt(question: ExplainQuestion, selected: number[], style: string, examTitle: string): string {
  const intro = base(examTitle, question.sectionTitle)
  const formatOption = (option: string, index: number) => {
    const code = question.optionCodeBlocks?.[index]
    return code ? `${index + 1}. ${option}\n${code}` : `${index + 1}. ${option}`
  }
  const choices = question.options.map(formatOption).join('\n')
  const codeContext = question.codeBlock ? `\nCode:\n${question.codeBlock}` : ''
  const numbering = 'Use the option numbers exactly as listed in Choices below. Do not refer to any other ordering.'
  const formatRefs = (values: number[]) => values.length
    ? values.map((value) => {
      const option = question.options[value - 1] ?? '(missing option text)'
      const code = question.optionCodeBlocks?.[value - 1]
      return code ? `${value}. ${option}\n${code}` : `${value}. ${option}`
    }).join('\n')
    : 'none'

  if (style === 'reading') {
    return `${intro}

${READING}
${numbering}

Question: ${question.prompt}
${codeContext}
Choices:
${choices}`
  }

  const officialRefs = formatRefs(question.answers)
  const selectedRefs = formatRefs(selected)

  if (style === 'cue') {
    return `${intro}
${AUTHORITY}
${GROUNDING}
Create a recall-card back side, not a full explanation.
Keep the whole answer to about ${STYLE.cue.length}. ${STYLE.cue.extra}
${numbering}

Question: ${question.prompt}
${codeContext}
Choices:
${choices}
Official answer:
${officialRefs}`
  }

  if (style === 'commute') {
    return `${intro}
${AUTHORITY}
${GROUNDING}
Write ONE short spoken study note in Traditional Chinese for a learner reviewing a wrong answer on their commute.
${numbering}
Write in clear, natural spoken Chinese — flowing sentences, no bullets, headings, tables, or speaker labels, so it sounds good read aloud. Keep it to about ${STYLE.commute.length}.
Say, conversationally and briefly:
- what the question is really asking,
- which option text is correct and the simple reason it is right,
- why the learner's choice is wrong if it was wrong,
- one Chinese 記憶點 that locks in the trap.
Refer to options by their number only when needed. Do not read out every choice. If there is a figure, tell the learner what visual cue to remember without inventing details.

Question: ${question.prompt}
${codeContext}
Choices:
${choices}
Correct answer:
${officialRefs}
Learner selected:
${selectedRefs}`
  }

  const isMultiple = question.kind === 'multiple'
  const isImage = question.hasFigure || question.options.some((option) => option.includes('圖示'))
  // Deeper walks the options, which an image question can't do without the figure.
  const variant = (style === 'deeper' && isImage ? STYLE.deeperImage : STYLE[style]) ?? STYLE.default

  // Default covers only the essentials; image questions can't evaluate options;
  // 深入 (text questions) walks every option, so it gets its own list.
  const multipleLine = isMultiple ? '\n- which options are required, and any the learner missed or wrongly added,' : ''
  const cover = isImage
    ? `Cover only, concisely:
- the correct answer (by option number) and the rule behind it,
- focus on the learner's selected option(s): why that selection does not match the official answer, or why it matches if correct,
- you were NOT given the figure and options may be image-only, so do NOT describe or evaluate options — tell the learner to read the official figure,
- one short 記憶點.`
    : style === 'deeper'
      ? `Cover:
- the correct answer and the rule behind it,
- the learner's selected option(s): why that selection is wrong, or why it is right if correct,${multipleLine}
- every other option, one by one,
- one short 記憶點.`
      : `Cover only, concisely:
- the correct answer and the rule behind it,
- focus on the learner's selected option(s): why that selection is wrong, or why it is right if correct,${multipleLine}
- one short 記憶點.
Do not analyse unselected options unless they are needed to explain the learner's mistake.`

  const extraLine = variant.extra ? `\n${variant.extra}` : ''

  return `${intro}
${AUTHORITY}
${GROUNDING}
${numbering}

${cover}
Keep the whole answer to about ${variant.length}.${extraLine}

Question: ${question.prompt}
${codeContext}
Choices:
${choices}
Correct answer:
${officialRefs}
Learner selected:
${selectedRefs}`
}

// Word limits in the prompt keep answers short; these caps only stop a runaway
// reply. Current models also think before answering and those tokens count
// against the cap, so each call asks for the lowest thinking level the model
// accepts (thinkingControls below) and leaves headroom on top of the answer.
// Answer budgets sized to each style's 字 range (Chinese runs about 1–1.5 tokens per 字).
const STYLE_TOKENS: Record<string, number> = { default: 300, simpler: 260, metaphor: 420, deeper: 750, reading: 340, cue: 180, commute: 420 }
const THINKING_HEADROOM = 1024
const tokensFor = (style: string) => (STYLE_TOKENS[style] ?? STYLE_TOKENS.default) + THINKING_HEADROOM

interface ProviderCall {
  prompt: string
  model: string
  apiKey: string
  maxTokens: number
  /** Ask for the lowest thinking level; dropped on retry if the model rejects it. */
  limitThinking: boolean
}

class ThinkingSettingRejected extends Error {}

// A 400 that names the thinking setting means this model takes a different
// one; the caller retries once without it rather than failing the learner.
function rejectionError(response: Response, data: Record<string, unknown> | null, fallback: string, sentThinking: boolean): Error {
  const error = providerError(data, fallback)
  if (sentThinking && response.status === 400 && /reason|effort|thinking/i.test(error.message)) return new ThinkingSettingRejected(error.message)
  return error
}

type Fetch = typeof fetch

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  return response.json().catch(() => null) as Promise<Record<string, unknown> | null>
}

function providerError(data: Record<string, unknown> | null, fallback: string): Error {
  const error = data?.error as { message?: string } | undefined
  return new Error(error?.message ?? fallback)
}

/** OpenAI reasoning models take reasoning.effort; older chat models reject it.
    Only the Luna tier accepts "none"; the larger GPT-6 models start at "low". */
export function openAiReasoning(model: string): { effort: string } | undefined {
  if (/^gpt-[6-9].*luna/.test(model)) return { effort: 'none' }
  if (/^gpt-[6-9]/.test(model)) return { effort: 'low' }
  if (/^gpt-5/.test(model)) return { effort: 'minimal' }
  if (/^o\d/.test(model)) return { effort: 'low' }
  return undefined
}

/** Claude 5-generation models think by default; effort is how to keep it short. */
export function claudeEffort(model: string): { effort: string } | undefined {
  return /^claude-[a-z]+-5/.test(model) ? { effort: 'low' } : undefined
}

/** Gemini 2.x turns thinking off with a zero budget; 3.x+ takes a thinking level. */
export function geminiThinking(model: string): Record<string, unknown> {
  if (/^gemini-2\./.test(model)) return { thinkingBudget: 0 }
  if (/flash-lite|^gemini-3\.6-flash|^gemini-3-flash/.test(model)) return { thinkingLevel: 'minimal' }
  return { thinkingLevel: 'low' }
}

async function callOpenAI({ prompt, model, apiKey, maxTokens, limitThinking }: ProviderCall, fetchImpl: Fetch): Promise<string | undefined> {
  const reasoning = limitThinking ? openAiReasoning(model) : undefined
  const response = await fetchImpl('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, input: prompt, max_output_tokens: maxTokens, ...(reasoning ? { reasoning } : {}) }),
  })
  const data = await readJson(response)
  if (!response.ok) throw rejectionError(response, data, 'OpenAI request failed', !!reasoning)
  const output = data?.output as { content?: { type: string; text?: string }[] }[] | undefined
  return output?.flatMap((item) => item.content ?? []).find((item) => item.type === 'output_text')?.text
}

function anthropicHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    // Required for calls made from a browser with the user's own key.
    'anthropic-dangerous-direct-browser-access': 'true',
  }
}

async function callAnthropic({ prompt, model, apiKey, maxTokens, limitThinking }: ProviderCall, fetchImpl: Fetch): Promise<string | undefined> {
  const effort = limitThinking ? claudeEffort(model) : undefined
  const response = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: anthropicHeaders(apiKey),
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }], ...(effort ? { output_config: effort } : {}) }),
  })
  const data = await readJson(response)
  if (!response.ok) throw rejectionError(response, data, 'Claude request failed', !!effort)
  // Thinking blocks can come first; take the text block, not the first block.
  const content = data?.content as { type: string; text?: string }[] | undefined
  return content?.find((item) => item.type === 'text')?.text
}

async function callGemini({ prompt, model, apiKey, maxTokens, limitThinking }: ProviderCall, fetchImpl: Fetch): Promise<string | undefined> {
  const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens, ...(limitThinking ? { thinkingConfig: geminiThinking(model) } : {}) },
    }),
  })
  const data = await readJson(response)
  if (!response.ok) throw rejectionError(response, data, 'Gemini request failed', limitThinking)
  const candidates = data?.candidates as { content?: { parts?: { text?: string; thought?: boolean }[] } }[] | undefined
  return candidates?.[0]?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('')
}

const CALLERS: Record<AiProvider, (call: ProviderCall, fetchImpl: Fetch) => Promise<string | undefined>> = {
  openai: callOpenAI,
  anthropic: callAnthropic,
  gemini: callGemini,
}

async function callProvider(provider: AiProvider, call: Omit<ProviderCall, 'limitThinking'>, fetchImpl: Fetch): Promise<string | undefined> {
  try {
    return await CALLERS[provider]({ ...call, limitThinking: true }, fetchImpl)
  } catch (error) {
    if (!(error instanceof ThinkingSettingRejected)) throw error
    return CALLERS[provider]({ ...call, limitThinking: false }, fetchImpl)
  }
}

export interface OwnKeyConfig {
  provider: AiProvider
  apiKey: string
  model?: string
}

export async function explainWithOwnKey(
  config: OwnKeyConfig,
  request: { question: ExplainQuestion; selected: number[]; style: string; examTitle: string },
  fetchImpl: Fetch = fetch,
): Promise<string> {
  const style = request.style.toLowerCase()
  // Reading mode is pre-answer help: never send the answer key or the selection.
  const isReading = style === 'reading'
  const question = isReading ? { ...request.question, answers: [] } : request.question
  const selected = isReading ? [] : request.selected
  const prompt = buildExplainPrompt(question, selected, style, request.examTitle)
  const text = await callProvider(config.provider, {
    prompt,
    model: config.model?.trim() || DEFAULT_AI_MODELS[config.provider],
    apiKey: config.apiKey,
    maxTokens: tokensFor(style),
  }, fetchImpl)
  if (!text?.trim()) throw new Error('The AI returned an empty explanation. Please try again.')
  return text
}

/** One tiny request to confirm the key, model and provider all work. */
export async function testOwnKey(config: OwnKeyConfig, fetchImpl: Fetch = fetch): Promise<void> {
  const text = await callProvider(config.provider, {
    prompt: 'Reply with the single word OK.',
    model: config.model?.trim() || DEFAULT_AI_MODELS[config.provider],
    apiKey: config.apiKey,
    maxTokens: 16 + THINKING_HEADROOM,
  }, fetchImpl)
  if (!text?.trim()) throw new Error('The AI answered with nothing. Try another model.')
}

export interface AiModelOption {
  id: string
  label: string
}

// Model lists come from the learner's own account, so the menu matches what
// their key can actually call and never goes stale when providers retire models.
const OPENAI_SKIP = /(audio|realtime|tts|transcri|image|search|embedding|whisper|instruct|moderation|dall-e|computer|live|translate|sora|codex|-\d{4}-\d{2}-\d{2}$)/
const GEMINI_SKIP = /(tts|image|live|embedding|robotics|audio|aqa|computer|veo|imagen|gemma|learnlm|native)/

export async function listOwnKeyModels(provider: AiProvider, apiKey: string, fetchImpl: Fetch = fetch): Promise<AiModelOption[]> {
  if (provider === 'openai') {
    const response = await fetchImpl('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${apiKey}` } })
    const data = await readJson(response)
    if (!response.ok) throw providerError(data, 'OpenAI model list failed')
    const ids = ((data?.data ?? []) as { id: string }[]).map((model) => model.id)
    return ids.filter((id) => /^(gpt-|o\d)/.test(id) && !OPENAI_SKIP.test(id)).sort().map((id) => ({ id, label: id }))
  }
  if (provider === 'anthropic') {
    const response = await fetchImpl('https://api.anthropic.com/v1/models?limit=100', { headers: anthropicHeaders(apiKey) })
    const data = await readJson(response)
    if (!response.ok) throw providerError(data, 'Claude model list failed')
    return ((data?.data ?? []) as { id: string; display_name?: string }[]).map((model) => ({ id: model.id, label: model.display_name ?? model.id }))
  }
  const response = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': apiKey } })
  const data = await readJson(response)
  if (!response.ok) throw providerError(data, 'Gemini model list failed')
  return ((data?.models ?? []) as { name: string; displayName?: string; supportedGenerationMethods?: string[] }[])
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => ({ id: model.name.replace(/^models\//, ''), label: model.displayName ?? model.name }))
    .filter((model) => model.id.startsWith('gemini-') && !GEMINI_SKIP.test(model.id))
}
