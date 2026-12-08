<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import WorkOrderDrawer from '../WorkOrderDrawer.vue'
import { propertyService, type Property } from '../../services/PropertyService'
import { reportService, type AgingJob, type OpenJobsAgingReport } from '../../services/ReportService'
import { userName } from '../../services/User'
import { formatDate, formatTimestamp } from '../../utils/workOrderFormat'
import { persistedRef } from '../../utils/persistedRef'
import { jobStatusTextStyle } from '../../constants/jobStatus'

/** Open jobs by status and time in that status, from `GET /api/reports/open-jobs-aging`. */

const PAGE_SIZE = 50
/** Cell tints from fresh to old; buckets past the last reuse it. */
const BUCKET_TINTS = ['#f1f8f4', '#fbf7e6', '#fdeee3', '#fbe3e3']
const tint = (index: number) => BUCKET_TINTS[Math.min(index, BUCKET_TINTS.length - 1)]

const ALL_PROPERTIES = 'All properties'
const propertyFilter = persistedRef('report-aging-property', ALL_PROPERTIES)
const properties = ref<Property[]>([])
const propertyOptions = computed(() => [ALL_PROPERTIES, ...properties.value.map((item) => item.name).sort()])
const propertyId = () => properties.value.find((item) => item.name === propertyFilter.value)?.id ?? undefined

const report = ref<OpenJobsAgingReport | null>(null)
const jobs = ref<AgingJob[]>([])
const total = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const loadError = ref('')
/** Narrows the list below the table: a status, an age bucket, or both. The table always shows every open job. */
const statusPick = ref<string | null>(null)
const bucketPick = ref<string | null>(null)

const drawerOpen = ref(false)
const editingId = ref<string | null>(null)
/** The clicked job, which the drawer opens on. */
const focus = ref<{ jobId: string } | null>(null)

