<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import SelectButton from 'primevue/selectbutton'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import AppHeader from '../components/AppHeader.vue'
import SettingsMenu from '../components/SettingsMenu.vue'
import { itemNameService, type ItemName } from '../services/ItemNameService'
import { languageName } from '../utils/languages'

interface Row {
  name: string
  text: string
  /** What the server has, to tell whether there is anything to save. */
  saved: string
  state: '' | 'saving' | 'saved'
}

const languages = ref<string[]>([])
const language = ref('')
const items = ref<ItemName[]>([])
const rows = ref<Row[]>([])
const loading = ref(true)
const error = ref('')
const search = ref('')
const missingOnly = ref(false)
/** The rows shown when "only missing" was ticked, so a row does not vanish as soon as it is filled in. */
const wanted = ref(new Set<string>())

const missing = computed(() => rows.value.filter((row) => !row.saved).length)
const shown = computed(() => {
  const term = search.value.trim().toLowerCase()
  return rows.value.filter((row) =>
    (!missingOnly.value || wanted.value.has(row.name)) &&
    (!term || row.name.toLowerCase().includes(term) || row.text.toLowerCase().includes(term)))
})

function filterMissing() {
  wanted.value = new Set(rows.value.filter((row) => !row.saved).map((row) => row.name))
}

function showLanguage(code: string) {
  language.value = code
  rows.value = items.value.map((item) => {
    const text = item.translations[code] ?? ''
    return { name: item.name, text, saved: text, state: '' as const }
  })
  filterMissing()
}

async function save(row: Row) {
  const text = row.text.trim()
  if (text === row.saved || row.state === 'saving') return
  const code = language.value
  row.state = 'saving'
  error.value = ''
  try {
    await itemNameService.save(row.name, code, text)
    row.saved = text
    row.state = 'saved'
    const item = items.value.find((entry) => entry.name === row.name)
    if (item) item.translations[code] = text
  } catch (reason) {
    row.state = ''
    error.value = reason instanceof Error ? reason.message : 'Something went wrong.'
  }
}

onMounted(async () => {
  try {
    const loaded = await itemNameService.itemNames()
    languages.value = loaded.languages
    items.value = loaded.items
    if (loaded.languages[0]) showLanguage(loaded.languages[0])
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load service item names.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#f7f8fc] dark:bg-[#0d0f17]">
    <AppHeader />
    <main class="mx-auto w-full max-w-[760px] px-4 py-8">
      <h1 class="mt-0 mb-4 text-[1.9rem] tracking-[-.04em]">Settings</h1>
      <SettingsMenu />

      <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">Service item names</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
          Phone apps set to one of your languages show these names, and Spanish schedule emails use the Spanish ones. One entry covers that item on every property. Items without one show in English. A name is saved when you leave its box; clear the box to remove it.
        </p>
        <Message v-if="error" severity="error" :closable="false" class="mb-4">{{ error }}</Message>
        <div v-if="loading" class="grid place-items-center p-8"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
        <p v-else-if="!error && !languages.length" class="text-sm text-[#8a93a5] dark:text-[#717c91]">No other languages yet. Pick them under <RouterLink to="/settings">Settings → General</RouterLink>.</p>
        <p v-else-if="!rows.length" class="text-sm text-[#8a93a5] dark:text-[#717c91]">No service items yet. Add them to a property first.</p>
        <template v-else>
          <SelectButton v-if="languages.length > 1" :model-value="language" :options="languages" :option-label="languageName" :allow-empty="false" aria-label="Language" class="mb-3" @update:model-value="showLanguage($event)" />
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <InputText v-model="search" placeholder="Search" aria-label="Search names" class="flex-1" />
            <label class="flex items-center gap-2 text-sm"><input v-model="missingOnly" type="checkbox" @change="filterMissing">Only missing ({{ missing }})</label>
          </div>
          <ul class="m-0 list-none p-0">
            <li v-for="row in shown" :key="row.name" class="grid grid-cols-[1fr_1fr_1.25rem] items-center gap-3 border-b border-[#e4e7ee] dark:border-[#272e3f] py-2">
              <span class="min-w-0 break-words text-sm">{{ row.name }}</span>
              <InputText v-model="row.text" maxlength="128" :lang="language" :aria-label="`${languageName(language)} for ${row.name}`" fluid @blur="save(row)" @keydown.enter="save(row)" @input="row.state = ''" />
              <i v-if="row.state === 'saving'" class="pi pi-spin pi-spinner text-[#8a93a5]" aria-label="Saving" />
              <i v-else-if="row.state === 'saved'" class="pi pi-check text-green-600" aria-label="Saved" />
            </li>
          </ul>
          <p v-if="!shown.length" class="text-sm text-[#8a93a5] dark:text-[#717c91]">Nothing matches.</p>
        </template>
      </section>
    </main>
  </div>
</template>
