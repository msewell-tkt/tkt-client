<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ToggleSwitch from 'primevue/toggleswitch'
import { itemNameService } from '../services/ItemNameService'
import { propertyService, type ServiceItem } from '../services/PropertyService'
import { hasDispatcherRole, seesCosts } from '../constants/roles'
import { loadSession } from '../session'
import { languageName } from '../utils/languages'
import AutoTranslationToggle from './AutoTranslationToggle.vue'

const props = defineProps<{ propertyId: string }>()
const visible = defineModel<boolean>('visible', { required: true })
/** The item being edited; a null `id` is a new one. */
const item = defineModel<ServiceItem | null>('item', { required: true })
const emit = defineEmits<{ saved: [item: ServiceItem] }>()

/** Dispatchers and Admins see and edit the other languages. */
const showCosts = ref(false)
loadSession().then((session) => { showCosts.value = seesCosts(session.roles) }).catch(() => undefined)
const namer = ref(false)
/** The tenant's languages, and each item's names in them by lower-case English. */
const languages = ref<string[]>([])
/** Null until loaded: without it, saving could wipe a name we never saw. */
const names = ref<Map<string, Record<string, string>> | null>(null)
const namesError = ref('')
/** Names "Auto translation" is off for. */
const manual = ref(new Set<string>())
/** The toggle once the user has used it; until then it follows the name. */
const chosen = ref<boolean | null>(null)
const autoTranslate = computed({
  get: () => chosen.value ?? !manual.value.has(key(item.value?.name ?? '')),
  set: (value: boolean) => { chosen.value = value },
})
/** What the user has typed, by language. */
const typed = ref<Record<string, string>>({})
const saving = ref(false)
const error = ref('')

const key = (name: string) => name.trim().toLowerCase()

/** The translation of the name as it is now, fetched to show in the box before saving. */
const preview = ref<{ name: string; texts: Record<string, string> } | null>(null)
const translatingName = ref(false)
const previewFailed = ref(false)
let pending: Promise<void> = Promise.resolve()
/** Raised for every request and every newly opened item, so a late answer is dropped. */
let request = 0

const stored = (language: string) => names.value?.get(key(item.value?.name ?? ''))?.[language]
const previewed = (language: string) =>
  autoTranslate.value && preview.value?.name === key(item.value?.name ?? '') ? preview.value.texts[language] : undefined

function translation(language: string): string {
  return typed.value[language] ?? stored(language) ?? previewed(language) ?? ''
}

/**
 * Fills the other box from the one that was typed in: the Spanish from the name, or the name when only the Spanish was
 * typed. A name typed in Spanish moves to the Spanish box and is replaced by its English, as it is saved.
 */
function translate() {
  const draft = item.value
  if (!draft || !autoTranslate.value || !names.value) return
  const name = draft.name.trim()
  const fromBox = name ? '' : languages.value.map((language) => typed.value[language]?.trim()).find(Boolean) ?? ''
  const source = name || fromBox
  // what the user typed or the workspace already has is left alone
  if (!source || (name && languages.value.every((language) => typed.value[language] !== undefined || stored(language) || previewed(language)))) return
  const current = ++request
  translatingName.value = true
  previewFailed.value = false
  pending = itemNameService.preview(source)
    .then((result) => {
      if (current !== request || !result || item.value !== draft || draft.name.trim() !== name) return
      const english = result.texts.en?.trim()
      if (!english) return
      if (!name || result.language !== 'en') draft.name = english
      // Spanish typed as the name stays exactly as typed
      const texts = name && result.language !== 'en' ? { ...result.texts, [result.language]: name } : result.texts
      preview.value = { name: key(draft.name), texts }
    })
    .catch(() => {
      if (current === request) previewFailed.value = true
    })
    .finally(() => {
      if (current === request) translatingName.value = false
    })
}

watch(autoTranslate, (on) => {
  if (on) translate()
})

