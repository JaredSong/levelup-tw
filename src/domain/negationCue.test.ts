import { describe, expect, it } from 'vitest'
import { findNegationCue } from './negationCue'

const cue = (prompt: string) => findNegationCue(prompt)?.word ?? null

// Every prompt below is a real 題庫 question (id in the comment) unless marked.
describe('findNegationCue', () => {
  it('finds the cue after a question word', () => {
    expect(cue('下列何者「不是」潔淨能源？')).toBe('不是') // 90009-04-046
    expect(cue('電腦機房使用時間長、耗電量大，下列何項措施對電腦機房之用電管理較不適當？')).toBe('不適當') // 90009-04-072
    expect(cue('冷氣房內為減少日照高溫及降低空調負載，下列何種處理方式錯誤？')).toBe('錯誤') // 90009-04-065
    expect(cue('下列何者與黑斑的產生無關？')).toBe('無關') // 10000-03-080
  })

  it('marks 錯誤或不正確 as one cue', () => {
    expect(cue('大樓電梯為了節能及生活便利需求，可設定部分控制功能，下列何者是錯誤或不正確的做法？')).toBe('錯誤或不正確') // 90009-04-035
  })

  it('finds cues that come before the question word or close the stem', () => {
    expect(cue('長時間不動對案主造成的問題不包括哪一項？')).toBe('不包括') // 17800-01-016
    expect(cue('CNC 銑床發生主軸無法退出刀把，不可能的原因是')).toBe('不可能') // 18201-06-022
    expect(cue('用電設備的線路保護用電力熔絲（保險絲）經常燒斷，造成停電的不便，下列「不正確」的作法是？')).toBe('不正確') // 90009-04-056
    expect(cue('下列中不屬於削髮效果的是')).toBe('不屬於') // 06700-06-005
    expect(cue('使用三用電表不能測量')).toBe('不能') // 15100-01-129
  })

  it('reads 非 only where it negates the question', () => {
    expect(cue('下列何者非為防範有害物食入之方法？')).toBe('非') // 90006-01-021
    expect(cue('可經由性行為傳染的疾病何者為非？')).toBe('非') // 90012-02-055
    expect(cue('下列何者為非破壞檢測？')).toBeNull() // constructed: 非破壞 is a prefix
  })

  it('leaves ambiguous 非常 unmarked', () => {
    // 22100-03-325 means 非 + 常見, but 非常 is usually "very"; a wrong mark is worse than none.
    expect(cue('下列選項何者非常見天然輻射源？')).toBeNull()
  })

  it('ignores a cue that is the topic, not the ask', () => {
    expect(cue('試算表不平衡時，檢查其錯誤次序，若採逆查法應先查')).toBeNull() // 14900-02-186
    expect(cue('依據「建築物屋內外電信設備設置技術規範」規定，由工作區內用戶設備到配線箱（室）內設備的距離不可超過多少距離？')).toBeNull() // 17200-02-026
    expect(cue('不能用其他任何單色混合而形成的色彩是指')).toBeNull() // 10000-04-021
    expect(cue('廚房工作不可配戴飾物是何原因？可以')).toBeNull() // 14000-10-005
    expect(cue('試算表如不平衡，對於錯誤的檢查一般多採何種方式？')).toBeNull() // 14900-02-155
    expect(cue('帳列應付利息$3,600，經查溢列$600，則同一年度內發現錯誤之更正分錄為')).toBeNull() // 14900-02-152
  })

  it('ignores negations inside the description', () => {
    expect(cue('下列安全服務類別中，何者主要是要求系統必須確保資訊不會外洩，包括不被竊聽和不被監控流量？')).toBeNull() // 12000-02-085
    expect(cue('依就業服務法規定，雇主招募或僱用勞工，違反求職人或員工之意思，留置其國民身分證、工作憑證或其他證明文件，或要求提供非屬就業所需之隱私資料，應處雇主新臺幣多少元之罰鍰？')).toBeNull() // 19500-01-117
    expect(cue('食物中毒的定義（肉毒桿菌中毒除外）是')).toBeNull() // 07602-10-014
  })

  it('does not read 不可或缺 as a negation', () => {
    expect(cue('下列何者為主機與週邊設備溝通時不可或缺之管道？')).toBeNull() // 11800-01-048
    expect(cue('公制車床車削英制螺紋或英制車床車製公制螺紋，其搭配齒輪系時，不可缺少')).toBeNull() // 18300-05-111
  })

  it('ignores limits, closing-word mismatches and property descriptions', () => {
    expect(cue('引擎起動馬達，每次最長時間不可超過')).toBeNull() // 07002-01-048
    expect(cue('蒐集、處理或利用，但下列何種情形非個人資料保護法所列例外情形？')).toBeNull() // constructed after 22600-04-022
    expect(cue('下列何種記憶體更新資料時不需使用燒錄器，而其燒寫資料是以區塊為單位？')).toBeNull() // 12000-04-015
    expect(cue('下列何種類型的 PROM 可以不需要從腳座上移開，即可進行清除或更新其內部儲存資料？')).toBeNull() // 11700-07-041
    expect(cue('植物油大多為不飽和油脂，但除了下列哪一種油脂除外')).toBe('除外') // 07601-07-072
  })

  it('returns the exact span in the original prompt', () => {
    const prompt = '下列何者非為防範有害物食入之方法？'
    const found = findNegationCue(prompt)!
    expect(prompt.slice(found.start, found.end)).toBe('非')
  })
})
