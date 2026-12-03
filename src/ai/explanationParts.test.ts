import { describe, expect, it } from 'vitest'
import { parseExplanation } from './explanationParts'

describe('parseExplanation', () => {
  it('splits the default explanation into rows and a 記憶點', () => {
    const parts = parseExplanation('- **為什麼:** 因為 A\n- **規則：** 規則 B\n- **記憶點:** 記住 C')
    expect(parts).toEqual({ rows: [{ label: '為什麼', text: '因為 A' }, { label: '規則', text: '規則 B' }], memo: '記住 C', extra: [] })
  })

  it('accepts the label variants models actually write', () => {
    expect(parseExplanation('**為什麼**：甲')?.rows).toEqual([{ label: '為什麼', text: '甲' }])
    expect(parseExplanation('記憶點: **勞動部**')?.memo).toBe('**勞動部**')
    expect(parseExplanation('• 答案： 1. 勞動部')?.rows).toEqual([{ label: '答案', text: '1. 勞動部' }])
  })

  it('keeps unlabelled lines instead of dropping them', () => {
    expect(parseExplanation('開場一句\n- 為什麼: 甲\n- 記憶點: 乙')?.extra).toEqual(['開場一句'])
  })

  it('does not mistake a sentence that merely contains a label for a labelled line', () => {
    expect(parseExplanation('這題的規則很簡單：選勞動部。')).toBeNull()
  })

  it('returns null for free-form answers so they render as written', () => {
    expect(parseExplanation('想像你在排隊買票……\n所以答案是 1。')).toBeNull()
  })

  it('pulls the closing 記憶點 out of a free-form 比喻／深入 answer', () => {
    expect(parseExplanation('假設你是雇主……\n所以中央主管機關是勞動部。\n記憶點：就業的事找勞動部。')).toEqual({
      rows: [],
      memo: '就業的事找勞動部。',
      extra: ['假設你是雇主……', '所以中央主管機關是勞動部。'],
    })
  })
})
