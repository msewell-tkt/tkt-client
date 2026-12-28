<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import AppHeader from '../components/AppHeader.vue'
import SettingsMenu from '../components/SettingsMenu.vue'
import TimeZoneSelect from '../components/TimeZoneSelect.vue'
import { hasAdminRole } from '../constants/roles'
import { loadSession } from '../session'
import { tenantSettingsService } from '../services/TenantSettingsService'
import SelectButton from 'primevue/selectbutton'
import ToggleSwitch from 'primevue/toggleswitch'
import { formatInZone, setTenantTimeZone } from '../utils/timeZone'
import { languageName } from '../utils/languages'
import { setThemeMode, themeMode, type ThemeMode } from '../utils/theme'

const themeOptions: { label: string; value: ThemeMode }[] = [
  { label: 'Auto', value: 'auto' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
]

const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const saved = ref(false)
const canEdit = ref(false)
const tenantName = ref('')
const savedZone = ref('')
const timeZone = ref('')
const languages = ref<string[]>([])
const supportedLanguages = ref<string[]>([])
const savingLanguages = ref(false)
const languageError = ref('')

const changed = computed(() => !!timeZone.value && timeZone.value !== savedZone.value)
const preview = computed(() => {
  try {
    return formatInZone(new Date(), { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }, timeZone.value)
  } catch {
    return ''
  }
})

onMounted(async () => {
  try {
    const [session, settings] = await Promise.all([loadSession(), tenantSettingsService.load()])
    canEdit.value = hasAdminRole(session.roles)
    tenantName.value = settings.name
    savedZone.value = settings.timeZone
    timeZone.value = settings.timeZone
    languages.value = settings.languages
    supportedLanguages.value = settings.supportedLanguages
  } catch (reason) {
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load the settings.'
  } finally {
    loading.value = false
  }
})

async function toggleLanguage(code: string, on: boolean) {
  if (savingLanguages.value) return
  savingLanguages.value = true
  languageError.value = ''
  const wanted = on ? [...languages.value, code] : languages.value.filter((item) => item !== code)
  try {
    languages.value = (await tenantSettingsService.saveLanguages(wanted)).languages
  } catch (reason) {
    languageError.value = reason instanceof Error ? reason.message : 'Unable to save the languages.'
  } finally {
    savingLanguages.value = false
  }
}

async function save() {
  if (!changed.value || saving.value) return
  saving.value = true
  saveError.value = ''
  saved.value = false
  try {
    const settings = await tenantSettingsService.saveTimeZone(timeZone.value)
    savedZone.value = settings.timeZone
    timeZone.value = settings.timeZone
    // Every time on screen follows the new zone from here on.
    setTenantTimeZone(settings.timeZone)
    saved.value = true
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : 'Unable to save the time zone.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#f7f8fc] dark:bg-[#0d0f17]">
    <AppHeader />
    <main class="mx-auto w-full max-w-[760px] px-4 py-8">
      <h1 class="m-0 text-[1.9rem] tracking-[-.04em]">Settings</h1>
      <p class="mt-3 mb-6 text-[#717b8f] dark:text-[#8c94a5]">{{ tenantName ? `Settings for ${tenantName}.` : 'Settings for your workspace.' }}</p>

      <SettingsMenu />

      <div v-if="loading" class="grid place-items-center p-12"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
      <Message v-else-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>
      <section v-else class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">Time zone</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
          Every time in Turnkey Tracker is shown in this zone, on the web and in the mobile apps, and a scheduler day runs from midnight to midnight in it.
          Times are stored in UTC, so changing the zone never moves a job in time.
        </p>
        <Message v-if="saveError" severity="error" :closable="false" class="mb-4">{{ saveError }}</Message>
        <Message v-if="saved" severity="success" :closable="false" class="mb-4">Time zone saved.</Message>
        <label for="tenant-time-zone" class="mb-2 block text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]">Workspace time zone</label>
        <TimeZoneSelect v-model="timeZone" input-id="tenant-time-zone" :disabled="!canEdit || saving" />
        <p v-if="preview" class="mt-3 mb-0 text-sm text-[#697386] dark:text-[#7e879a]">It is now {{ preview }} there.</p>
        <p v-if="!canEdit" class="mt-3 mb-0 text-sm text-[#8a93a5] dark:text-[#717c91]">Only an Admin can change this.</p>
        <div v-else class="mt-5 flex justify-end">
          <Button type="button" label="Save" icon="pi pi-check" :disabled="!changed" :loading="saving" @click="save" />
        </div>
      </section>

      <section v-if="!loading && !loadError" class="mt-6 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">Languages</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
          Service items are named in English. Pick the other languages your team uses too: each gets its own name box on a service item,
          and job and property notes can be translated automatically. Turning one off hides its names without deleting them.
        </p>
        <Message v-if="languageError" severity="error" :closable="false" class="mb-4">{{ languageError }}</Message>
        <label v-for="code in supportedLanguages" :key="code" class="flex items-center gap-3 text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]">
          <ToggleSwitch :model-value="languages.includes(code)" :disabled="!canEdit || savingLanguages" @update:model-value="toggleLanguage(code, $event)" />
          {{ languageName(code) }}
        </label>
        <p v-if="!canEdit" class="mt-3 mb-0 text-sm text-[#8a93a5] dark:text-[#717c91]">Only an Admin can change this.</p>
      </section>

      <section class="mt-6 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">Appearance</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
          Auto follows your browser or device setting. Light and Dark stay fixed. This applies to this browser only.
        </p>
        <SelectButton :model-value="themeMode" :options="themeOptions" option-label="label" option-value="value" :allow-empty="false" aria-label="Appearance" @update:model-value="setThemeMode($event)" />
      </section>
    </main>
  </div>
</template>
