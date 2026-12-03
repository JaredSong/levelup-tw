import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { collectData } from './backup'

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

describe('backup export', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('never writes the learner\'s own AI key or model into a backup file', async () => {
    const storage = memoryStorage()
    storage.setItem('level-b-ai-provider', 'openai')
    storage.setItem('level-up-ai-key:openai', 'secret-key')
    storage.setItem('level-up-ai-model:openai', 'gpt-x')
    vi.stubGlobal('localStorage', storage)

    const { local } = await collectData()

    expect(local['level-b-ai-provider']).toBe('openai')
    expect(JSON.stringify(local)).not.toContain('secret-key')
    expect(Object.keys(local).some((key) => key.startsWith('level-up-ai-'))).toBe(false)
  })
})
