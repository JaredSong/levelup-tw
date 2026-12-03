import { describe, expect, it } from 'vitest'
import { SYNC_LOCAL_KEYS } from '../storage/merge'
import { AI_API_KEY_PREFIX, AI_MODEL_PREFIX, isAiConfigured, readOwnKeyConfig, saveAiKey, saveAiModel, saveAiProvider } from './aiSettings'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }
}

describe('own AI key settings', () => {
  it('is off until the chosen provider has a key', () => {
    const storage = memoryStorage()
    expect(isAiConfigured(storage)).toBe(false)
    saveAiKey('anthropic', 'claude-key', storage)
    expect(isAiConfigured(storage)).toBe(false) // provider still defaults to OpenAI
    saveAiProvider('anthropic', storage)
    expect(readOwnKeyConfig(storage)).toEqual({ provider: 'anthropic', apiKey: 'claude-key', model: undefined })
  })

  it('keeps one key per provider, so switching back does not lose it', () => {
    const storage = memoryStorage()
    saveAiKey('openai', ' openai-key ', storage)
    saveAiKey('gemini', 'gemini-key', storage)
    saveAiModel('gemini', 'gemini-2.5-pro', storage)
    saveAiProvider('gemini', storage)
    expect(readOwnKeyConfig(storage)).toEqual({ provider: 'gemini', apiKey: 'gemini-key', model: 'gemini-2.5-pro' })
    saveAiProvider('openai', storage)
    expect(readOwnKeyConfig(storage)).toEqual({ provider: 'openai', apiKey: 'openai-key', model: undefined })
  })

  it('removes the key when the field is cleared', () => {
    const storage = memoryStorage()
    saveAiKey('openai', 'k', storage)
    saveAiKey('openai', '   ', storage)
    expect(storage.getItem(`${AI_API_KEY_PREFIX}openai`)).toBeNull()
    expect(isAiConfigured(storage)).toBe(false)
  })

  it('never syncs keys or model names to the cloud', () => {
    for (const key of SYNC_LOCAL_KEYS) {
      expect(key.startsWith(AI_API_KEY_PREFIX)).toBe(false)
      expect(key.startsWith(AI_MODEL_PREFIX)).toBe(false)
    }
  })
})
