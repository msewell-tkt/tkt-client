<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import { persistedRef } from '../utils/persistedRef'
import AppHeader from '../components/AppHeader.vue'
import WorkOrderDrawer from '../components/WorkOrderDrawer.vue'
import { propertyService, type Property } from '../services/PropertyService'
import { workOrderService, type JobListItem, type JobSortKey, type WorkOrder } from '../services/WorkOrderService'
import { userName } from '../services/User'
import { formatAge, formatDate, formatTimestamp } from '../utils/workOrderFormat'
import { JOB_STATUSES, jobStatusTextStyle } from '../constants/jobStatus'
import JobStatusSelect from '../components/JobStatusSelect.vue'
import { orderRequest, type OrderFocus } from '../services/inboxNavigation'
import { RoleEnum } from '../constants/roles'
import { loadSession } from '../session'

const ALL_STATUSES = 'All statuses'
const ALL_PROPERTIES = 'All properties'
const PAGE_SIZE = 50
const query = ref('')
const statusFilter = persistedRef('jobs-status', ALL_STATUSES)
const propertyFilter = persistedRef('jobs-property', ALL_PROPERTIES)
const statusOptions = [ALL_STATUSES, ...JOB_STATUSES]

/** The list's columns, in order; each sorts the list. */
const COLUMNS: { key: JobSortKey; label: string }[] = [
  { key: 'property', label: 'Property' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'unit', label: 'Unit' },
  { key: 'status', label: 'Status' },
  { key: 'assignedTo', label: 'Assigned to' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'desc', label: 'Desc' },
  { key: 'updated', label: 'Last updated' },
]
/** Columns that start newest (or yes) first when picked; the rest start A to Z. */
const DESCENDING_FIRST: JobSortKey[] = ['updated', 'scheduled', 'dispatched']
const DEFAULT_SORT: JobSortKey = 'updated'
/** The chosen order is remembered in this browser. */
const sortKey = persistedRef<string>('jobs-sort', DEFAULT_SORT)
const sortDir = persistedRef<string>('jobs-sort-dir', 'desc')
if (!COLUMNS.some((column) => column.key === sortKey.value)) sortKey.value = DEFAULT_SORT
if (sortDir.value !== 'asc' && sortDir.value !== 'desc') sortDir.value = 'desc'

function sortBy(key: JobSortKey) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = key
    sortDir.value = DESCENDING_FIRST.includes(key) ? 'desc' : 'asc'
  }
}

function sortIcon(key: JobSortKey) {
  if (sortKey.value !== key) return 'pi-sort-alt text-[#c3c8d2] dark:text-[#4c5566]'
  return sortDir.value === 'asc' ? 'pi-sort-amount-up-alt text-[#5962d8] dark:text-[#979de7]' : 'pi-sort-amount-down text-[#5962d8] dark:text-[#979de7]'
}

function sortLabel(column: { key: JobSortKey; label: string }) {
  if (sortKey.value !== column.key) return `Sort by ${column.label}`
  return `${column.label}, sorted ${sortDir.value === 'asc' ? 'ascending' : 'descending'}. Click to reverse.`
}
const loading = ref(false)
const loadError = ref('')
const total = ref(0)
const properties = ref<Property[]>([])
const route = useRoute()
const router = useRouter()
/** A work order named in the address (`?order=`, as recent activity links to it) opens straight away. */
const linkedId = typeof route.query.order === 'string' && route.query.order ? route.query.order : null
const drawerOpen = ref(Boolean(linkedId))
/** The job and note the drawer should show (`?job=` and `?note=`, or an inbox request). */
const focus = ref<OrderFocus | null>(
  linkedId
    ? { jobId: typeof route.query.job === 'string' ? route.query.job : null, noteId: typeof route.query.note === 'string' ? route.query.note : null }
    : null,
)
/** Work order shown in the drawer; null creates a new one. */
const editingId = ref<string | null>(linkedId)
const jobs = ref<JobListItem[]>([])
/** Ids of the checked jobs. Checks survive "Load more"; a new search or filter clears them. */
const selected = ref<Set<string>>(new Set())
/** Changing a job's status is office work: Admin, Super Admin and Dispatcher (the API checks too). */
const canChangeStatus = ref(false)
const statusDialogOpen = ref(false)
const newStatus = ref<string | null>(null)
const changingStatus = ref(false)
const changeError = ref('')
const notice = ref('')

