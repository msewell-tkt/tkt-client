import { computed, reactive, ref, watch, type Ref } from 'vue'
import { itemNameService } from '../services/ItemNameService'

/**
 * The Spanish box beside an English one. With "Auto translation" on, leaving either box fills the other; Spanish typed in
 * the English box moves to the Spanish one. What the user typed in the Spanish box is left alone.
 */
export function useBilingual(english: Ref<string>, auto: Ref<boolean>, note = false) {
  const value = ref('')
  const typed = ref(false)
  /** The English the Spanish was translated or saved for; it no longer shows once the English changes. */
  const source = ref('')
  const translating = ref(false)
  const failed = ref(false)
  let pending: Promise<void> = Promise.resolve()
  let request = 0

  const spanish = computed({
    get: () => (typed.value || !auto.value || source.value === english.value.trim() ? value.value : ''),
    set: (text: string) => {
      value.value = text
      typed.value = true
    },
  })

  function reset(savedSpanish = '') {
    request++
    pending = Promise.resolve()
    value.value = savedSpanish
    typed.value = false
    source.value = english.value.trim()
    translating.value = false
    failed.value = false
  }

  function translate() {
    if (!auto.value) return
    const first = english.value.trim()
    const second = spanish.value.trim()
    if (first ? second : !second) return
    const current = ++request
    translating.value = true
    failed.value = false
    pending = itemNameService.preview(first || second, note)
      .then((result) => {
        if (current !== request || !result || english.value.trim() !== first) return
        const toEnglish = result.texts.en?.trim()
        const toSpanish = result.texts.es?.trim()
        if (!toEnglish || !toSpanish) return
        if (!first) english.value = toEnglish
        else {
          // Spanish typed as the English stays exactly as typed
          if (result.language === 'es') english.value = toEnglish
          value.value = result.language === 'es' ? first : toSpanish
          typed.value = false
        }
        source.value = english.value.trim()
      })
      .catch(() => {
        if (current === request) failed.value = true
      })
      .finally(() => {
        if (current === request) translating.value = false
      })
  }

  watch(auto, (on) => {
    if (on) translate()
  })

  return reactive({ spanish, translating, failed, reset, translate, settled: () => pending })
}