async function loadNames() {
  namesError.value = ''
  names.value = null
  languages.value = []
  if (!namer.value) return
  try {
    const loaded = await itemNameService.itemNames()
    languages.value = loaded.languages
    manual.value = new Set(loaded.items.filter((entry) => !entry.autoTranslate).map((entry) => key(entry.name)))
    names.value = new Map(loaded.items.map((entry) => [key(entry.name), entry.translations]))
    translate()
  } catch (reason) {
    namesError.value = reason instanceof Error ? reason.message : 'Couldn’t load the names in other languages.'
  }
}

watch(visible, (open) => {
  if (!open) return
  typed.value = {}
  preview.value = null
  previewFailed.value = false
  translatingName.value = false
  request++
  pending = Promise.resolve()
  chosen.value = null
  manual.value = new Set()
  error.value = ''
  void loadNames()
})

async function save() {
  const draft = item.value
  if (!draft || saving.value) return
  saving.value = true
  // the button may have been clicked while the translation was on its way
  await pending
  saving.value = false
  if (item.value !== draft) return
  if (!draft.name.trim()) {
    error.value = 'A service item needs a name.'
    return
  }
  // only what was typed: the rest is translated automatically, and must not be blanked here
  const wanted = languages.value
    .filter((language) => language in typed.value || (!stored(language) && previewed(language) !== undefined))
    .map((language) => ({ language, text: translation(language).trim() }))
  saving.value = true
  error.value = ''
  try {
    const saved = await propertyService.saveServiceItem(props.propertyId, { ...draft, name: draft.name.trim(), autoTranslate: languages.value.length ? autoTranslate.value : undefined })
    // keeps the id, so trying again after a failed name save updates the item instead of adding a second one
    item.value = { ...saved }
    emit('saved', saved)
    for (const { language, text } of wanted) {
      if (text !== (names.value?.get(key(saved.name))?.[language] ?? '')) await itemNameService.save(saved.name, language, text)
    }
    visible.value = false
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save the service item.'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  namer.value = await loadSession().then((session) => hasDispatcherRole(session.roles)).catch(() => false)
})
</script>

<template>
  <Drawer v-model:visible="visible" position="right" :header="item?.id ? 'Edit service item' : 'New service item'" class="!w-[min(420px,100vw)]">
    <form v-if="item" class="grid gap-5 [&_label]:grid [&_label]:gap-2 [&_label]:text-[.78rem] [&_label]:font-bold [&_label]:text-[#465064] dark:[&_label]:text-[#8c95a6] [&_.p-inputtext]:w-full [&_.p-inputnumber]:w-full" @submit.prevent="save">
      <label>{{ languages.length ? 'English name' : 'Name' }}<InputText v-model="item.name" placeholder="e.g. Full paint" maxlength="128" @blur="translate" /></label>
      <AutoTranslationToggle v-if="languages.length" v-model="autoTranslate" />
      <label v-for="language in languages" :key="language">{{ languageName(language) }} name
        <InputText :model-value="translation(language)" :lang="language" maxlength="128" :placeholder="translatingName ? 'Translating…' : ''" @update:model-value="typed[language] = $event ?? ''" @blur="translate" />
      </label>
      <small v-if="languages.length" class="-mt-3 text-[#858e9f] dark:text-[#788295]">Shared by every property with an item of this name. With Auto translation on, type the name in either language and leave the other box empty; a box left empty is filled in for you. Turn it off to keep one blank.</small>
      <small v-if="previewFailed" class="-mt-3 text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small>
      <Message v-if="namesError" severity="warn" :closable="false">{{ namesError }} You can still save the item.</Message>
      <label v-if="showCosts">Cost<InputNumber v-model="item.cost" mode="currency" currency="USD" locale="en-US" /></label>
      <label>List price<InputNumber v-model="item.list" mode="currency" currency="USD" locale="en-US" /></label>
      <label class="!flex cursor-pointer items-center"><ToggleSwitch v-model="item.extra" /> Extra (add-on item)</label>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <div class="flex justify-end gap-3 border-t border-[#e8ebf1] dark:border-[#272f3f] pt-5">
        <Button type="button" label="Cancel" severity="secondary" text @click="visible = false" />
        <Button type="submit" icon="pi pi-check" :label="item.id ? 'Save item' : 'Add item'" :loading="saving" :disabled="!item.name.trim()" />
      </div>
    </form>
  </Drawer>
</template>
