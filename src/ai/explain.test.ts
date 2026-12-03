import { describe, expect, it, vi } from 'vitest'
import { buildExplainPrompt, claudeEffort, explainWithOwnKey, geminiThinking, listOwnKeyModels, openAiReasoning, testOwnKey, type ExplainQuestion } from './explain'

const question: ExplainQuestion = {
  prompt: '就業服務法所稱之主管機關，在中央為何？',
  options: ['勞動部', '內政部', '經濟部', '教育部'],
  answers: [1],
  kind: 'single',
}

function okFetch(body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status: 200 }))
}

describe('explanation prompt', () => {
  it('names the exam the learner is actually studying', () => {
    const prompt = buildExplainPrompt(question, [2], 'default', '就業服務乙級')
    expect(prompt).toContain('就業服務乙級')
    expect(prompt).not.toContain('網頁設計乙級')
  })

  it('hands the model the official answer as the only basis', () => {
    const prompt = buildExplainPrompt(question, [2], 'default', '就業服務乙級')
    expect(prompt).toContain('The official 題庫 answer supplied below is the only correct answer')
    expect(prompt).toContain('never suggest it is wrong, outdated or disputed')
    expect(prompt).toContain('Correct answer:\n1. 勞動部')
    expect(prompt).toContain('Learner selected:\n2. 內政部')
  })

  it('names the 工作項目 when the question has one', () => {
    const prompt = buildExplainPrompt({ ...question, sectionTitle: '職業介紹、人力仲介及外國人引進、聘僱、管理事項' }, [2], 'default', '就業服務乙級')
    expect(prompt).toContain('工作項目: 職業介紹、人力仲介及外國人引進、聘僱、管理事項')
  })

  it('asks for Chinese only, with full-width labels the screen can lay out', () => {
    for (const style of ['default', 'cue', 'reading', 'deeper']) {
      const prompt = buildExplainPrompt(question, [2], style, '就業服務乙級')
      expect(prompt).toContain('Do NOT add English translations')
      expect(prompt).not.toMatch(/short English meaning/)
    }
    expect(buildExplainPrompt(question, [2], 'default', '就業服務乙級')).toContain('"為什麼：", "規則：" and "記憶點："')
    expect(buildExplainPrompt(question, [2], 'cue', '就業服務乙級')).toContain('"答案：" and "記憶點："')
  })

  it('forbids outside facts and asks for Taiwan wording in every answer-bearing style', () => {
    for (const style of ['default', 'simpler', 'metaphor', 'deeper', 'cue', 'commute']) {
      const prompt = buildExplainPrompt(question, [2], style, '就業服務乙級')
      expect(prompt).toContain('Do not cite article numbers')
      expect(prompt).toContain('台灣')
      expect(prompt).toMatch(/\d+-\d+ 字/)
    }
  })

  it('ends 比喻／簡單／深入 on a 記憶點 line so the takeaway box always shows', () => {
    for (const style of ['simpler', 'metaphor', 'deeper']) {
      expect(buildExplainPrompt(question, [2], style, '就業服務乙級')).toContain('End with one final line that starts with "記憶點："')
    }
  })

  it('swaps the analogy for a real-life scenario on law questions, and drops outside facts from 深入', () => {
    expect(buildExplainPrompt(question, [2], 'metaphor', '就業服務乙級')).toContain('use a short real-life scenario instead')
    const deeper = buildExplainPrompt(question, [2], 'deeper', '就業服務乙級')
    expect(deeper).toContain('Go through every option one by one')
    expect(deeper).not.toContain('closely related facts')
  })

  it('does not walk the options on an image question in 深入', () => {
    const deeper = buildExplainPrompt({ ...question, hasFigure: true }, [2], 'deeper', '就業服務乙級')
    expect(deeper).not.toContain('Go through every option')
    expect(deeper).toContain('You cannot see the figure')
  })

  it('never puts the answer or the selection into a reading-help prompt', () => {
    const prompt = buildExplainPrompt({ ...question, answers: [] }, [], 'reading', '就業服務乙級')
    expect(prompt).not.toMatch(/Correct answer|Official answer|Learner selected/)
  })
})

