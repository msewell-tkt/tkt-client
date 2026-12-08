<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import { RouterLink } from 'vue-router'
import WorkOrderDrawer from '../WorkOrderDrawer.vue'
import { propertyService, type Property } from '../../services/PropertyService'
import { reportService, type ReadyJob, type ReadyToBillReport } from '../../services/ReportService'
import { quickBooksService, QUICKBOOKS_MAX_JOBS, type QuickBooksStatus } from '../../services/QuickBooksService'
import { hasAdminRole } from '../../constants/roles'
import { loadSession } from '../../session'
import { workOrderService } from '../../services/WorkOrderService'
import { formatDate, formatTimestamp, money } from '../../utils/workOrderFormat'
import { persistedRef } from '../../utils/persistedRef'
import { StatusEnum } from '../../constants/jobStatus'

/**
 * Ready to Bill jobs by property with what to bill for each (its price plus its extras'), from
 * `GET /api/reports/ready-to-bill`. The office ticks jobs to send them to QuickBooks,
 * export them for invoicing, or mark them Invoiced.
 */

/** Jobs waiting longer than this many days are shown in orange. */
const LATE_DAYS = 7
/** Most jobs the status change takes in one call. */
const INVOICE_BATCH = 200

const ALL_PROPERTIES = 'All properties'
const propertyFilter = persistedRef('report-ready-property', ALL_PROPERTIES)
const properties = ref<Property[]>([])
const propertyOptions = computed(() => [ALL_PROPERTIES, ...properties.value.map((item) => item.name).sort()])

const report = ref<ReadyToBillReport | null>(null)
const loading = ref(false)
const loadError = ref('')
const notice = ref('')
/** Ids of the ticked jobs; a reload keeps those still in the report. */
const selected = ref<Set<string>>(new Set())

const invoiceDialogOpen = ref(false)
const invoicing = ref(false)
const invoiceError = ref('')

/** Null until loaded, and when it can't be: the button is then left out. */
const quickBooks = ref<QuickBooksStatus | null>(null)
const admin = ref(false)
const sendDialogOpen = ref(false)
const sending = ref(false)
const sendError = ref('')
/** One line for each group of jobs the last send could not invoice. */
const sendFailures = ref<string[]>([])

const drawerOpen = ref(false)
const editingId = ref<string | null>(null)
/** The clicked job, which the drawer opens on. */
const focus = ref<{ jobId: string } | null>(null)

