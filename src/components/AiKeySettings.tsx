import { ExternalLink, PlugZap, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { readAiKey, readAiModel, readAiProvider, saveAiKey, saveAiModel, saveAiProvider } from '../ai/aiSettings'
import { AI_PROVIDERS, DEFAULT_AI_MODELS, listOwnKeyModels, testOwnKey, type AiModelOption, type AiProvider } from '../ai/explain'
import { zhTW } from '../i18n/zh-TW'
import { SettingsFold } from './SettingsFold'

const PROVIDER_NAMES: Record<AiProvider, string> = { openai: 'OpenAI', anthropic: 'Claude', gemini: 'Gemini' }
const KEY_PAGES: Record<AiProvider, string> = {
  openai: 'https://platform.openai.com/api-keys',
  anthropic: 'https://console.anthropic.com/settings/keys',
  gemini: 'https://aistudio.google.com/apikey',
}

type TestState = { kind: 'idle' } | { kind: 'testing' } | { kind: 'ok' } | { kind: 'error'; message: string }
type ModelListState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'ready'; options: AiModelOption[] } | { kind: 'error' }

// The learner's own key, kept on this device only (src/ai/aiSettings.ts). The
// accuracy disclaimer lives here, once, where the learner turns AI on.
export function AiKeySettings() {
  const [provider, setProvider] = useState<AiProvider>(() => readAiProvider())
  const [apiKey, setApiKey] = useState(() => readAiKey(readAiProvider()))
  const [model, setModel] = useState(() => readAiModel(readAiProvider()))
  const [test, setTest] = useState<TestState>({ kind: 'idle' })
  const [models, setModels] = useState<ModelListState>({ kind: 'idle' })
  const t = zhTW.stats
  const name = PROVIDER_NAMES[provider]
  const trimmedKey = apiKey.trim()

  // Load the models this key can call, shortly after the key stops changing.
  useEffect(() => {
    if (!trimmedKey) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      setModels({ kind: 'loading' })
      listOwnKeyModels(provider, trimmedKey)
        .then((options) => { if (!cancelled) setModels({ kind: 'ready', options }) })
        .catch(() => { if (!cancelled) setModels({ kind: 'error' }) })
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [provider, trimmedKey])

  const fetched = trimmedKey && models.kind === 'ready' ? models.options : []
  const modelOptions = fetched.filter((option) => option.id !== DEFAULT_AI_MODELS[provider])
  // Keep a saved choice visible even before (or without) the account list.
  if (model && !modelOptions.some((option) => option.id === model)) modelOptions.unshift({ id: model, label: model })

  const chooseProvider = (next: AiProvider) => {
    saveAiProvider(next)
    setProvider(next)
    setApiKey(readAiKey(next))
    setModel(readAiModel(next))
    setModels({ kind: 'idle' })
    setTest({ kind: 'idle' })
  }

  const runTest = async () => {
    setTest({ kind: 'testing' })
    try {
      await testOwnKey({ provider, apiKey: apiKey.trim(), model })
      setTest({ kind: 'ok' })
    } catch (error) {
      setTest({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  }

  return (
    <SettingsFold summary={apiKey.trim() ? t.aiStatusOn(name) : t.aiStatusOff} title={t.aiEyebrow} tone={apiKey.trim() ? 'ok' : undefined}>
      <section className="ai-key-settings">
        <p className="ai-hint">{t.aiHint}</p>
        <p className="ai-disclaimer">{t.aiDisclaimer}</p>
        <div className="provider-toggle" role="group" aria-label={t.aiProviderLabel}>
          {AI_PROVIDERS.map((value) => (
            <button aria-pressed={provider === value} className={provider === value ? 'active' : ''} key={value} onClick={() => chooseProvider(value)} type="button">
              {PROVIDER_NAMES[value]}
            </button>
          ))}
        </div>
        <label>
          <span>{t.aiKeyLabel(name)}</span>
          <input
            autoComplete="off"
            onChange={(event) => {
              setApiKey(event.target.value)
              saveAiKey(provider, event.target.value)
              setTest({ kind: 'idle' })
            }}
            placeholder={t.aiKeyPlaceholder}
            spellCheck={false}
            type="password"
            value={apiKey}
          />
        </label>
        <a className="ai-get-key" href={KEY_PAGES[provider]} rel="noreferrer" target="_blank">{t.aiGetKey(name)} <ExternalLink size={13} /></a>
        <label>
          <span>{t.aiModelLabel}</span>
          <select
            onChange={(event) => {
              setModel(event.target.value)
              saveAiModel(provider, event.target.value)
              setTest({ kind: 'idle' })
            }}
            value={model}
          >
            <option value="">{t.aiModelRecommended(DEFAULT_AI_MODELS[provider])}</option>
            {modelOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label === option.id ? option.id : `${option.label} · ${option.id}`}</option>
            ))}
          </select>
        </label>
        <p className="ai-model-note">
          {!apiKey.trim() ? t.aiModelNeedsKey : models.kind === 'loading' ? t.aiModelLoading : models.kind === 'error' ? t.aiModelListFailed : t.aiModelFromAccount}
        </p>
        <p className="ai-privacy">{t.aiKeyPrivacy}</p>
        <div className="ai-key-actions">
          <button className="secondary-action" disabled={!apiKey.trim() || test.kind === 'testing'} onClick={() => void runTest()} type="button">
            <PlugZap size={17} /> {test.kind === 'testing' ? t.aiTesting : t.aiTest}
          </button>
          {apiKey.trim() ? (
            <button
              className="secondary-action"
              onClick={() => {
                saveAiKey(provider, '')
                setApiKey('')
                setTest({ kind: 'idle' })
              }}
              type="button"
            >
              <Trash2 size={17} /> {t.aiRemoveKey}
            </button>
          ) : null}
        </div>
        {test.kind === 'ok' ? <p className="backup-msg">{t.aiTestOk}</p> : null}
        {test.kind === 'error' ? <p className="backup-msg inline-error">{t.aiTestFailed(test.message)}</p> : null}
      </section>
    </SettingsFold>
  )
}