let loadSeq = 0
let searchTimer: number | undefined

/** Fetches a page for the current filters; `append` adds the next page instead of replacing the list. */
async function loadJobs(append = false) {
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const page = await workOrderService.listJobs({
      q: query.value,
      propertyId: properties.value.find((item) => item.name === propertyFilter.value)?.id ?? undefined,
      status: statusFilter.value === ALL_STATUSES ? undefined : statusFilter.value,
      sort: sortKey.value as JobSortKey,
      dir: sortDir.value === 'asc' ? 'asc' : 'desc',
      limit: PAGE_SIZE,
      offset: append ? jobs.value.length : 0,
    })
    if (seq !== loadSeq) return
    jobs.value = append ? [...jobs.value, ...page.jobs] : page.jobs
    if (!append) selected.value = new Set()
    total.value = page.total
  } catch (reason) {
    if (seq !== loadSeq) return
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load jobs.'
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

onMounted(() => {
  void loadSession().then((session) => {
    canChangeStatus.value = session.roles.some((role) => role === RoleEnum.ADMIN || role === RoleEnum.SUPER_ADMIN || role === RoleEnum.DISPATCHER)
  }).catch(() => {})
  // a remembered status that no longer exists is dropped
  if (!statusOptions.includes(statusFilter.value)) statusFilter.value = ALL_STATUSES
  // the remembered property is looked up by name, so the properties come first
  void propertyService.list().then((view) => { properties.value = view.properties }).catch(() => {}).then(() => {
    if (propertyFilter.value !== ALL_PROPERTIES && !properties.value.some((item) => item.name === propertyFilter.value)) propertyFilter.value = ALL_PROPERTIES
    return loadJobs()
  })
})
// Once closed, a reload shouldn't reopen the linked work order.
watch(drawerOpen, (open) => {
  if (open) return
  focus.value = null
  if (route.query.order) void router.replace({ query: { ...route.query, order: undefined, job: undefined, note: undefined } })
})
/** The inbox asks to see a work order. One that is already open stays, so unsaved edits aren't lost. */
watch(orderRequest, (request) => {
  if (!request || drawerOpen.value) return
  editingId.value = request.id
  focus.value = { jobId: request.jobId, noteId: request.noteId }
  drawerOpen.value = true
})
watch([statusFilter, propertyFilter, sortKey, sortDir], () => void loadJobs())
watch(query, () => {
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => void loadJobs(), 300)
})

/** Desktop grid; a checkbox column leads when the user may change statuses. */
const gridColumns = computed(() => canChangeStatus.value
  ? 'grid-cols-[28px_minmax(170px,1.2fr)_120px_80px_110px_minmax(130px,1fr)_100px_minmax(150px,1.2fr)_110px_36px] max-[1240px]:grid-cols-[28px_1fr_auto]'
  : 'grid-cols-[minmax(170px,1.2fr)_120px_80px_110px_minmax(130px,1fr)_100px_minmax(150px,1.2fr)_110px_36px] max-[1240px]:grid-cols-[1fr_auto]')

const propertyOptions = computed(() => [ALL_PROPERTIES, ...properties.value.map((item) => item.name).sort()])

const selectedCount = computed(() => selected.value.size)
const allSelected = computed(() => jobs.value.length > 0 && jobs.value.every((job) => selected.value.has(job.id)))
const someSelected = computed(() => selectedCount.value > 0 && !allSelected.value)