describe('explainWithOwnKey', () => {
  const request = { question, selected: [2], style: 'default', examTitle: '就業服務乙級' }

  it('sends an OpenAI call straight to OpenAI with the learner key', async () => {
    const fetchImpl = okFetch({ output: [{ content: [{ type: 'output_text', text: '解析' }] }] })
    await expect(explainWithOwnKey({ provider: 'openai', apiKey: 'test-key' }, request, fetchImpl)).resolves.toBe('解析')
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer test-key')
    expect(JSON.parse(String(init?.body)).model).toBe('gpt-6-luna')
  })

  it('marks Claude calls as browser calls, which Anthropic requires', async () => {
    const fetchImpl = okFetch({ content: [{ type: 'text', text: '解析' }] })
    await explainWithOwnKey({ provider: 'anthropic', apiKey: 'test-key', model: 'claude-x' }, request, fetchImpl)
    const [url, init] = fetchImpl.mock.calls[0]
    const headers = init?.headers as Record<string, string>
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(headers['x-api-key']).toBe('test-key')
    expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true')
    expect(JSON.parse(String(init?.body)).model).toBe('claude-x')
  })

  it('sends the Gemini key as a header, not in the URL', async () => {
    const fetchImpl = okFetch({ candidates: [{ content: { parts: [{ text: '解' }, { text: '析' }] } }] })
    await expect(explainWithOwnKey({ provider: 'gemini', apiKey: 'test-key' }, request, fetchImpl)).resolves.toBe('解析')
    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).not.toContain('test-key')
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key')
  })

  it('strips the answer and selection from reading help before it leaves the device', async () => {
    const fetchImpl = okFetch({ output: [{ content: [{ type: 'output_text', text: '題意' }] }] })
    await explainWithOwnKey({ provider: 'openai', apiKey: 'k' }, { ...request, style: 'reading' }, fetchImpl)
    const sent = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).input as string
    expect(sent).not.toMatch(/Correct answer|Learner selected/)
  })

  it('shows the provider error message when the key is rejected', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Incorrect API key provided' } }), { status: 401 }))
    await expect(explainWithOwnKey({ provider: 'openai', apiKey: 'bad' }, request, fetchImpl)).rejects.toThrow('Incorrect API key provided')
  })

  it('refuses an empty explanation instead of caching nothing', async () => {
    const fetchImpl = okFetch({ output: [] })
    await expect(explainWithOwnKey({ provider: 'openai', apiKey: 'k' }, request, fetchImpl)).rejects.toThrow()
  })
})

describe('testOwnKey', () => {
  it('passes when the provider answers', async () => {
    await expect(testOwnKey({ provider: 'gemini', apiKey: 'k' }, okFetch({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }))).resolves.toBeUndefined()
  })
})

