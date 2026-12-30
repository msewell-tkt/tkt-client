<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { tenantSettingsService } from '../services/TenantSettingsService'
import { useBilingual } from '../utils/bilingual'
import AutoTranslationToggle from '../components/AutoTranslationToggle.vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import ToggleSwitch from 'primevue/toggleswitch'
import { persistedRef } from '../utils/persistedRef'
import AppHeader from '../components/AppHeader.vue'
import ServiceItemDrawer from '../components/ServiceItemDrawer.vue'
import { seesCosts } from '../constants/roles'
import { fitPhoto } from '../utils/fitPhoto'
import { loadSession } from '../session'
import {
  propertyService,
  type Contact,
  type Property,
  type PropertyResource,
  type PropertyView,
  type ServiceItem,
} from '../services/PropertyService'

type EditorTab = 'info' | 'contacts' | 'services' | 'resources'

const search = ref('')
const showArchived = persistedRef('properties-archived', false)
const sortDirection = ref<'asc' | 'desc'>('asc')
const editorOpen = ref(false)
const activeTab = ref<EditorTab>('info')
const editing = ref<Property | null>(null)
const archiveOpen = ref(false)
const savedNotice = ref(false)
const saving = ref(false)
const saveError = ref('')
const loading = ref(true)
const loadError = ref('')
const propertyView = ref<PropertyView | null>(null)
const properties = ref<Property[]>([])

// Sub-resources of the property open in the editor, loaded from the API when it opens.
const contacts = ref<Contact[]>([])
const services = ref<ServiceItem[]>([])
const serviceOpen = ref(false)
const editingService = ref<ServiceItem | null>(null)

/** The workspace has Spanish on, so the notes have a Spanish box. */
const translating = ref(false)
tenantSettingsService.load().then((settings) => { translating.value = settings.languages.length > 0 }).catch(() => undefined)
const noteAuto = ref(true)
const noteEnglish = computed({ get: () => editing.value?.description ?? '', set: (text: string) => { if (editing.value) editing.value.description = text } })
const noteBoth = useBilingual(noteEnglish, noteAuto, true)

/** Puts the English notes in the Notes box and the Spanish beside it, whichever they were written in. */
function showNotes(property: Property) {
  noteAuto.value = property.autoTranslateDescription !== false
  const english = translating.value ? property.descriptionTranslations?.en : undefined
  const spanish = english ? property.description : property.descriptionTranslations?.es
  if (english) noteEnglish.value = english
  noteBoth.reset(spanish ?? '')
}
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const resources = ref<PropertyResource[]>([])
const deletingResource = ref<PropertyResource | null>(null)
/** The property whose image, or resources, are being uploaded or removed. */
const imageBusy = ref<string | null>(null)
const resourcesBusy = ref<string | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const resourceInput = ref<HTMLInputElement | null>(null)
const detailsLoading = ref(false)
const detailsError = ref('')
const rowSaving = ref<string | null>(null)

const states = ['Alabama', 'Florida', 'Georgia', 'North Carolina', 'South Carolina', 'Tennessee']
const tabs: Array<{ value: EditorTab; label: string; icon: string }> = [
  { value: 'info', label: 'Property info', icon: 'pi pi-building' },
  { value: 'contacts', label: 'Contacts', icon: 'pi pi-users' },
  { value: 'services', label: 'Service items', icon: 'pi pi-wrench' },
  { value: 'resources', label: 'Resources', icon: 'pi pi-images' },
]

/** Start-empty choice of the "copy service items from" picker. */
const START_EMPTY = ''
const cloneFromId = ref(START_EMPTY)
const cloneSourceOptions = computed(() => [
  { id: START_EMPTY, name: 'Start empty' },
  ...properties.value.filter((item) => item.id && !item.archived).map((item) => ({ id: item.id as string, name: item.name })),
])

const filteredProperties = computed(() => {
  const term = search.value.trim().toLowerCase()
  return properties.value
    .filter((item) => (item.archived === true) === showArchived.value)
    .filter((item) => !term || `${item.name} ${item.address1} ${item.city} ${item.postalCode}`.toLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name) * (sortDirection.value === 'asc' ? 1 : -1))
})

function message(reason: unknown, fallback: string): string {
  return reason instanceof Error && reason.message ? reason.message : fallback
}