function toggleJob(id: string, checked: boolean) {
  const next = new Set(selected.value)
  if (checked) next.add(id)
  else next.delete(id)
  selected.value = next
}

/** The header checkbox checks every loaded job, or clears them all when every one is checked. */
function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(jobs.value.map((job) => job.id))
}

function openStatusDialog() {
  newStatus.value = null
  changeError.value = ''
  statusDialogOpen.value = true
}

async function changeStatus() {
  if (!newStatus.value || !selectedCount.value) return
  changingStatus.value = true
  changeError.value = ''
  try {
    const count = selectedCount.value
    const changed = await workOrderService.changeJobStatuses([...selected.value], newStatus.value)
    const unchanged = count - changed
    notice.value = `${changed} job${changed === 1 ? '' : 's'} changed to ${newStatus.value}.${unchanged ? ` ${unchanged} already had that status.` : ''}`
    statusDialogOpen.value = false
    await loadJobs()
  } catch (reason) {
    changeError.value = reason instanceof Error ? reason.message : 'Unable to change the job status.'
  } finally {
    changingStatus.value = false
  }
}

function openJob(job: JobListItem) {
  if (!job.workOrder) return
  editingId.value = job.workOrder.id
  focus.value = { jobId: job.id }
  drawerOpen.value = true
}

function addOrder() {
  editingId.value = null
  drawerOpen.value = true
}

/** The drawer saves a whole work order, which may add, change or remove jobs, so the list is fetched again. */
function onSaved(order: WorkOrder) {
  editingId.value = order.id
  void loadJobs()
}