// Current low-cost models think before answering, and thinking counts against
// the output cap — without these controls short explanations come back empty.
describe('thinking controls', () => {
  const request = { question, selected: [2], style: 'default', examTitle: '就業服務乙級' }
  const bodyOf = (fetchImpl: ReturnType<typeof okFetch>) => JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))

  it('turns OpenAI reasoning off on the default model, and leaves older chat models alone', async () => {
    const fetchImpl = okFetch({ output: [{ content: [{ type: 'output_text', text: '解析' }] }] })
    await explainWithOwnKey({ provider: 'openai', apiKey: 'k' }, request, fetchImpl)
    expect(bodyOf(fetchImpl).model).toBe('gpt-6-luna')
    expect(bodyOf(fetchImpl).reasoning).toEqual({ effort: 'none' })
    expect(openAiReasoning('gpt-4o-mini')).toBeUndefined()
    expect(openAiReasoning('gpt-6.2-sol')).toEqual({ effort: 'low' })
  })

  it('retries once without the thinking setting when a model rejects it', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Unsupported value: 'reasoning.effort' does not support 'low' with this model." } }), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: '解析' }] }] }), { status: 200 }))
    await expect(explainWithOwnKey({ provider: 'openai', apiKey: 'k', model: 'gpt-7-new' }, request, fetchImpl)).resolves.toBe('解析')
    expect(JSON.parse(String(fetchImpl.mock.calls[1][1]?.body)).reasoning).toBeUndefined()
  })

  it('does not retry a rejected key', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ error: { message: 'Incorrect API key provided' } }), { status: 401 }))
    await expect(explainWithOwnKey({ provider: 'openai', apiKey: 'bad' }, request, fetchImpl)).rejects.toThrow('Incorrect API key')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('asks Claude 5 models for low effort and reads the text block after thinking', async () => {
    const fetchImpl = okFetch({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '解析' }] })
    await expect(explainWithOwnKey({ provider: 'anthropic', apiKey: 'k' }, request, fetchImpl)).resolves.toBe('解析')
    expect(bodyOf(fetchImpl).output_config).toEqual({ effort: 'low' })
    expect(claudeEffort('claude-haiku-4-5-20251001')).toBeUndefined()
  })

  it('uses the lowest Gemini thinking level the model supports and drops thought parts', async () => {
    const fetchImpl = okFetch({ candidates: [{ content: { parts: [{ text: '想', thought: true }, { text: '解析' }] } }] })
    await expect(explainWithOwnKey({ provider: 'gemini', apiKey: 'k' }, request, fetchImpl)).resolves.toBe('解析')
    expect(bodyOf(fetchImpl).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'minimal' })
    expect(geminiThinking('gemini-2.5-flash')).toEqual({ thinkingBudget: 0 })
    expect(geminiThinking('gemini-4-argon')).toEqual({ thinkingLevel: 'low' })
  })

  it('leaves room for thinking on top of the answer', async () => {
    const fetchImpl = okFetch({ output: [{ content: [{ type: 'output_text', text: '解析' }] }] })
    await explainWithOwnKey({ provider: 'openai', apiKey: 'k' }, request, fetchImpl)
    expect(bodyOf(fetchImpl).max_output_tokens).toBeGreaterThan(1000)
  })
})

describe('listOwnKeyModels', () => {
  it('keeps only OpenAI text models, without dated snapshots or audio/image models', async () => {
    const fetchImpl = okFetch({ data: [{ id: 'gpt-6-luna' }, { id: 'gpt-6.2-sol' }, { id: 'gpt-realtime-2' }, { id: 'text-embedding-3-small' }, { id: 'gpt-5-mini-2025-08-07' }, { id: 'gpt-image-2' }, { id: 'whisper-1' }] })
    const ids = (await listOwnKeyModels('openai', 'k', fetchImpl)).map((model) => model.id)
    expect(ids).toEqual(['gpt-6-luna', 'gpt-6.2-sol'])
  })

  it('lists Claude models by display name', async () => {
    const fetchImpl = okFetch({ data: [{ id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' }] })
    await expect(listOwnKeyModels('anthropic', 'k', fetchImpl)).resolves.toEqual([{ id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' }])
    expect((fetchImpl.mock.calls[0][1]?.headers as Record<string, string>)['anthropic-dangerous-direct-browser-access']).toBe('true')
  })

  it('keeps only Gemini models that can write text', async () => {
    const fetchImpl = okFetch({ models: [
      { name: 'models/gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash-Lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.8-flash-tts', displayName: 'TTS', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    ] })
    const ids = (await listOwnKeyModels('gemini', 'k', fetchImpl)).map((model) => model.id)
    expect(ids).toEqual(['gemini-3.5-flash-lite'])
  })
})