let loadSeq = 0
/** Fetches the report for the current property and picks; `append` adds the next page of the list instead. */
async function load(append = false) {
  const seq = ++loadSeq
  if (append) loadingMore.value = true
  else loading.value = true
  loadError.value = ''
  try {
    const next = await reportService.openJobsAging({
      propertyId: propertyId(),
      status: statusPick.value ?? undefined,
      bucket: bucketPick.value ?? undefined,
      limit: PAGE_SIZE,
      offset: append ? jobs.value.length : 0,
    })
    if (seq !== loadSeq) return
    report.value = next
    jobs.value = append ? [...jobs.value, ...next.jobs] : next.jobs
    total.value = next.total
  } catch (reason) {
    if (seq !== loadSeq) return
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load the aging report.'
  } finally {
    if (seq === loadSeq) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

onMounted(() => {
  void propertyService.list().then((view) => { properties.value = view.properties }).catch(() => {}).then(() => {
    if (propertyFilter.value !== ALL_PROPERTIES && !properties.value.some((item) => item.name === propertyFilter.value)) propertyFilter.value = ALL_PROPERTIES
    return load()
  })
})
watch(propertyFilter, () => {
  statusPick.value = null
  bucketPick.value = null
  void load()
})

const buckets = computed(() => report.value?.buckets ?? [])
const matrix = computed(() => report.value?.matrix ?? [])
const staleDays = computed(() => report.value?.staleDays ?? 7)
const count = (status: string, bucket: string) => matrix.value.find((row) => row.status === status)?.counts[bucket] ?? 0
const columnTotal = (bucket: string) => matrix.value.reduce((sum, row) => sum + (row.counts[bucket] ?? 0), 0)

const tiles = computed<{ label: string; value: string | number; hint?: string; warn?: boolean }[]>(() => {
  const summary = report.value?.summary
  if (!summary) return []
  return [
    { label: 'Open jobs', value: summary.open },
    {
      label: `Over ${staleDays.value} days in status`,
      value: summary.stale,
      hint: summary.open ? `${Math.round((summary.stale / summary.open) * 100)}% of open` : '',
      warn: summary.stale > 0,
    },
    { label: 'Unassigned', value: summary.unassigned },
    { label: 'Unscheduled', value: summary.unscheduled },
    { label: 'Oldest', value: summary.oldestDaysInStatus === null ? '—' : dayLabel(summary.oldestDaysInStatus), hint: 'in its current status' },
  ]
})

const pickLabel = computed(() => {
  const parts = [statusPick.value, buckets.value.find((bucket) => bucket.key === bucketPick.value)?.label].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'All open jobs'
})

function pick(status: string | null, bucket: string | null) {
  const same = statusPick.value === status && bucketPick.value === bucket
  statusPick.value = same ? null : status
  bucketPick.value = same ? null : bucket
  void load()
}
const isPicked = (status: string | null, bucket: string | null) => statusPick.value === status && bucketPick.value === bucket

function dayLabel(days: number) {
  return days === 1 ? '1 day' : `${days} days`
}

function avgLabel(days: number | null) {
  return days === null ? '—' : `${days.toFixed(1)} d`
}

function openJob(job: AgingJob) {
  if (!job.workOrder) return
  editingId.value = job.workOrder.id
  focus.value = { jobId: job.id }
  drawerOpen.value = true
}

const cellButton = 'w-full cursor-pointer rounded-md border-0 px-2 py-2 text-center font-[inherit] text-[.88rem] font-bold tabular-nums transition-shadow hover:shadow-[inset_0_0_0_2px_#c9cdf5]'
const pickedRing = 'shadow-[inset_0_0_0_2px_#5962d8]'
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center gap-3 max-[680px]:flex-col max-[680px]:items-stretch">
      <p class="m-0 flex-1 text-[.84rem] text-[#717b8f] dark:text-[#8c94a5]">Open jobs by status and how long they’ve been in it. Click a number to list those jobs.</p>
      <Select v-model="propertyFilter" :options="propertyOptions" class="w-60 max-[680px]:w-full" aria-label="Filter by property" />
      <Button type="button" icon="pi pi-refresh" severity="secondary" outlined :loading="loading" aria-label="Refresh report" title="Refresh" @click="load()" />
    </div>

    <Message v-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>

    <div v-if="loading && !report" class="grid min-h-64 place-items-center" role="status" aria-label="Loading report"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" /></div>

    <template v-else-if="report">
      <!-- summary tiles -->
      <div class="grid grid-cols-5 gap-3 max-[980px]:grid-cols-3 max-[560px]:grid-cols-2">
        <div v-for="tile in tiles" :key="tile.label" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] px-5 py-4 shadow-[0_12px_35px_rgba(30,41,75,.045)]">
          <p class="m-0 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase">{{ tile.label }}</p>
          <p :class="['mt-2 mb-0 text-[1.7rem] leading-none font-extrabold tracking-[-.03em] tabular-nums', tile.warn ? 'text-[#c2410c] dark:text-[#f26329]' : 'text-[#293246] dark:text-[#b6c0d4]']">{{ tile.value }}</p>
          <p v-if="tile.hint" class="mt-1.5 mb-0 text-[.75rem] text-[#8a93a4] dark:text-[#727d91]">{{ tile.hint }}</p>
        </div>
      </div>

      <!-- status × age matrix -->
      <section class="overflow-x-auto rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
        <table class="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr class="border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase">
              <th class="px-5 py-3 font-extrabold">Status</th>
              <th v-for="bucket in buckets" :key="bucket.key" class="px-2 py-3 text-center font-extrabold">{{ bucket.label }}</th>
              <th class="px-5 py-3 text-center font-extrabold">Total</th>
              <th class="px-5 py-3 text-right font-extrabold" title="Average days in this status">Avg</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in matrix" :key="row.status" class="border-b border-[#edf0f4] dark:border-[#27313f]">
              <th scope="row" class="px-5 py-2"><span class="text-[.86rem] font-bold" :style="jobStatusTextStyle(row.status)">{{ row.status }}</span></th>
              <td v-for="(bucket, index) in buckets" :key="bucket.key" class="px-2 py-1.5">
                <button v-if="count(row.status, bucket.key)" type="button" :class="[cellButton, 'text-[#293246] dark:text-[#b6c0d4]', isPicked(row.status, bucket.key) ? pickedRing : '']" :style="{ backgroundColor: tint(index) }" :aria-pressed="isPicked(row.status, bucket.key)" :aria-label="`${count(row.status, bucket.key)} ${row.status} jobs, ${bucket.label}`" @click="pick(row.status, bucket.key)">{{ count(row.status, bucket.key) }}</button>
                <span v-else class="block py-2 text-center text-[.88rem] text-[#c3c8d2] dark:text-[#4c5566]">·</span>
              </td>
              <td class="px-5 py-1.5"><button v-if="row.total" type="button" :class="[cellButton, 'bg-transparent text-[#4e586d] dark:text-[#949eb2]', isPicked(row.status, null) ? pickedRing : '']" :aria-pressed="isPicked(row.status, null)" :aria-label="`All ${row.total} ${row.status} jobs`" @click="pick(row.status, null)">{{ row.total }}</button><span v-else class="block py-2 text-center text-[.88rem] text-[#c3c8d2] dark:text-[#4c5566]">0</span></td>
              <td class="px-5 py-1.5 text-right text-[.84rem] text-[#717b8f] dark:text-[#8c94a5] tabular-nums">{{ avgLabel(row.avgDaysInStatus) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="bg-[#fafbfc] dark:bg-[#0f1215]">
              <th scope="row" class="px-5 py-2 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase">All open</th>
              <td v-for="bucket in buckets" :key="bucket.key" class="px-2 py-1.5"><button type="button" :class="[cellButton, 'bg-transparent text-[#4e586d] dark:text-[#949eb2]', isPicked(null, bucket.key) ? pickedRing : '']" :aria-pressed="isPicked(null, bucket.key)" :aria-label="`All open jobs, ${bucket.label}`" @click="pick(null, bucket.key)">{{ columnTotal(bucket.key) }}</button></td>
              <td class="px-5 py-1.5"><button type="button" :class="[cellButton, 'bg-transparent text-[#293246] dark:text-[#b6c0d4]', isPicked(null, null) ? pickedRing : '']" aria-label="All open jobs" @click="pick(null, null)">{{ report.summary.open }}</button></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </section>

      <!-- drill-down list -->
      <section class="overflow-hidden rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]" :aria-busy="loading">
        <div class="flex items-center gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] px-5 py-3.5">
          <strong class="flex-1 text-[.9rem] text-[#293246] dark:text-[#b6c0d4]">{{ pickLabel }}</strong>
          <span class="text-[.8rem] font-semibold text-[#7d8698] dark:text-[#818a9b]" aria-live="polite">{{ total }} job{{ total === 1 ? '' : 's' }}, longest in status first</span>
          <Button v-if="statusPick || bucketPick" type="button" label="Show all" size="small" severity="secondary" text @click="pick(null, null)" />
        </div>
        <div class="grid grid-cols-[minmax(170px,1.3fr)_80px_110px_minmax(130px,1fr)_minmax(130px,1fr)_120px_100px] gap-4 border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-5 py-3 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase max-[1100px]:hidden">
          <span>Property</span><span>Unit</span><span>Status</span><span>Assigned to</span><span>Service</span><span>Scheduled</span><span class="text-right">In status</span>
        </div>
        <div v-if="loading && !jobs.length" class="grid min-h-40 place-items-center" role="status" aria-label="Loading jobs"><ProgressSpinner stroke-width="4" class="!h-8 !w-8" /></div>
        <div v-else-if="jobs.length" :class="loading ? 'opacity-60' : ''">
          <button v-for="job in jobs" :key="job.id" type="button" class="grid w-full cursor-pointer grid-cols-[minmax(170px,1.3fr)_80px_110px_minmax(130px,1fr)_minmax(130px,1fr)_120px_100px] items-center gap-x-4 gap-y-1.5 border-0 border-b border-[#edf0f4] dark:border-[#27313f] bg-white dark:bg-[#161b26] px-5 py-3.5 text-left font-[inherit] last:border-b-0 hover:bg-[#fafbff] max-[1100px]:grid-cols-[1fr_auto]" @click="openJob(job)">
            <span class="min-w-0"><span class="block truncate text-[.9rem] font-bold text-[#293246] dark:text-[#b6c0d4]">{{ job.workOrder?.property?.name || 'Unknown property' }}</span><small class="mt-1 block text-[#8a93a4] dark:text-[#727d91]">WO #{{ job.workOrder?.num || '—' }} · Job #{{ job.num || '—' }}<span class="min-[1101px]:hidden"> · Unit {{ job.workOrder?.unit || '—' }} · <span :style="jobStatusTextStyle(job.status)">{{ job.status }}</span> · {{ userName(job.assignedTo) || 'Unassigned' }}</span></small></span>
            <span class="text-[.84rem] font-semibold text-[#4e586d] dark:text-[#949eb2] max-[1100px]:hidden">{{ job.workOrder?.unit || '—' }}</span>
            <span class="text-[.84rem] font-bold max-[1100px]:hidden" :style="jobStatusTextStyle(job.status)">{{ job.status || '—' }}</span>
            <span :class="['truncate text-[.84rem] max-[1100px]:hidden', job.assignedTo ? 'text-[#4e586d] dark:text-[#949eb2]' : 'font-semibold text-[#c2410c] dark:text-[#f26329]']">{{ userName(job.assignedTo) || 'Unassigned' }}</span>
            <span class="truncate text-[.84rem] text-[#4e586d] dark:text-[#949eb2] max-[1100px]:hidden">{{ job.serviceItem?.name || '—' }}</span>
            <span class="text-[.84rem] text-[#4e586d] dark:text-[#949eb2] max-[1100px]:hidden">{{ formatDate(job.scheduled) }}</span>
            <span :class="['text-right text-[.84rem] font-bold tabular-nums', job.daysInStatus > staleDays ? 'text-[#c2410c] dark:text-[#f26329]' : 'text-[#4e586d] dark:text-[#949eb2]']" :title="`${job.status} since ${formatTimestamp(job.inStatusSince)}${job.statusBy ? ` (${userName(job.statusBy)})` : ''}`">{{ dayLabel(job.daysInStatus) }}</span>
          </button>
        </div>
        <div v-else class="grid min-h-40 place-items-center px-6 py-10 text-center"><div><span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]"><i class="pi pi-check" /></span><strong class="mt-4 block">No open jobs here</strong></div></div>
        <div v-if="jobs.length && jobs.length < total" class="flex justify-center border-t border-[#e8ebf1] dark:border-[#272f3f] p-4"><Button type="button" label="Load more" severity="secondary" text :loading="loadingMore" @click="load(true)" /></div>
      </section>

      <p class="m-0 text-[.75rem] text-[#8a93a4] dark:text-[#727d91]"><i class="pi pi-info-circle mr-1.5 text-[.7rem]" />As of {{ formatTimestamp(report.asOf) }}.</p>
    </template>

    <WorkOrderDrawer v-model:visible="drawerOpen" :order-id="editingId" :focus="focus" @saved="load()" @deleted="load()" />
  </div>
</template>