function onDeleted() {
  editingId.value = null
  void loadJobs()
}
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016]">
    <AppHeader />

    <main class="mx-auto w-[min(1500px,calc(100%-2rem))] py-[clamp(1.5rem,4vw,3rem)] max-[560px]:w-[calc(100%-1.25rem)]">
      <section class="mb-7 flex items-end justify-between gap-6 max-[680px]:items-start">
        <div><p class="mb-[.45rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Operations</p><h1 class="m-0 text-[clamp(2rem,4vw,3rem)] leading-none tracking-[-.05em]">Jobs</h1><p class="mt-3 mb-0 text-[#717b8f] dark:text-[#8c94a5] max-[580px]:hidden">Find any job by property, status, unit or service.</p></div>
        <div class="flex flex-wrap justify-end gap-2">
          <Button v-if="canChangeStatus" icon="pi pi-replay" label="Recurring visits" size="large" severity="secondary" outlined @click="router.push({ name: 'recurring' })" />
          <Button icon="pi pi-plus" label="New work order" size="large" @click="addOrder" />
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
        <div class="flex items-center gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] px-5 py-4 max-[760px]:flex-col max-[760px]:items-stretch">
          <div class="relative min-w-0 flex-1"><i class="pi pi-search absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[#8a93a5] dark:text-[#717c91]" /><InputText v-model="query" class="w-full !pl-10" placeholder="Search job, unit, property, service, technician…" aria-label="Search jobs" /></div>
          <Select v-model="propertyFilter" :options="propertyOptions" class="w-60 max-[760px]:w-full" aria-label="Filter by property" />
          <JobStatusSelect v-model="statusFilter" :options="statusOptions" class="w-45 max-[760px]:w-full" aria-label="Filter by job status" />
          <div class="flex gap-2 min-[1241px]:hidden"><Select :model-value="sortKey" :options="COLUMNS" option-label="label" option-value="key" class="flex-1" aria-label="Sort by" @update:model-value="(key: JobSortKey) => sortBy(key)" /><Button type="button" :icon="sortDir === 'asc' ? 'pi pi-sort-amount-up-alt' : 'pi pi-sort-amount-down'" severity="secondary" outlined :aria-label="sortDir === 'asc' ? 'Ascending; switch to descending' : 'Descending; switch to ascending'" @click="sortDir = sortDir === 'asc' ? 'desc' : 'asc'" /></div>
          <span class="shrink-0 text-[.8rem] font-semibold whitespace-nowrap text-[#7d8698] dark:text-[#818a9b]" aria-live="polite">{{ total }} job{{ total === 1 ? '' : 's' }}</span>
        </div>
        <Message v-if="notice" severity="success" closable class="m-4" @close="notice = ''">{{ notice }}</Message>
        <div v-if="selectedCount" class="flex items-center gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#f4f5ff] dark:bg-[#07091d] px-5 py-3" role="region" aria-label="Selected jobs">
          <strong class="text-[.85rem] text-[#3b4252] dark:text-[#acb3c3]">{{ selectedCount }} selected</strong>
          <Button type="button" icon="pi pi-sync" label="Change Status" size="small" @click="openStatusDialog" />
          <Button type="button" label="Clear" size="small" severity="secondary" text @click="selected = new Set()" />
        </div>
        <div :class="['grid gap-4 border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-5 py-3 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase max-[1240px]:hidden', gridColumns]"><span v-if="canChangeStatus" class="flex items-center"><Checkbox :model-value="allSelected" :indeterminate="someSelected" binary :disabled="!jobs.length" aria-label="Select all loaded jobs" @update:model-value="toggleAll" /></span><button v-for="column in COLUMNS" :key="column.key" type="button" class="flex min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-left font-[inherit] tracking-[inherit] text-inherit uppercase hover:text-[#3b4252]" :class="sortKey === column.key ? 'text-[#3b4252] dark:text-[#acb3c3]' : ''" :aria-label="sortLabel(column)" @click="sortBy(column.key)"><span class="truncate">{{ column.label }}</span><i :class="['pi text-[.7rem]', sortIcon(column.key)]" aria-hidden="true" /></button><span></span></div>
        <Message v-if="loadError" severity="error" :closable="false" class="m-4">{{ loadError }}</Message>
        <div v-if="loading && !jobs.length" class="grid min-h-64 place-items-center" role="status" aria-label="Loading jobs"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" /></div>
        <div v-else-if="jobs.length">
          <div v-for="job in jobs" :key="job.id" :class="['group grid w-full cursor-pointer items-center gap-4 border-b border-[#edf0f4] dark:border-[#27313f] px-5 py-4 text-left last:border-b-0 hover:bg-[#fafbff]', gridColumns, selected.has(job.id) ? 'bg-[#f7f8ff] dark:bg-[#070a1d]' : 'bg-white dark:bg-[#161b26]']" @click="openJob(job)">
            <span v-if="canChangeStatus" class="flex items-center max-[1240px]:row-span-2" @click.stop><Checkbox :model-value="selected.has(job.id)" binary :aria-label="`Select job ${job.num || ''} at ${job.workOrder?.property?.name || 'unknown property'}`" @update:model-value="(checked: boolean) => toggleJob(job.id, checked)" /></span>
            <span class="min-w-0"><button type="button" class="block max-w-full cursor-pointer overflow-hidden border-0 bg-transparent p-0 text-left text-[.9rem] font-bold text-ellipsis whitespace-nowrap text-[#293246] dark:text-[#b6c0d4] hover:underline" @click.stop="openJob(job)">{{ job.workOrder?.property?.name || 'Unknown property' }}</button><small class="mt-1 block text-[#8a93a4] dark:text-[#727d91]">WO #{{ job.workOrder?.num || '—' }} · Job #{{ job.num || '—' }}<span class="min-[1241px]:hidden"> · {{ job.serviceItem?.name || '—' }}</span></small></span>
            <span class="text-[.84rem] text-[#4e586d] dark:text-[#949eb2] max-[1240px]:hidden">{{ formatDate(job.scheduled) }}</span>
            <span class="text-[.84rem] font-semibold text-[#4e586d] dark:text-[#949eb2] max-[1240px]:hidden">{{ job.workOrder?.unit || '—' }}</span>
            <span :class="canChangeStatus ? 'max-[1240px]:col-start-2 max-[1240px]:row-start-2' : 'max-[1240px]:row-start-2'"><span class="text-[.84rem] font-bold" :style="jobStatusTextStyle(job.status)">{{ job.status || '—' }}</span></span>
            <span class="overflow-hidden text-[.84rem] text-ellipsis whitespace-nowrap text-[#4e586d] dark:text-[#949eb2] max-[1240px]:hidden"><i class="pi pi-user mr-2 text-xs text-[#9aa2b0] dark:text-[#657082]" />{{ userName(job.assignedTo) || 'Unassigned' }}</span>
            <span class="max-[1240px]:hidden"><span v-if="job.dispatched" class="inline-flex items-center gap-1.5 text-[.8rem] font-semibold text-[#13836e] dark:text-[#7cecd7]"><i class="pi pi-check-circle text-xs" />Yes</span><span v-else class="text-[.8rem] font-semibold text-[#9aa2b0] dark:text-[#657082]">No</span></span>
            <span class="overflow-hidden text-[.84rem] text-ellipsis whitespace-nowrap text-[#4e586d] dark:text-[#949eb2] max-[1240px]:hidden">{{ job.serviceItem?.name || '—' }}</span>
            <span class="text-[.84rem] text-[#4e586d] dark:text-[#949eb2] max-[1240px]:hidden" :title="formatTimestamp(job.updated)">{{ job.updated ? formatAge(job.updated) : '—' }}</span>
            <span :class="['grid h-8 w-8 place-items-center rounded-full text-[#a1a8b5] dark:text-[#606a7b] group-hover:bg-[#eceeff] group-hover:text-[#5962d8] max-[1240px]:row-span-2 max-[1240px]:row-start-1', canChangeStatus ? 'max-[1240px]:col-start-3' : 'max-[1240px]:col-start-2']" aria-hidden="true"><i class="pi pi-chevron-right text-xs" /></span>
          </div>
        </div>
        <div v-else-if="!loadError" class="grid min-h-64 place-items-center px-6 py-12 text-center"><div><span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#f0f2f7] dark:bg-[#111318] text-[#7e8799] dark:text-[#80899a]"><i class="pi pi-filter-slash" /></span><strong class="mt-4 block">No jobs found</strong><p class="mt-1 text-sm text-[#858ea0] dark:text-[#778195]">Try a different search, property or status.</p></div></div>
        <div v-if="jobs.length && jobs.length < total" class="flex justify-center border-t border-[#e8ebf1] dark:border-[#272f3f] p-4"><Button type="button" label="Load more" severity="secondary" text :loading="loading" @click="loadJobs(true)" /></div>
      </section>
    </main>

    <Dialog v-model:visible="statusDialogOpen" modal header="Change Status" class="w-[min(26rem,calc(100vw-2rem))]" :closable="!changingStatus">
      <form class="flex flex-col gap-4" @submit.prevent="changeStatus">
        <p class="m-0 text-sm text-[#5f687b] dark:text-[#8890a3]">Change the status of {{ selectedCount }} selected job{{ selectedCount === 1 ? '' : 's' }} to:</p>
        <JobStatusSelect v-model="newStatus" :options="JOB_STATUSES" placeholder="Choose a status" aria-label="New status" class="w-full" :disabled="changingStatus" />
        <Message v-if="changeError" severity="error" :closable="false">{{ changeError }}</Message>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="changingStatus" @click="statusDialogOpen = false" />
          <Button type="submit" label="Change Status" :disabled="!newStatus" :loading="changingStatus" />
        </div>
      </form>
    </Dialog>

    <WorkOrderDrawer v-model:visible="drawerOpen" :order-id="editingId" :focus="focus" @saved="onSaved" @deleted="onDeleted" />
  </div>
</template>
