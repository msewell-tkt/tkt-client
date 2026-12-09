import { ref, watch, type Ref } from 'vue'

const PREFIX = 'tkt-filter-'

// Search boxes used to be remembered here too; forget what browsers saved so it doesn't linger.
try {
  for (const key of ['tenants-search', 'users-search', 'jobs-search', 'properties-search']) localStorage.removeItem(PREFIX + key)
} catch {
  // storage unavailable
}

/**
 * A ref that remembers its value between sessions in localStorage (JSON). The stored value is used only when it has the
 * same type as `initial`; storage that is missing or unavailable just leaves the ref as an ordinary one.
 */
export function persistedRef<T>(key: string, initial: T): Ref<T> {
  const storageKey = PREFIX + key
  let start = initial
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored !== null) {
      const value = JSON.parse(stored)
      const sameKind = Array.isArray(initial) ? Array.isArray(value) : typeof value === typeof initial
      if (sameKind) start = value as T
    }
  } catch {
    // unreadable or unavailable: start from the default
  }
  const state = ref(start) as Ref<T>
  watch(state, (value) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      // the filter just won't persist
    }
  }, { deep: true })
  return state
}