function contactName(contact: Contact | null | undefined): string {
  if (!contact) return ''
  return [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.email || ''
}

function cloneProperty(item: Property): Property {
  return JSON.parse(JSON.stringify(item)) as Property
}

function flashSaved() {
  savedNotice.value = true
  window.setTimeout(() => { savedNotice.value = false }, 2500)
}

function startEditing(property: Property) {
  editing.value = property
  activeTab.value = 'info'
  savedNotice.value = false
  saveError.value = ''
  detailsError.value = ''
  cloneFromId.value = START_EMPTY
  contacts.value = []
  services.value = []
  resources.value = []
  deletingResource.value = null
  if (editing.value) showNotes(editing.value)
  editorOpen.value = true
}

async function openProperty(item: Property) {
  startEditing(cloneProperty(item))
  if (item.id) await loadDetails(item.id)
}

function addProperty() {
  startEditing({
    id: null, name: '', description: '', address1: '', address2: '', city: '', state: 'Georgia',
    postalCode: '', phone: '', requiresApproval: false, securityCode: '', primaryContact: null, image: '', archived: false, notifyDayBefore: false,
  })
}

async function loadDetails(propertyId: string) {
  detailsLoading.value = true
  detailsError.value = ''
  try {
    const [loadedContacts, loadedServices, loadedResources] = await Promise.all([
      propertyService.contacts(propertyId),
      propertyService.serviceItems(propertyId),
      propertyService.resources(propertyId),
    ])
    if (editing.value?.id !== propertyId) return
    contacts.value = loadedContacts
    services.value = loadedServices
    resources.value = loadedResources
  } catch (reason) {
    detailsError.value = message(reason, 'Couldn’t load property details.')
  } finally {
    detailsLoading.value = false
  }
}

function upsertProperty(saved: Property) {
  const index = properties.value.findIndex((item) => item.id === saved.id)
  if (index >= 0) properties.value[index] = saved
  else properties.value.push(saved)
}

async function saveProperty(): Promise<boolean> {
  if (!editing.value?.name?.trim()) return false
  saving.value = true
  saveError.value = ''
  try {
    await noteBoth.settled()
    if (!editing.value) return false
    const english = editing.value.description?.trim() ?? ''
    const spanish = translating.value ? noteBoth.spanish.trim() : ''
    // the server cleans these too; trimming here keeps the form in step with what is saved
    const draft = {
      ...editing.value,
      name: editing.value.name.trim(),
      // Spanish alone is the note
      description: english || spanish,
      descriptionTranslations: english && spanish ? { es: spanish } : undefined,
      autoTranslateDescription: translating.value ? noteAuto.value : undefined,
      phone: editing.value.phone?.trim() ?? '',
    }
    const saved = await propertyService.save(draft, cloneFromId.value || null)
    editing.value = cloneProperty(saved)
    showNotes(saved)
    upsertProperty(saved)
    flashSaved()
    return true
  } catch (reason) {
    saveError.value = message(reason, 'Unable to save property.')
    return false
  } finally {
    saving.value = false
  }
}

// Contacts

function addContact() {
  contacts.value.push({ id: null, email: '', firstName: '', lastName: '', phone: '' })
}

async function saveContact(index: number) {
  const propertyId = editing.value?.id
  const contact = contacts.value[index]
  if (!propertyId || !contact) return
  if (!contact.email.trim()) {
    saveError.value = 'A contact needs an email address.'
    return
  }
  rowSaving.value = `contact-${index}`
  saveError.value = ''
  try {
    contacts.value[index] = await propertyService.saveContact(propertyId, contact)
    flashSaved()
  } catch (reason) {
    saveError.value = message(reason, 'Unable to save the contact.')
  } finally {
    rowSaving.value = null
  }
}

function isPrimaryContact(contact: Contact): boolean {
  return Boolean(contact.id) && editing.value?.primaryContact?.id === contact.id
}

async function makePrimaryContact(contact: Contact) {
  if (!editing.value || !contact.id || isPrimaryContact(contact)) return
  const previous = editing.value.primaryContact
  editing.value.primaryContact = contact
  if (!await saveProperty() && editing.value) editing.value.primaryContact = previous
}

// Service items

function openService(item?: ServiceItem) {
  // a copy, so closing without saving leaves the list alone
  editingService.value = item ? { ...item } : { id: null, name: '', cost: null, list: null, extra: false }
  serviceOpen.value = true
}

function upsertService(saved: ServiceItem) {
  const index = services.value.findIndex((item) => item.id === saved.id)
  if (index >= 0) services.value[index] = saved
  else services.value.push(saved)
  flashSaved()
}

// The property's image and its resources. Both are saved as soon as they are chosen, apart from the form.

const IMAGE_TYPES = 'image/png,image/jpeg,image/gif,image/webp'

/** Takes the files chosen, leaving the input ready for the same ones again. */
function chosenFiles(event: Event): File[] {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  return files
}

/** Takes in just the image, so what is typed in the form and not yet saved stays. */
function showImage(propertyId: string, image: string) {
  const listed = properties.value.find((item) => item.id === propertyId)
  if (listed) listed.image = image
  if (editing.value?.id === propertyId) editing.value.image = image
}

async function changeImage(action: (propertyId: string) => Promise<Property>, fallback: string) {
  const propertyId = editing.value?.id
  if (!propertyId || imageBusy.value) return
  imageBusy.value = propertyId
  saveError.value = ''
  try {
    showImage(propertyId, (await action(propertyId)).image ?? '')
    flashSaved()
  } catch (reason) {
    saveError.value = message(reason, fallback)
  } finally {
    imageBusy.value = null
  }
}

async function uploadImage(event: Event) {
  const [file] = chosenFiles(event)
  if (!file) return
  await changeImage(async (propertyId) => propertyService.uploadImage(propertyId, await fitPhoto(file)), 'Unable to upload the image.')
}

async function removeImage() {
  await changeImage((propertyId) => propertyService.removeImage(propertyId), 'Unable to remove the image.')
}

/** Uploads one at a time; one that fails is named and the rest still go. */
async function uploadResources(event: Event) {
  const files = chosenFiles(event)
  const propertyId = editing.value?.id
  if (!propertyId || !files.length || resourcesBusy.value) return
  resourcesBusy.value = propertyId
  saveError.value = ''
  const failures: string[] = []
  for (const file of files) {
    try {
      const saved = await propertyService.uploadResource(propertyId, await fitPhoto(file))
      if (editing.value?.id === propertyId) resources.value.push(saved)
    } catch (reason) {
      failures.push(`${file.name}: ${message(reason, 'Unable to upload the image.')}`)
    }
  }
  resourcesBusy.value = null
  if (failures.length) saveError.value = failures.join(' ')
  else flashSaved()
}

/** A name as the office reads it: the English beside the Spanish, whichever of them was typed. */
const englishName = (resource: PropertyResource) => resource.nameTranslations?.en ?? resource.name ?? ''
const spanishName = (resource: PropertyResource) => (resource.nameTranslations?.en ? resource.name ?? '' : resource.nameTranslations?.es ?? '')

/** Saves a name, when it changed; emptying the English box removes it. New English is translated again. */
async function nameResource(resource: PropertyResource, event: Event, language: 'en' | 'es' = 'en') {
  const propertyId = editing.value?.id
  const typed = (event.target as HTMLInputElement).value.trim()
  if (!propertyId || typed === (language === 'en' ? englishName(resource) : spanishName(resource))) return
  const name = language === 'en' ? typed : englishName(resource) || typed
  const nameTranslations = language === 'es' && typed ? { es: typed } : undefined
  saveError.value = ''
  try {
    const saved = await propertyService.saveResource(propertyId, { id: resource.id, resource: resource.resource, name, nameTranslations })
    resources.value = resources.value.map((item) => (item.id === saved.id ? saved : item))
    flashSaved()
  } catch (reason) {
    saveError.value = message(reason, 'Unable to save the name.')
  }
}

async function deleteResource() {
  const propertyId = editing.value?.id
  const id = deletingResource.value?.id
  deletingResource.value = null
  if (!propertyId || !id) return
  saveError.value = ''
  try {
    await propertyService.deleteResource(propertyId, id)
    resources.value = resources.value.filter((item) => item.id !== id)
    flashSaved()
  } catch (reason) {
    saveError.value = message(reason, 'Unable to delete the image.')
  }
}

// Archiving (the API has no delete endpoint; archived properties are hidden from the active list)

async function confirmArchive() {
  if (!editing.value) return
  editing.value.archived = true
  archiveOpen.value = false
  if (await saveProperty()) editorOpen.value = false
  else if (editing.value) editing.value.archived = false
}

onMounted(async () => {
  try {
    propertyView.value = await propertyService.list()
    properties.value = propertyView.value.properties
  } catch (reason) {
    loadError.value = message(reason, 'Couldn’t load properties. Check that the API is running and try again.')
  } finally {
    loading.value = false
  }
})

const showCosts = ref(false)
loadSession().then((session) => { showCosts.value = seesCosts(session.roles) }).catch(() => undefined)
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016]">
    <AppHeader />

    <main class="mx-auto w-[min(1440px,calc(100%-2rem))] py-[clamp(1.5rem,4vw,3rem)] max-[560px]:w-[calc(100%-1.25rem)]">
      <section v-if="loading" class="grid min-h-[50vh] content-center justify-items-center gap-4 text-[#697386] dark:text-[#7e879a]">
        <ProgressSpinner stroke-width="4" />
        <p>Loading your workspace…</p>
      </section>
      <section v-else-if="loadError" class="mb-5 rounded-xl border border-[#f0c7c7] dark:border-[#501616] bg-[#fff7f7] dark:bg-[#1d0707] px-4 py-3 text-sm text-[#9c3f3f] dark:text-[#c26868]" role="alert">
        {{ loadError }}
      </section>
      <section class="mb-7 flex items-end justify-between gap-6 max-[680px]:items-start">
        <div>
          <p class="mb-[.45rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Portfolio</p>
          <h1 class="m-0 text-[clamp(2rem,4vw,3rem)] leading-none tracking-[-.05em]">Properties</h1>
          <p class="mt-3 mb-0 text-[#717b8f] dark:text-[#8c94a5] max-[580px]:hidden">Manage addresses, contacts, services, and site details.</p>
        </div>
        <Button icon="pi pi-plus" label="Add property" size="large" @click="addProperty" />
      </section>

      <section class="mb-5 grid grid-cols-3 gap-3 max-[680px]:grid-cols-1" v-if="propertyView">
        <div class="flex items-center gap-4 rounded-2xl border border-[#e3e7ef] dark:border-[#252e41] bg-white dark:bg-[#161b26] px-5 py-4 shadow-[0_8px_24px_rgba(30,41,75,.035)]">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-[#eceeff] dark:bg-[#070a1e] text-[#5962d8] dark:text-[#979de7]"><i class="pi pi-building" /></span>
          <div><strong class="block text-xl tracking-[-.03em]">{{ propertyView.activeProperties }}</strong><small class="text-[#7d8698] dark:text-[#818a9b]">Active properties</small></div>
        </div>
        <div class="flex items-center gap-4 rounded-2xl border border-[#e3e7ef] dark:border-[#252e41] bg-white dark:bg-[#161b26] px-5 py-4 shadow-[0_8px_24px_rgba(30,41,75,.035)]">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-[#e2f7f1] dark:bg-[#12241f] text-[#138c74] dark:text-[#74ecd4]"><i class="pi pi-users" /></span>
          <div><strong class="block text-xl tracking-[-.03em]">{{ propertyView.propertyContacts }}</strong><small class="text-[#7d8698] dark:text-[#818a9b]">Property contacts</small></div>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
        <div class="flex items-center justify-between gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] px-5 py-4 max-[680px]:flex-col max-[680px]:items-stretch">
          <div class="relative w-full max-w-[430px] max-[680px]:max-w-none">
            <i class="pi pi-search absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[#8a93a5] dark:text-[#717c91]" />
            <InputText v-model="search" class="w-full !pl-10" placeholder="Search name, address, city, or ZIP…" />
          </div>
          <div class="flex items-center gap-2">
            <label class="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm font-medium text-[#5f687c] dark:text-[#878fa3]"><Checkbox v-model="showArchived" binary /> Archived</label>
            <Button :icon="sortDirection === 'asc' ? 'pi pi-sort-alpha-down' : 'pi pi-sort-alpha-up'" severity="secondary" outlined aria-label="Change sort direction" @click="sortDirection = sortDirection === 'asc' ? 'desc' : 'asc'" />
          </div>
        </div>

        <div class="grid grid-cols-[minmax(260px,1.4fr)_minmax(320px,1fr)_180px_52px] border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-5 py-3 text-[.7rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase max-[800px]:hidden">
          <span>Property</span><span>Location</span><span>Primary contact</span><span></span>
        </div>
        <div v-if="filteredProperties.length">
          <button v-for="item in filteredProperties" :key="item.id ?? item.name" type="button" class="group grid w-full grid-cols-[minmax(260px,1.4fr)_minmax(320px,1fr)_180px_52px] items-center border-0 border-b border-[#edf0f4] dark:border-[#27313f] bg-white dark:bg-[#161b26] px-5 py-4 text-left text-inherit last:border-b-0 hover:bg-[#fafbff] max-[800px]:grid-cols-[1fr_auto] max-[800px]:gap-3" @click="openProperty(item)">
            <span class="flex min-w-0 items-center gap-3.5">
              <span class="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-black/5 bg-[#eef0ff] dark:bg-[#070a1d] text-[#667085] dark:text-[#7f889d]"><img v-if="item.image" :src="item.image" alt="" class="h-full w-full object-cover"><i v-else class="pi pi-building text-lg" /></span>
              <span class="min-w-0"><strong class="block overflow-hidden text-[.94rem] text-ellipsis whitespace-nowrap text-[#293246] dark:text-[#b6c0d4]">{{ item.name }}</strong><small class="mt-1 flex items-center gap-1.5 text-[#858ea0] dark:text-[#778195]"><i :class="['pi text-[.65rem]', item.archived ? 'pi-archive' : 'pi-circle-fill text-[#25a582] dark:text-[#42d5ac]']" />{{ item.archived ? 'Archived' : 'Active' }}</small></span>
            </span>
            <span class="min-w-0 max-[800px]:col-start-1 max-[800px]:ml-[3.4rem] max-[800px]:-mt-4"><span class="block overflow-hidden text-[.86rem] text-ellipsis whitespace-nowrap text-[#4e586d] dark:text-[#949eb2]">{{ item.address1 }}</span><small class="mt-1 block text-[#8b93a3] dark:text-[#737d90]">{{ item.city }}, {{ item.state }} {{ item.postalCode }}</small></span>
            <span class="min-w-0 overflow-hidden text-[.84rem] font-semibold text-ellipsis whitespace-nowrap text-[#5f687c] dark:text-[#878fa3] max-[800px]:hidden"><i class="pi pi-user mr-2 text-xs text-[#8e96a6] dark:text-[#6f798e]" />{{ contactName(item.primaryContact) || '—' }}</span>
            <span class="grid h-8 w-8 place-items-center rounded-full text-[#a1a8b5] dark:text-[#606a7b] group-hover:bg-[#eceeff] group-hover:text-[#5962d8]"><i class="pi pi-chevron-right text-xs" /></span>
          </button>
        </div>
        <div v-else class="grid min-h-64 place-items-center px-6 py-12 text-center">
          <div><span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#f0f2f7] dark:bg-[#111318] text-[#7e8799] dark:text-[#80899a]"><i class="pi pi-search" /></span><strong class="mt-4 block">No properties found</strong><p class="mt-1 text-sm text-[#858ea0] dark:text-[#778195]">Try another search or adjust the Archived filter.</p></div>
        </div>
      </section>
    </main>

    <Drawer v-model:visible="editorOpen" position="right" class="!w-[min(980px,100vw)] [&_.p-drawer-content]:!p-0 [&_.p-drawer-header]:!hidden">
      <template v-if="editing">
        <div class="sticky top-0 z-5 border-b border-[#e5e8ef] dark:border-[#272e3f] bg-white dark:bg-[#161b26]">
          <div class="flex items-start justify-between gap-4 px-6 pt-6 pb-5 max-[520px]:px-4">
            <div class="min-w-0"><p class="mb-1 text-[.7rem] font-extrabold tracking-[.1em] text-[#6972ea] dark:text-[#a6abf2] uppercase">{{ editing.id ? 'Property profile' : 'New property' }}</p><h2 class="m-0 overflow-hidden text-2xl tracking-[-.04em] text-ellipsis whitespace-nowrap">{{ editing.name || 'Untitled property' }}</h2></div>
            <Button icon="pi pi-times" severity="secondary" text rounded aria-label="Close property editor" @click="editorOpen = false" />
          </div>
          <nav class="flex gap-1 overflow-x-auto px-6 max-[520px]:px-4" aria-label="Property sections">
            <button v-for="tab in tabs" :key="tab.value" type="button" :disabled="!editing.id && tab.value !== 'info'" :title="!editing.id && tab.value !== 'info' ? 'Save the property first' : undefined" :class="['flex shrink-0 items-center gap-2 border-0 border-b-2 bg-transparent px-3 py-3 text-[.82rem] font-bold disabled:cursor-not-allowed disabled:opacity-40', activeTab === tab.value ? 'border-[#5962d8] dark:border-[#979de7] text-[#5962d8] dark:text-[#979de7]' : 'border-transparent text-[#7a8395] dark:text-[#858d9d] hover:text-[#3d465a]']" @click="activeTab = tab.value"><i :class="tab.icon" />{{ tab.label }}</button>
          </nav>
        </div>

        <form class="px-6 py-6 max-[520px]:px-4" @submit.prevent="saveProperty">
          <section v-if="activeTab === 'info'" class="grid grid-cols-2 gap-x-4 gap-y-5 max-[620px]:grid-cols-1 [&_label]:grid [&_label]:gap-2 [&_label]:text-[.78rem] [&_label]:font-bold [&_label]:text-[#465064] [&_.p-inputtext]:w-full [&_.p-select]:w-full [&_.p-textarea]:w-full">
            <div class="col-span-2 flex items-center gap-4 max-[620px]:col-span-1 max-[520px]:flex-col max-[520px]:items-start">
              <a v-if="editing.image" :href="editing.image" target="_blank" rel="noopener" class="shrink-0"><img :src="editing.image" alt="Property image" class="h-32 w-44 rounded-xl border border-[#e2e6ed] dark:border-[#27303f] bg-[#f0f2f7] dark:bg-[#111318] object-cover"></a>
              <span v-else class="grid h-32 w-44 shrink-0 place-items-center rounded-xl border border-dashed border-[#d8dde7] dark:border-[#272f3f] text-[#9ba3b1] dark:text-[#646f81]"><i class="pi pi-building text-2xl" /></span>
              <div class="grid justify-items-start gap-2">
                <strong class="text-[.84rem]">Property image</strong>
                <small class="text-[#858e9f] dark:text-[#788295]">{{ editing.id ? 'Shown in the property list. Saved as soon as you choose it.' : 'Save the property first, then add its image.' }}</small>
                <input ref="imageInput" type="file" :accept="IMAGE_TYPES" class="hidden" @change="uploadImage">
                <div class="flex gap-2">
                  <Button type="button" :label="editing.image ? 'Replace image' : 'Upload image'" icon="pi pi-upload" severity="secondary" outlined size="small" :disabled="!editing.id || imageBusy !== null" :loading="imageBusy === editing.id && imageBusy !== null" @click="imageInput?.click()" />
                  <Button v-if="editing.image" type="button" label="Remove" icon="pi pi-trash" severity="danger" text size="small" :disabled="imageBusy !== null" @click="removeImage" />
                </div>
              </div>
            </div>
            <label class="col-span-2 max-[620px]:col-span-1">Property name <InputText v-model="editing.name" placeholder="Property name" required /></label>
            <label class="col-span-2 max-[620px]:col-span-1">Street address <InputText v-model="editing.address1" placeholder="Street address" /></label>
            <label class="col-span-2 max-[620px]:col-span-1">Address line 2 <InputText v-model="editing.address2" placeholder="Suite, building, etc." /></label>
            <label>City <InputText v-model="editing.city" /></label>
            <label>State <Select v-model="editing.state" :options="states" /></label>
            <label>ZIP code <InputText v-model="editing.postalCode" inputmode="numeric" /></label>
            <label>Gate code <InputText v-model="editing.securityCode" /></label>
            <label>Phone <InputText v-model="editing.phone" type="tel" /></label>
            <label v-if="!editing.id" class="col-span-2 max-[620px]:col-span-1">Copy service items from<Select v-model="cloneFromId" :options="cloneSourceOptions" option-label="name" option-value="id" filter /><small class="font-normal text-[#858e9f] dark:text-[#788295]">Copies each item’s name, cost, list price and add-on setting. The copies are independent of the original.</small></label>
            <label class="col-span-2 max-[620px]:col-span-1">{{ translating ? 'English notes' : 'Notes' }} <Textarea v-model="editing.description" rows="4" placeholder="Access details, parking notes, or team instructions…" @blur="noteBoth.translate()" /></label>
            <template v-if="translating">
              <label class="col-span-2 max-[620px]:col-span-1">Spanish notes <Textarea v-model="noteBoth.spanish" rows="4" lang="es" :placeholder="noteBoth.translating ? 'Translating…' : ''" @blur="noteBoth.translate()" /><small v-if="noteBoth.failed" class="font-normal text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small></label>
              <AutoTranslationToggle v-model="noteAuto" class="col-span-2 max-[620px]:col-span-1 !flex" />
            </template>
            <div class="col-span-2 grid grid-cols-2 gap-3 max-[620px]:col-span-1 max-[620px]:grid-cols-1">
              <div class="flex items-center justify-between gap-4 rounded-xl border border-[#e3e7ee] dark:border-[#27303f] px-4 py-3"><div><strong class="block text-[.84rem]">Communicate with property</strong><small class="mt-1 block text-[#858e9f] dark:text-[#788295]">Off: the property is sent nothing about its work. On: the primary contact is emailed the next day’s jobs, the afternoon before.</small><small v-if="editing.notifyDayBefore && !editing.primaryContact" class="mt-1 block font-bold text-[#b45309] dark:text-[#edc16b]">Choose a primary contact on the Contacts tab, or nothing is sent.</small></div><ToggleSwitch class="shrink-0" :model-value="editing.notifyDayBefore" aria-label="Communicate with property" @update:model-value="editing.notifyDayBefore = !!$event" /></div>
              <div class="flex items-center justify-between gap-4 rounded-xl border border-[#e3e7ee] dark:border-[#27303f] px-4 py-3"><div><strong class="block text-[.84rem]">Archived</strong><small class="mt-1 block text-[#858e9f] dark:text-[#788295]">Hide from active property lists.</small></div><ToggleSwitch class="shrink-0" :model-value="editing.archived" @update:model-value="editing.archived = $event ? true : false" /></div>
            </div>
          </section>

          <template v-else>
            <div v-if="detailsLoading" class="mb-5 flex items-center gap-3 text-sm text-[#697386] dark:text-[#7e879a]"><ProgressSpinner class="!h-5 !w-5" stroke-width="6" /> Loading property details…</div>
            <Message v-if="detailsError" severity="error" :closable="false" class="mb-5">{{ detailsError }}</Message>

            <section v-if="activeTab === 'contacts'">
              <div class="mb-5 flex items-center justify-between gap-4"><div><h3 class="m-0 text-lg tracking-[-.02em]">Property contacts</h3><p class="mt-1 mb-0 text-sm text-[#7c8597] dark:text-[#828b9c]">People your team may need on-site.</p></div><Button type="button" icon="pi pi-plus" label="Add contact" size="small" outlined @click="addContact" /></div>
              <div v-if="contacts.length" class="grid gap-3">
                <article v-for="(contact, index) in contacts" :key="contact.id ?? `new-contact-${index}`" class="rounded-xl border border-[#e2e6ed] dark:border-[#27303f] p-4">
                  <div class="mb-4 flex items-center justify-between gap-3">
                    <button type="button" :disabled="!contact.id || saving" class="flex items-center gap-2 border-0 bg-transparent p-0 text-xs font-bold text-[#667085] dark:text-[#7f889d] disabled:cursor-default" @click="makePrimaryContact(contact)"><i :class="['pi', isPrimaryContact(contact) ? 'pi-star-fill text-[#e5a527] dark:text-[#edc16b]' : 'pi-star text-[#9da5b2] dark:text-[#636e7f]']" /> {{ isPrimaryContact(contact) ? 'Primary contact' : contact.id ? 'Make primary' : 'New contact' }}</button>
                    <Button v-if="!contact.id" type="button" icon="pi pi-times" severity="secondary" text rounded size="small" aria-label="Discard new contact" @click="contacts.splice(index, 1)" />
                  </div>
                  <div class="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1 [&_label]:grid [&_label]:gap-1.5 [&_label]:text-[.75rem] [&_label]:font-bold [&_label]:text-[#5b6476] [&_.p-inputtext]:w-full"><label>First name<InputText v-model="contact.firstName" /></label><label>Last name<InputText v-model="contact.lastName" /></label><label>Email<InputText v-model="contact.email" type="email" /></label><label>Phone<InputText v-model="contact.phone" type="tel" /></label></div>
                  <div class="mt-4 flex justify-end"><Button type="button" icon="pi pi-check" :label="contact.id ? 'Save contact' : 'Add contact'" size="small" outlined :loading="rowSaving === `contact-${index}`" @click="saveContact(index)" /></div>
                </article>
              </div>
              <div v-else-if="!detailsLoading" class="grid min-h-60 place-items-center rounded-xl border border-dashed border-[#d8dde7] dark:border-[#272f3f] text-center"><div><i class="pi pi-users text-2xl text-[#9ba3b1] dark:text-[#646f81]" /><strong class="mt-3 block">No contacts yet</strong><p class="mt-1 text-sm text-[#838c9d] dark:text-[#7b8496]">Add a manager or leasing office contact.</p></div></div>
            </section>

            <section v-else-if="activeTab === 'services'" class="grid gap-8">
              <div>
                <div class="mb-5 flex items-center justify-between gap-4"><div><h3 class="m-0 text-lg tracking-[-.02em]">Service items</h3><p class="mt-1 mb-0 text-sm text-[#7c8597] dark:text-[#828b9c]">Work types offered at this property, with cost and list price.</p></div><Button type="button" icon="pi pi-plus" label="Add item" size="small" outlined @click="openService()" /></div>
                <ul v-if="services.length" class="m-0 list-none overflow-hidden rounded-xl border border-[#e2e6ed] dark:border-[#27303f] p-0">
                  <li v-for="service in services" :key="service.id ?? service.name" class="border-b border-[#edf0f4] dark:border-[#27313f] last:border-b-0">
                    <button type="button" class="flex w-full items-center gap-3 border-0 bg-transparent px-4 py-3 text-left text-inherit hover:bg-[#fafbff] dark:hover:bg-[#0f1215]" @click="openService(service)">
                      <span class="min-w-0 flex-1 break-words text-sm font-bold">{{ service.name }}<small v-if="service.extra" class="ml-2 font-semibold text-[#858e9f] dark:text-[#788295]">Extra</small></span>
                      <span class="text-right text-sm"><span class="block">{{ service.list == null ? '—' : money.format(service.list) }}</span><small v-if="showCosts" class="text-[#858e9f] dark:text-[#788295]">Cost {{ service.cost == null ? '—' : money.format(service.cost) }}</small></span>
                      <i class="pi pi-chevron-right text-xs text-[#a1a8b5] dark:text-[#606a7b]" />
                    </button>
                  </li>
                </ul>
                <div v-else-if="!detailsLoading" class="grid min-h-40 place-items-center rounded-xl border border-dashed border-[#d8dde7] dark:border-[#272f3f] text-center"><div><i class="pi pi-wrench text-2xl text-[#9ba3b1] dark:text-[#646f81]" /><strong class="mt-3 block">No service items yet</strong><p class="mt-1 text-sm text-[#838c9d] dark:text-[#7b8496]">Add the work types this property orders.</p></div></div>
              </div>
            </section>

            <section v-else>
              <div class="mb-5 flex items-center justify-between gap-4"><div><h3 class="m-0 text-lg tracking-[-.02em]">Resources</h3><p class="mt-1 mb-0 text-sm text-[#7c8597] dark:text-[#828b9c]">Pictures to keep with this property, such as paint colors and finishes. You can choose several at once.</p></div><Button type="button" icon="pi pi-upload" label="Upload images" size="small" outlined :disabled="resourcesBusy !== null" :loading="resourcesBusy === editing.id && resourcesBusy !== null" @click="resourceInput?.click()" /></div>
              <input ref="resourceInput" type="file" :accept="IMAGE_TYPES" multiple class="hidden" @change="uploadResources">
              <div v-if="resources.length" class="grid grid-cols-3 gap-3 max-[700px]:grid-cols-2 max-[500px]:grid-cols-1">
                <article v-for="item in resources" :key="item.id ?? item.resource" class="relative overflow-hidden rounded-xl border border-[#e1e5ec] dark:border-[#28303e] bg-[#f0f2f7] dark:bg-[#111318]">
                  <a :href="item.resource" target="_blank" rel="noopener"><img :src="item.resource" :alt="englishName(item) || 'Property resource'" class="h-44 w-full object-contain"></a>
                  <input type="text" :value="englishName(item)" maxlength="128" placeholder="Add a name" :aria-label="translating ? 'English name' : 'Resource name'" class="w-full border-0 border-t border-[#e1e5ec] dark:border-[#28303e] bg-white dark:bg-[#161b26] px-3 py-2 text-sm text-inherit" @change="nameResource(item, $event)" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()">
                  <input v-if="translating && item.name" type="text" lang="es" :value="spanishName(item)" maxlength="128" placeholder="Spanish name" aria-label="Spanish name" class="w-full border-0 border-t border-[#e1e5ec] dark:border-[#28303e] bg-white dark:bg-[#161b26] px-3 py-2 text-sm text-inherit" @change="nameResource(item, $event, 'es')" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()">
                  <Button type="button" icon="pi pi-trash" severity="danger" rounded size="small" aria-label="Delete resource" class="!absolute top-2 right-2" @click="deletingResource = item" />
                </article>
              </div>
              <div v-else-if="!detailsLoading" class="grid min-h-40 place-items-center rounded-xl border border-dashed border-[#d8dde7] dark:border-[#272f3f] text-center"><div><i class="pi pi-images text-2xl text-[#9ba3b1] dark:text-[#646f81]" /><strong class="mt-3 block">No resources yet</strong></div></div>
            </section>
          </template>

          <p v-if="saveError" class="mt-6 rounded-xl border border-[#f0c7c7] dark:border-[#501616] bg-[#fff7f7] dark:bg-[#1d0707] px-4 py-3 text-sm text-[#9c3f3f] dark:text-[#c26868]" role="alert">{{ saveError }}</p>

          <div class="mt-8 flex items-center justify-between gap-4 border-t border-[#e8ebf1] dark:border-[#272f3f] pt-5">
            <Button v-if="editing?.id && !editing?.archived" type="button" icon="pi pi-archive" label="Archive" severity="danger" text :disabled="saving" @click="archiveOpen = true" />
            <span v-else></span>
            <div class="flex items-center gap-3"><span v-if="savedNotice" class="text-xs font-bold text-[#138c74] dark:text-[#74ecd4]"><i class="pi pi-check-circle mr-1" /> Saved</span><Button type="button" label="Cancel" severity="secondary" text @click="editorOpen = false" /><Button type="submit" icon="pi pi-check" label="Save property" :loading="saving" :disabled="!editing?.name?.trim()" /></div>
          </div>
        </form>
      </template>
    </Drawer>

    <ServiceItemDrawer v-if="editing?.id" v-model:visible="serviceOpen" v-model:item="editingService" :property-id="editing.id" @saved="upsertService" />

    <Dialog :visible="deletingResource !== null" modal header="Delete this image?" :style="{ width: '28rem' }" @update:visible="deletingResource = null">
      <img v-if="deletingResource" :src="deletingResource.resource" alt="" class="max-h-60 w-full object-contain">
      <template #footer><Button label="Cancel" severity="secondary" text @click="deletingResource = null" /><Button label="Delete" severity="danger" @click="deleteResource" /></template>
    </Dialog>

    <Dialog v-model:visible="archiveOpen" modal header="Archive property?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]"><strong>{{ editing?.name }}</strong> will be hidden from active property lists. You can restore it from the Archived filter.</p>
      <template #footer><Button label="Cancel" severity="secondary" text @click="archiveOpen = false" /><Button label="Archive property" severity="danger" @click="confirmArchive" /></template>
    </Dialog>
  </div>
</template>
