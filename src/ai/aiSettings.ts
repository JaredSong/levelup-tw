import { AI_PROVIDERS, type AiProvider, type OwnKeyConfig } from './explain'

// The provider choice is a harmless preference and still syncs (storage/merge.ts).
// Keys and model names are per-device secrets: they are never in a backup, never
// synced, and "leave this device" wipes them (storage/leaveProfile.ts).
export const AI_PROVIDER_KEY = 'level-b-ai-provider'
export const AI_API_KEY_PREFIX = 'level-up-ai-key:'
export const AI_MODEL_PREFIX = 'level-up-ai-model:'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const isProvider = (value: string | null): value is AiProvider => AI_PROVIDERS.includes(value as AiProvider)

export function readAiProvider(storage: Pick<Storage, 'getItem'> = localStorage): AiProvider {
  const saved = storage.getItem(AI_PROVIDER_KEY)
  return isProvider(saved) ? saved : 'openai'
}

export function saveAiProvider(provider: AiProvider, storage: Store = localStorage) {
  storage.setItem(AI_PROVIDER_KEY, provider)
}

export function readAiKey(provider: AiProvider, storage: Pick<Storage, 'getItem'> = localStorage): string {
  return storage.getItem(AI_API_KEY_PREFIX + provider)?.trim() ?? ''
}

export function readAiModel(provider: AiProvider, storage: Pick<Storage, 'getItem'> = localStorage): string {
  return storage.getItem(AI_MODEL_PREFIX + provider)?.trim() ?? ''
}

export function saveAiKey(provider: AiProvider, apiKey: string, storage: Store = localStorage) {
  const value = apiKey.trim()
  if (value) storage.setItem(AI_API_KEY_PREFIX + provider, value)
  else storage.removeItem(AI_API_KEY_PREFIX + provider)
}

export function saveAiModel(provider: AiProvider, model: string, storage: Store = localStorage) {
  const value = model.trim()
  if (value) storage.setItem(AI_MODEL_PREFIX + provider, value)
  else storage.removeItem(AI_MODEL_PREFIX + provider)
}

/** The selected provider's key, or null when AI is off on this device. */
export function readOwnKeyConfig(storage: Pick<Storage, 'getItem'> = localStorage): OwnKeyConfig | null {
  const provider = readAiProvider(storage)
  const apiKey = readAiKey(provider, storage)
  if (!apiKey) return null
  return { provider, apiKey, model: readAiModel(provider, storage) || undefined }
}

export function isAiConfigured(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  return readOwnKeyConfig(storage) !== null
}
