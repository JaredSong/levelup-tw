// Splits an AI explanation into its labelled parts (為什麼 / 規則 / 記憶點 / 答案)
// so the practice screen can lay them out, with the 記憶點 as the takeaway.
// Anything it can't place stays as plain lines, so no model output is dropped.

export interface ExplanationRow {
  label: string
  text: string
}

export interface ExplanationParts {
  rows: ExplanationRow[]
  memo: string | null
  extra: string[]
}

// "- **為什麼:** 本文", "**為什麼**：本文", "為什麼: **粗體本文**" all count.
const LABEL_LINE = /^(?:[-*•]\s*)?(\*\*)?(為什麼|規則|答案|記憶點)(\*\*)?\s*[:：]\s*(.*)$/

export function parseExplanation(text: string): ExplanationParts | null {
  const rows: ExplanationRow[] = []
  const extra: string[] = []
  let memo: string | null = null
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const match = line.match(LABEL_LINE)
    if (!match) {
      extra.push(line)
      continue
    }
    const [, openBold, label, closeBold, rest] = match
    // "**為什麼:**" closes its bold after the colon; drop that marker, keep body bold.
    const body = (openBold && !closeBold ? rest.replace(/^\*\*\s*/, '') : rest).trim()
    if (label === '記憶點') memo = body
    else rows.push({ label, text: body })
  }
  // Free-form styles (比喻, 簡單, 深入) carry no labels — show them as written.
  if (!rows.length && memo === null) return null
  return { rows, memo, extra }
}