let loadSeq = 0
async function load() {
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const propertyId = properties.value.find((item) => item.name === propertyFilter.value)?.id ?? undefined
    const next = await reportService.readyToBill(propertyId)
    if (seq !== loadSeq) return
    report.value = next
    const present = new Set(next.properties.flatMap((group) => group.jobs.map((job) => job.id)))
    selected.value = new Set([...selected.value].filter((id) => present.has(id)))
  } catch (reason) {
    if (seq !== loadSeq) return
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load the Ready to Bill report.'
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

onMounted(() => {
  void quickBooksService.status().then((status) => { quickBooks.value = status }).catch(() => {})
  void loadSession().then((session) => { admin.value = hasAdminRole(session.roles) }).catch(() => {})
  void propertyService.list().then((view) => { properties.value = view.properties }).catch(() => {}).then(() => {
    if (propertyFilter.value !== ALL_PROPERTIES && !properties.value.some((item) => item.name === propertyFilter.value)) propertyFilter.value = ALL_PROPERTIES
    return load()
  })
})
watch(propertyFilter, () => {
  selected.value = new Set()
  void load()
})

const groups = computed(() => report.value?.properties ?? [])
const allJobs = computed(() => groups.value.flatMap((group) => group.jobs))
const selectedJobs = computed(() => allJobs.value.filter((job) => selected.value.has(job.id)))
const selectedTotal = computed(() => selectedJobs.value.reduce((sum, job) => sum + job.totalList, 0))

const tiles = computed<{ label: string; value: string | number; hint?: string; warn?: boolean }[]>(() => {
  const totals = report.value?.totals
  if (!totals) return []
  const margin = totals.list - totals.cost
  return [
    { label: 'Jobs ready', value: totals.jobs, hint: `${groups.value.length} propert${groups.value.length === 1 ? 'y' : 'ies'}` },
    { label: 'To bill', value: money(totals.list), hint: 'job prices plus extras' },
    { label: 'Cost', value: money(totals.cost) },
    { label: 'Margin', value: money(margin), hint: totals.list ? `${Math.round((margin / totals.list) * 100)}% of billing` : '' },
    { label: 'Oldest waiting', value: totals.oldestDaysReady === null ? '—' : dayLabel(totals.oldestDaysReady), warn: (totals.oldestDaysReady ?? 0) > LATE_DAYS },
  ]
})

function dayLabel(days: number) {
  return days === 1 ? '1 day' : `${days} days`
}

function toggleJob(id: string, checked: boolean) {
  const next = new Set(selected.value)
  if (checked) next.add(id)
  else next.delete(id)
  selected.value = next
}

const groupState = (jobs: ReadyJob[]) => {
  const count = jobs.filter((job) => selected.value.has(job.id)).length
  return { all: count > 0 && count === jobs.length, some: count > 0 && count < jobs.length }
}

/** Ticks every job of the property, or clears them when every one is ticked. */
function toggleGroup(jobs: ReadyJob[]) {
  const next = new Set(selected.value)
  const all = groupState(jobs).all
  jobs.forEach((job) => (all ? next.delete(job.id) : next.add(job.id)))
  selected.value = next
}

function openJob(job: ReadyJob) {
  if (!job.workOrder) return
  editingId.value = job.workOrder.id
  focus.value = { jobId: job.id }
  drawerOpen.value = true
}

function openInvoiceDialog() {
  invoiceError.value = ''
  invoiceDialogOpen.value = true
}

async function markInvoiced() {
  const ids = selectedJobs.value.map((job) => job.id)
  if (!ids.length) return
  invoicing.value = true
  invoiceError.value = ''
  let changed = 0
  try {
    // the API takes at most 200 jobs a call; each batch is all or nothing
    for (let start = 0; start < ids.length; start += INVOICE_BATCH) {
      changed += await workOrderService.changeJobStatuses(ids.slice(start, start + INVOICE_BATCH), StatusEnum.INVOICED)
    }
    notice.value = `${changed} job${changed === 1 ? '' : 's'} marked Invoiced.`
    invoiceDialogOpen.value = false
    selected.value = new Set()
    await load()
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : 'Unable to change the job status.'
    invoiceError.value = changed ? `${message} ${changed} job${changed === 1 ? ' was' : 's were'} already marked Invoiced.` : message
    if (changed) void load()
  } finally {
    invoicing.value = false
  }
}

const canSend = computed(() => !!quickBooks.value?.available && quickBooks.value.connected)

function openSendDialog() {
  sendError.value = ''
  sendDialogOpen.value = true
}

async function sendToQuickBooks() {
  const jobs = selectedJobs.value
  if (!jobs.length || jobs.length > QUICKBOOKS_MAX_JOBS) return
  sending.value = true
  sendError.value = ''
  notice.value = ''
  sendFailures.value = []
  // named before the reload, which drops jobs that have left the report
  const names = new Map(allJobs.value.map((job) => [job.id, `WO #${job.workOrder?.num || '—'} job #${job.num || '—'}`]))
  try {
    const { invoices, failures } = await quickBooksService.send(jobs.map((job) => job.id))
    if (invoices.length) {
      const numbers = invoices.map((invoice) => invoice.docNumber || invoice.quickBooksId).join(', ')
      notice.value = `Created QuickBooks invoice${invoices.length === 1 ? '' : 's'} ${numbers}.`
    }
    sendFailures.value = failures.map((failure) => `${failure.jobIds.map((id) => names.get(id) ?? 'A job no longer listed').join(', ')}: ${failure.message}`)
    sendDialogOpen.value = false
  } catch (reason) {
    sendError.value = reason instanceof Error ? reason.message : 'Unable to send the jobs to QuickBooks.'
  } finally {
    // some jobs may be invoiced even when the request failed; those left stay ticked
    await load()
    sending.value = false
  }
}

/** A CSV cell: quoted, and a leading = + - @ neutralised so a spreadsheet won't run it as a formula. */
function csvCell(value: string | number | null | undefined) {
  let text = value === null || value === undefined ? '' : String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

/** Downloads the ticked jobs, or every job when none is ticked, for invoicing. */
function exportCsv() {
  const jobs = selectedJobs.value.length ? selectedJobs.value : allJobs.value
  const header = ['Property', 'Work order', 'Job', 'Unit', 'Service', 'PO', 'Ready since', 'Job price', 'Extras', 'Extras price', 'Bill total', 'Cost total']
  const rows = jobs.map((job) => [
    job.workOrder?.property?.name ?? '',
    job.workOrder?.num ?? '',
    job.num ?? '',
    job.workOrder?.unit ?? '',
    job.serviceItem?.name ?? '',
    job.purchaseOrder ?? '',
    formatDate(job.readySince),
    (job.totalList - job.extrasList).toFixed(2),
    job.extraCount,
    job.extrasList.toFixed(2),
    job.totalList.toFixed(2),
    job.totalCost.toFixed(2),
  ])
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `ready-to-bill-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

const gridColumns = 'grid-cols-[28px_minmax(160px,1.4fr)_70px_minmax(90px,.7fr)_110px_110px_100px_90px] max-[1000px]:grid-cols-[28px_1fr_auto]'
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center gap-3 max-[680px]:flex-col max-[680px]:items-stretch">
      <p class="m-0 flex-1 text-[.84rem] text-[#717b8f] dark:text-[#8c94a5]">Jobs waiting to be invoiced, by property. Tick jobs to invoice, export or mark them Invoiced.</p>
      <Select v-model="propertyFilter" :options="propertyOptions" class="w-60 max-[680px]:w-full" aria-label="Filter by property" />
      <Button type="button" icon="pi pi-refresh" severity="secondary" outlined :loading="loading" aria-label="Refresh report" title="Refresh" @click="load" />
    </div>

    <Message v-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>
    <Message v-if="notice" severity="success" closable @close="notice = ''">{{ notice }}</Message>
    <Message v-if="sendFailures.length" severity="warn" closable @close="sendFailures = []">
      <strong>Not sent to QuickBooks</strong>
      <span v-for="failure in sendFailures" :key="failure" class="block">{{ failure }}</span>
    </Message>

    <div v-if="loading && !report" class="grid min-h-64 place-items-center" role="status" aria-label="Loading report"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" /></div>

    <template v-else-if="report">
      <div class="grid grid-cols-5 gap-3 max-[980px]:grid-cols-3 max-[560px]:grid-cols-2">
        <div v-for="tile in tiles" :key="tile.label" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] px-5 py-4 shadow-[0_12px_35px_rgba(30,41,75,.045)]">
          <p class="m-0 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase">{{ tile.label }}</p>
          <p :class="['mt-2 mb-0 text-[1.7rem] leading-none font-extrabold tracking-[-.03em] tabular-nums', tile.warn ? 'text-[#c2410c] dark:text-[#f26329]' : 'text-[#293246] dark:text-[#b6c0d4]']">{{ tile.value }}</p>
          <p v-if="tile.hint" class="mt-1.5 mb-0 text-[.75rem] text-[#8a93a4] dark:text-[#727d91]">{{ tile.hint }}</p>
        </div>
      </div>

      <!-- actions on the ticked jobs -->
      <div class="sticky top-2 z-10 flex items-center gap-3 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26]/95 px-5 py-3 shadow-[0_12px_35px_rgba(30,41,75,.06)] backdrop-blur max-[560px]:flex-wrap" role="region" aria-label="Selected jobs">
        <span class="flex-1 text-[.85rem] text-[#5f687b] dark:text-[#8890a3]" aria-live="polite"><template v-if="selectedJobs.length"><strong class="text-[#293246] dark:text-[#b6c0d4]">{{ selectedJobs.length }} selected</strong> · {{ money(selectedTotal) }}</template><template v-else>No jobs selected</template></span>
        <Button type="button" icon="pi pi-download" :label="selectedJobs.length ? 'Export selected' : 'Export all'" size="small" severity="secondary" outlined :disabled="!allJobs.length" @click="exportCsv" />
        <Button v-if="canSend" type="button" icon="pi pi-send" label="Send to QuickBooks" size="small" :disabled="!selectedJobs.length || !quickBooks?.itemId || selectedJobs.length > QUICKBOOKS_MAX_JOBS" @click="openSendDialog" />
        <Button type="button" icon="pi pi-check" label="Mark Invoiced" size="small" :disabled="!selectedJobs.length" @click="openInvoiceDialog" />
        <Button v-if="selectedJobs.length" type="button" label="Clear" size="small" severity="secondary" text @click="selected = new Set()" />
      </div>

      <p v-if="canSend && !quickBooks?.itemId" class="m-0 text-[.8rem] text-[#c2410c] dark:text-[#f26329]">Before sending to QuickBooks, <RouterLink v-if="admin" to="/settings/quickbooks" class="underline">choose a product or service</RouterLink><template v-else>an Admin must choose a product or service</template>.</p>
      <p v-else-if="canSend && selectedJobs.length > QUICKBOOKS_MAX_JOBS" class="m-0 text-[.8rem] text-[#c2410c] dark:text-[#f26329]">QuickBooks takes up to {{ QUICKBOOKS_MAX_JOBS }} jobs at a time.</p>

      <section v-for="group in groups" :key="group.property.id" class="overflow-hidden rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
        <header class="flex items-center gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] px-5 py-3.5">
          <Checkbox :model-value="groupState(group.jobs).all" :indeterminate="groupState(group.jobs).some" binary :aria-label="`Select every job at ${group.property.name || 'this property'}`" @update:model-value="toggleGroup(group.jobs)" />
          <strong class="min-w-0 flex-1 truncate text-[.95rem] text-[#293246] dark:text-[#b6c0d4]">{{ group.property.name || 'Unknown property' }}</strong>
          <span class="text-[.8rem] text-[#7d8698] dark:text-[#818a9b]">{{ group.jobCount }} job{{ group.jobCount === 1 ? '' : 's' }}</span>
          <strong class="text-[.95rem] text-[#293246] dark:text-[#b6c0d4] tabular-nums">{{ money(group.list) }}</strong>
        </header>
        <div :class="['grid gap-4 border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-5 py-2.5 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase max-[1000px]:hidden', gridColumns]">
          <span></span><span>Job</span><span>Unit</span><span>PO</span><span class="text-right">Extras</span><span class="text-right">Bill</span><span class="text-right">Cost</span><span class="text-right">Waiting</span>
        </div>
        <div v-for="job in group.jobs" :key="job.id" :class="['grid cursor-pointer items-center gap-4 border-b border-[#edf0f4] dark:border-[#27313f] px-5 py-3 last:border-b-0 hover:bg-[#fafbff]', gridColumns, selected.has(job.id) ? 'bg-[#f7f8ff] dark:bg-[#070a1d]' : 'bg-white dark:bg-[#161b26]']" @click="openJob(job)">
          <span class="flex items-center max-[1000px]:row-span-2" @click.stop><Checkbox :model-value="selected.has(job.id)" binary :aria-label="`Select job ${job.num || ''}, work order ${job.workOrder?.num || ''}`" @update:model-value="(checked: boolean) => toggleJob(job.id, checked)" /></span>
          <span class="min-w-0"><span class="block truncate text-[.88rem] font-bold text-[#293246] dark:text-[#b6c0d4]">{{ job.serviceItem?.name || 'Job' }}</span><small class="mt-0.5 block text-[#8a93a4] dark:text-[#727d91]">WO #{{ job.workOrder?.num || '—' }} · Job #{{ job.num || '—' }}<span class="min-[1001px]:hidden"> · Unit {{ job.workOrder?.unit || '—' }}<template v-if="job.purchaseOrder"> · PO {{ job.purchaseOrder }}</template><template v-if="job.extraCount"> · {{ job.extraCount }} extra{{ job.extraCount === 1 ? '' : 's' }}</template></span></small></span>
          <span class="text-[.84rem] font-semibold text-[#4e586d] dark:text-[#949eb2] max-[1000px]:hidden">{{ job.workOrder?.unit || '—' }}</span>
          <span class="truncate text-[.84rem] text-[#4e586d] dark:text-[#949eb2] max-[1000px]:hidden">{{ job.purchaseOrder || '—' }}</span>
          <span class="text-right text-[.84rem] text-[#4e586d] dark:text-[#949eb2] tabular-nums max-[1000px]:hidden"><template v-if="job.extraCount">{{ money(job.extrasList) }}<small class="block text-[#9aa2b0] dark:text-[#657082]">{{ job.extraCount }} item{{ job.extraCount === 1 ? '' : 's' }}</small></template><template v-else>—</template></span>
          <span class="text-right text-[.9rem] font-bold text-[#293246] dark:text-[#b6c0d4] tabular-nums max-[1000px]:col-start-3 max-[1000px]:row-start-1">{{ money(job.totalList) }}</span>
          <span class="text-right text-[.84rem] text-[#717b8f] dark:text-[#8c94a5] tabular-nums max-[1000px]:hidden">{{ money(job.totalCost) }}</span>
          <span :class="['text-right text-[.84rem] font-bold tabular-nums max-[1000px]:col-start-3 max-[1000px]:row-start-2', job.daysReady > LATE_DAYS ? 'text-[#c2410c] dark:text-[#f26329]' : 'text-[#4e586d] dark:text-[#949eb2]']" :title="`Ready to Bill since ${formatTimestamp(job.readySince)}`">{{ dayLabel(job.daysReady) }}</span>
        </div>
      </section>

      <div v-if="!groups.length" class="grid min-h-48 place-items-center rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] px-6 py-12 text-center"><div><span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]"><i class="pi pi-check" /></span><strong class="mt-4 block">Nothing waiting to be billed</strong><p class="mt-1 text-sm text-[#858ea0] dark:text-[#778195]">Jobs show up here when they’re marked Ready to Bill.</p></div></div>

      <p class="m-0 text-[.75rem] text-[#8a93a4] dark:text-[#727d91]"><i class="pi pi-info-circle mr-1.5 text-[.7rem]" />As of {{ formatTimestamp(report.asOf) }}. Bill is the job’s price plus its extras.</p>
    </template>

    <Dialog v-model:visible="invoiceDialogOpen" modal header="Mark Invoiced" class="w-[min(28rem,calc(100vw-2rem))]" :closable="!invoicing">
      <form class="flex flex-col gap-4" @submit.prevent="markInvoiced">
        <p class="m-0 text-sm text-[#5f687b] dark:text-[#8890a3]">Mark {{ selectedJobs.length }} job{{ selectedJobs.length === 1 ? '' : 's' }} totalling <strong class="text-[#293246] dark:text-[#b6c0d4]">{{ money(selectedTotal) }}</strong> as Invoiced? They’ll leave this report.</p>
        <Message v-if="invoiceError" severity="error" :closable="false">{{ invoiceError }}</Message>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="invoicing" @click="invoiceDialogOpen = false" />
          <Button type="submit" label="Mark Invoiced" :loading="invoicing" />
        </div>
      </form>
    </Dialog>

    <Dialog v-model:visible="sendDialogOpen" modal header="Send to QuickBooks" class="w-[min(28rem,calc(100vw-2rem))]" :closable="!sending" :close-on-escape="!sending">
      <form class="flex flex-col gap-4" @submit.prevent="sendToQuickBooks">
        <p class="m-0 text-sm text-[#5f687b] dark:text-[#8890a3]">Invoice {{ selectedJobs.length }} job{{ selectedJobs.length === 1 ? '' : 's' }} totalling <strong class="text-[#293246] dark:text-[#b6c0d4]">{{ money(selectedTotal) }}</strong> in {{ quickBooks?.companyName || 'QuickBooks' }}? One invoice is made per property, and the jobs are marked Invoiced.</p>
        <Message v-if="sendError" severity="error" :closable="false">{{ sendError }}</Message>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="sending" @click="sendDialogOpen = false" />
          <Button type="submit" label="Send" :loading="sending" />
        </div>
      </form>
    </Dialog>

    <WorkOrderDrawer v-model:visible="drawerOpen" :order-id="editingId" :focus="focus" @saved="load" @deleted="load" />
  </div>
</template>
