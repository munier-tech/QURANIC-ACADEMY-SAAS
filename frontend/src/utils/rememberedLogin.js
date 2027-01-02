const STORAGE_KEY = 'qa-remembered-login'
const VERSION = 1
const MAX_IDENTIFIER_LENGTH = 254

const getStorage = () => {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage
  } catch {
    return null
  }
}

export function getRememberedLoginIdentifier() {
  const storage = getStorage()
  if (!storage) return ''

  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return ''

    let identifier
    try {
      const parsed = JSON.parse(raw)
      identifier = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed.identifier
        : undefined
    } catch {
      return ''
    }

    if (typeof identifier !== 'string') return ''
    const trimmed = identifier.trim()
    if (!trimmed || trimmed.length > MAX_IDENTIFIER_LENGTH) return ''
    return trimmed
  } catch {
    return ''
  }
}

export function saveRememberedLoginIdentifier(identifier) {
  const storage = getStorage()
  if (!storage) return

  const value = String(identifier ?? '').trim()
  if (!value) {
    clearRememberedLoginIdentifier()
    return
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: VERSION, identifier: value, savedAt: Date.now() })
    )
  } catch {
    return undefined
  }
}

export function clearRememberedLoginIdentifier() {
  const storage = getStorage()
  if (!storage) return

  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    return undefined
  }
}