<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import MultiSelect from 'primevue/multiselect'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import ToggleSwitch from 'primevue/toggleswitch'
import { RouterLink } from 'vue-router'
import { dropMinutes } from '../utils/dropTime'
import { persistedRef } from '../utils/persistedRef'
import AppHeader from '../components/AppHeader.vue'
import UserDetail from '../components/UserDetail.vue'
import WorkOrderDrawer from '../components/WorkOrderDrawer.vue'
import SendScheduleDialog from '../components/SendScheduleDialog.vue'
import { INITIAL_STATUS, isClosedStatus, jobStatusStyle, jobStatusTextStyle, StatusEnum } from '../constants/jobStatus'
import { RoleEnum } from '../constants/roles'
import { loadSession } from '../session'
import { orderRequest, type OrderFocus } from '../services/inboxNavigation'
import { schedulerService, type DispatchResult, type ScheduleEvent, type ScheduleJob, type ScheduleUser } from '../services/SchedulerService'
import { addDays, dayOf, daysBetween, formatInZone, startOfDay, startOfWeekDay, today, zonedParts, zonedTime } from '../utils/timeZone'

/** One card: a job from the API, scheduled or in the unscheduled queue. */
interface ScheduleItem {
  id: string
  /** null while the job sits in the unscheduled queue. */
  resourceId: string | null
  day: number | null
  /** Order within the day (lower first). */
  priority: number
  /** True while a move is being saved. */
  saving: boolean
  property: string
  detail: string
  status: string
  alert: boolean
  dispatched: boolean
  updatedByTech: boolean
  source: ScheduleJob
}

interface Resource {
  id: string
  name: string
  roles: string[]
  color: string | null
}

function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Preferences just won't persist when storage is unavailable.
  }
}

/** `YYYY-MM-DD` of the Sunday that starts the week shown, in the tenant's time zone. */
const weekStart = ref(startOfWeekDay(today()))
/** Selected user type names; none means no filter. */
const selectedUserTypes = persistedRef<string[]>('scheduler-user-types', [])
const userTypes = ref<string[]>([])
const hideSunday = ref(readPreference('scheduler-show-sunday') !== 'true')
const hideSaturday = ref(readPreference('scheduler-hide-saturday') === 'true')
const settingsOpen = ref(false)
const eventOpen = ref(false)
const queueOpen = ref(false)
/** The Send schedule dialog; the grid doesn't refresh while it's open. */
const sendOpen = ref(false)
/** `retimedJobId` offers a Change button for the time a drop gave that job. */
const notice = ref<{ severity: 'success' | 'error'; text: string; retimedJobId?: string } | null>(null)
const timeJobId = ref<string | null>(null)
/** `HH:mm`, as a time input holds it. */
const timeValue = ref('')
let noticeTimer: number | undefined
const jobOpen = ref(false)
const orderOpen = ref(false)
/** Work order shown in the drawer; null creates a new one. */
const orderId = ref<string | null>(null)
/** The job and note the drawer should show, when the inbox asked for one. */
const focus = ref<OrderFocus | null>(null)
watch(orderOpen, (open) => {
  if (!open) focus.value = null
})
const draggedJobId = ref<string | null>(null)
const selectedJob = ref<ScheduleItem | null>(null)
/** The note being edited; null while adding a new one. */
const eventId = ref<string | null>(null)
const eventResource = ref<string | null>(null)
/** `YYYY-MM-DD` values of the date inputs; `eventEnd` empty means a one-day note. */
const eventStart = ref('')
const eventEnd = ref('')
const eventNote = ref('')
const eventSaving = ref(false)
const eventError = ref('')
const eventConfirmDelete = ref(false)

/** The team member whose details are open in the side panel. */
const openUserId = ref<string | null>(null)
/** The API only lets Admins and Super Admins read and change other users. */
const canViewUsers = ref(false)

const loading = ref(true)
const loadError = ref('')
const resources = ref<Resource[]>([])
const jobs = ref<ScheduleItem[]>([])
/** The week's notes from the API. A note covering several days shows in each of them. */
const events = ref<ScheduleEvent[]>([])
let loadSequence = 0

function jobClasses(item: ScheduleItem) {
  return [
    'relative mb-[.38rem] block min-h-12 w-full cursor-grab overflow-hidden rounded-[.65rem] border border-[rgba(36,48,71,.7)] px-[.58rem] pt-2 pb-[.45rem] pr-[1.65rem] text-left font-[inherit] shadow-sm hover:z-[1] hover:-translate-y-px hover:shadow-md active:cursor-grabbing',
    item.alert ? '!border-2 !border-[#ff4d4f] dark:border-[#ff999a] pt-[calc(.5rem-1px)]' : '',
    draggedJobId.value === item.id ? 'opacity-35' : '',
    item.saving ? 'animate-pulse cursor-wait' : '',
  ]
}

/** Status colors, plus a red border for an alerted job (inline so no other border rule can override it). */
function jobStyle(item: ScheduleItem) {
  return item.alert ? { ...jobStatusStyle(item.status), borderColor: '#ff4d4f' } : jobStatusStyle(item.status)
}

const visibleResources = computed(() => resources.value)

const visibleDays = computed(() => {
  const days = []
  if (!hideSunday.value) days.push(0)
  days.push(1, 2, 3, 4, 5)
  if (!hideSaturday.value) days.push(6)
  return days
})

const monthLabel = computed(() => {
  const end = dateForDay(visibleDays.value.at(-1) ?? 6)
  const startMonth = formatInZone(dateForDay(0), { month: 'long' })
  const endMonth = formatInZone(end, { month: 'long' })
  return startMonth === endMonth ? startMonth : `${startMonth} – ${endMonth}`
})

const weekRange = computed(() => {
  const start = dateForDay(visibleDays.value[0] ?? 0)
  const end = dateForDay(visibleDays.value.at(-1) ?? 6)
  return `${formatShortDate(start)} – ${formatShortDate(end)}, ${formatInZone(end, { year: 'numeric' })}`
})

const jobCount = computed(() => jobs.value.filter((item) => item.source && item.resourceId !== null).length)
const unscheduledJobs = computed(() => jobs.value.filter((item) => item.resourceId === null))

/** The calendar day (`YYYY-MM-DD`) of a day of the week shown. */
function dayString(day: number) {
  return addDays(weekStart.value, day)
}

/** Midnight, in the tenant's time zone, of a day of the week shown. */
function dateForDay(day: number) {
  return startOfDay(dayString(day))
}

function formatShortDate(date: Date) {
  return formatInZone(date, { month: 'short', day: 'numeric' })
}

function formatDateTime(iso: string | null) {
  if (!iso) return 'Not scheduled'
  return formatInZone(iso, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function dayName(day: number) {
  return formatInZone(dateForDay(day), { weekday: 'short' }).toUpperCase()
}

function isToday(day: number) {
  return dayString(day) === today()
}

/** Index 0–6 of the job's calendar day (in the tenant's time zone) within the week shown, or null if outside it. */
function dayIndex(iso: string | null): number | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const index = daysBetween(weekStart.value, dayOf(date))
  return index >= 0 && index < 7 ? index : null
}

function personName(user: ScheduleUser) {
  return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email || 'Unnamed user'
}

function toItem(job: ScheduleJob, resourceId: string | null): ScheduleItem | null {
  const day = resourceId === null ? null : dayIndex(job.scheduled)
  if (resourceId !== null && day === null) return null
  const status = job.status?.trim() || INITIAL_STATUS
  const detail = [job.workOrder?.unit, job.serviceItem?.name].filter(Boolean).join(' · ')
  return {
    id: job.id,
    resourceId,
    day,
    property: job.workOrder?.property?.name || 'Unknown property',
    detail: detail || (job.num ? `Job ${job.num}` : ''),
    status,
    priority: job.priority ?? 0,
    saving: false,
    alert: job.alert,
    dispatched: job.dispatched,
    updatedByTech: job.techUpdated,
    source: job,
  }
}

/** `silent` refreshes in the background: no spinner, and a failure keeps the grid as it is. */
async function loadWeek(silent = false) {
  const sequence = ++loadSequence
  if (!silent) {
    loading.value = true
    loadError.value = ''
  }
  try {
    const [users, unscheduled] = await Promise.all([
      schedulerService.weekly(weekStart.value, selectedUserTypes.value),
      schedulerService.unscheduled(),
    ])
    if (sequence !== loadSequence) return
    resources.value = users.map((user) => ({
      id: user.id,
      name: personName(user),
      roles: user.roles ?? [],
      color: user.color || null,
    }))
    jobs.value = users.flatMap((user) => (user.workOrderJobs ?? [])
      .map((job) => toItem(job, user.id))
      .filter((item): item is ScheduleItem => item !== null))
    jobs.value.push(...unscheduled
      .map((job) => toItem(job, null))
      .filter((item): item is ScheduleItem => item !== null))
    events.value = users.flatMap((user) => user.schedulerEvents ?? [])
  } catch (reason) {
    if (sequence !== loadSequence || silent) return
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load the schedule.'
    resources.value = []
    jobs.value = []
    events.value = []
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

function jobsFor(resourceId: string, day: number) {
  return jobs.value
    .filter((item) => item.resourceId === resourceId && item.day === day)
    .sort((a, b) => scheduledTime(a) - scheduledTime(b) || a.priority - b.priority)
}

function scheduledTime(item: ScheduleItem): number {
  return item.source.scheduled ? Date.parse(item.source.scheduled) : 0
}

/** The card's hover text; the time is in the tenant's time zone. */
function cardTitle(item: ScheduleItem) {
  const time = item.source.scheduled ? formatInZone(item.source.scheduled, { hour: 'numeric', minute: '2-digit' }) : 'Not set'
  return `${item.property}\n${item.detail}\nTime: ${time}\nStatus: ${item.status}`
}

function showNotice(severity: 'success' | 'error', text: string, retimedJobId?: string) {
  window.clearTimeout(noticeTimer)
  notice.value = { severity, text, retimedJobId }
  // longer when there is a button to reach
  noticeTimer = window.setTimeout(() => { notice.value = null }, retimedJobId ? 10_000 : 5000)
}

function shiftWeek(amount: number) {
  notice.value = null
  weekStart.value = addDays(weekStart.value, amount * 7)
}

function goToToday() {
  const thisWeek = startOfWeekDay(today())
  if (thisWeek !== weekStart.value) weekStart.value = thisWeek
}

function startDrag(item: ScheduleItem, event: DragEvent) {
  if (item.saving) {
    event.preventDefault()
    return
  }
  draggedJobId.value = item.id
  event.dataTransfer?.setData('text/plain', item.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

/** A job's time of day in the tenant's time zone, in minutes after midnight; null when it has none. */
function minutesOfDay(item: ScheduleItem): number | null {
  const current = item.source.scheduled ? new Date(item.source.scheduled) : null
  if (!current || Number.isNaN(current.getTime())) return null
  const { hour, minute } = zonedParts(current)
  return hour * 60 + minute
}

function timeOnDay(day: number, minutes: number): Date {
  const [year, month, date] = dayString(day).split('-').map(Number)
  return zonedTime(year, month, date, Math.floor(minutes / 60), minutes % 60)
}

/**
 * Drops the dragged job on a day, before the card `beforeId` (or last). It keeps its time of day if that fits
 * there, and otherwise takes one from its neighbors (see dropMinutes).
 */
async function dropJob(resourceId: string, day: number, beforeId?: string) {
  const jobId = draggedJobId.value
  draggedJobId.value = null
  const item = jobs.value.find((candidate) => candidate.id === jobId)
  if (!item?.source || item.saving) return

  const cell = jobsFor(resourceId, day)
  const sameCell = item.resourceId === resourceId && item.day === day
  if (sameCell && beforeId === item.id) return
  const others = cell.filter((other) => other.id !== item.id)
  const beforeIndex = beforeId ? others.findIndex((other) => other.id === beforeId) : -1
  const position = beforeIndex >= 0 ? beforeIndex : others.length
  if (sameCell && cell.findIndex((other) => other.id === item.id) === position) return

  const own = minutesOfDay(item)
  const above = others[position - 1]
  const below = others[position]
  const minutes = dropMinutes(own, above ? minutesOfDay(above) : null, below ? minutesOfDay(below) : null)
  const saved = await saveMove(item, resourceId, day, timeOnDay(day, minutes), position)
  if (saved && minutes !== own) {
    const time = formatInZone(timeOnDay(day, minutes), { hour: 'numeric', minute: '2-digit' })
    showNotice('success', `${item.property} is now set for ${time}.`, item.id)
  }
}

/** Opens the time of the job a drop just retimed. */
function changeTime(jobId: string) {
  const item = jobs.value.find((candidate) => candidate.id === jobId)
  const minutes = item ? minutesOfDay(item) : null
  if (minutes === null) return
  timeValue.value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  timeJobId.value = jobId
  notice.value = null
}

async function saveTime() {
  const item = jobs.value.find((candidate) => candidate.id === timeJobId.value)
  const [hour, minute] = timeValue.value.split(':').map(Number)
  if (!item || item.saving || item.resourceId === null || item.day === null || Number.isNaN(minute)) return
  timeJobId.value = null
  const minutes = hour * 60 + minute
  if (minutes === minutesOfDay(item)) return
  const position = jobsFor(item.resourceId, item.day)
    .filter((other) => other.id !== item.id && (minutesOfDay(other) ?? 0) <= minutes).length
  await saveMove(item, item.resourceId, item.day, timeOnDay(item.day, minutes), position)
}

/**
 * Saves a job's team member, time and place in the day with PUT /scheduler/jobs/{id}. The grid updates right away
 * and rolls back if the save fails; returns whether it was saved.
 */
async function saveMove(item: ScheduleItem, resourceId: string, day: number, scheduled: Date, position: number) {
  const others = jobsFor(resourceId, day).filter((other) => other.id !== item.id)
  const previous = {
    resourceId: item.resourceId, day: item.day, priority: item.priority,
    status: item.status, dispatched: item.dispatched,
  }
  const previousSourceStatus = item.source.status
  const previousScheduled = item.source.scheduled
  const previousOrder = new Map(others.map((other) => [other, other.priority]))
  const moved = item.resourceId !== resourceId || !previousScheduled || Date.parse(previousScheduled) !== scheduled.getTime()

  others.splice(position, 0, item)
  others.forEach((other, index) => { other.priority = index })
  // An open job with a new time or team member is a fresh assignment to confirm; the server does the same.
  if (moved) {
    item.dispatched = false
    if (!isClosedStatus(item.source.status)) {
      item.status = StatusEnum.ASSIGNED
      item.source.status = StatusEnum.ASSIGNED
    }
  }
  item.resourceId = resourceId
  item.day = day
  item.source.scheduled = scheduled.toISOString()
  item.saving = true

  try {
    const result = await schedulerService.moveJob(item.id, { assignedTo: resourceId, scheduled, priority: position })
    const order = new Map(result.dayOrder.map((entry) => [entry.jobId, entry.priority]))
    for (const job of jobs.value) {
      const priority = order.get(job.id)
      if (priority !== undefined) job.priority = priority
    }
    item.dispatched = result.dispatched
    item.source.scheduled = new Date(result.scheduled).toISOString()
    item.source.priority = result.priority
    item.source.dispatched = result.dispatched
    return true
  } catch (reason) {
    Object.assign(item, previous)
    item.source.status = previousSourceStatus
    item.source.scheduled = previousScheduled
    previousOrder.forEach((priority, other) => { other.priority = priority })
    showNotice('error', reason instanceof Error ? reason.message : 'Unable to move the job.')
    return false
  } finally {
    item.saving = false
  }
}

/**
 * A job dropped anywhere that isn't a schedulable cell (cells stop their own drops) goes back to the
 * unscheduled queue: its team member and scheduled date are cleared and its status goes back to New (the queue
 * holds only New jobs) via POST /scheduler/jobs/{id}/unschedule. Rolls back if the save fails.
 */
async function unscheduleDrop() {
  const jobId = draggedJobId.value
  draggedJobId.value = null
  const item = jobs.value.find((candidate) => candidate.id === jobId)
  if (!item?.source || item.saving || item.resourceId === null) return

  const previous = {
    resourceId: item.resourceId, day: item.day, priority: item.priority, scheduled: item.source.scheduled,
    status: item.status, sourceStatus: item.source.status, dispatched: item.dispatched,
  }
  item.resourceId = null
  item.day = null
  item.source.scheduled = null
  item.status = INITIAL_STATUS
  item.source.status = INITIAL_STATUS
  item.dispatched = false
  item.saving = true
  try {
    await schedulerService.unscheduleJob(item.id)
  } catch (reason) {
    item.resourceId = previous.resourceId
    item.day = previous.day
    item.priority = previous.priority
    item.source.scheduled = previous.scheduled
    item.status = previous.status
    item.source.status = previous.sourceStatus
    item.dispatched = previous.dispatched
    showNotice('error', reason instanceof Error ? reason.message : 'Unable to unschedule the job.')
  } finally {
    item.saving = false
  }
}

function openJob(item: ScheduleItem) {
  if (!item.source) return
  selectedJob.value = item
  jobOpen.value = true
}

function newWorkOrder() {
  orderId.value = null
  orderOpen.value = true
}

function editWorkOrder() {
  const id = selectedJob.value?.source?.workOrder?.id
  if (!id) return
  orderId.value = id
  focus.value = { jobId: selectedJob.value!.id }
  jobOpen.value = false
  orderOpen.value = true
}

/** The inbox asks to see a work order. One that is already open stays, so unsaved edits aren't lost. */
watch(orderRequest, (request) => {
  if (!request || orderOpen.value) return
  orderId.value = request.id
  focus.value = { jobId: request.jobId, noteId: request.noteId }
  jobOpen.value = false
  orderOpen.value = true
})

/** Jobs of a new or edited work order show up in the unscheduled queue (or move on the grid), so reload. */
function onOrderSaved() {
  void loadWeek()
}

/** Midnight, in the tenant's time zone, of an API date such as `2026-11-25`. */
function parseDate(value: string) {
  return startOfDay(value)
}

/** Notes on a team member's row that cover the given day of the week (ISO dates compare as text). */
function eventsFor(resourceId: string, day: number) {
  const date = dayString(day)
  return events.value.filter((note) => note.userId === resourceId && note.startDate <= date && date <= note.endDate)
}

function noteTitle(note: ScheduleEvent) {
  const first = formatShortDate(parseDate(note.startDate))
  return note.endDate === note.startDate ? `${note.name}\n${first}` : `${note.name}\n${first} – ${formatShortDate(parseDate(note.endDate))}`
}

function openEventDialog() {
  eventId.value = null
  eventResource.value = visibleResources.value[0]?.id ?? null
  eventStart.value = dayString(visibleDays.value[0] ?? 1)
  eventEnd.value = ''
  eventNote.value = ''
  eventError.value = ''
  eventConfirmDelete.value = false
  eventOpen.value = true
}

function editEvent(note: ScheduleEvent) {
  eventId.value = note.id
  eventResource.value = note.userId
  eventStart.value = note.startDate
  eventEnd.value = note.endDate === note.startDate ? '' : note.endDate
  eventNote.value = note.name
  eventError.value = ''
  eventConfirmDelete.value = false
  eventOpen.value = true
}

const eventValid = computed(() => !!eventResource.value && !!eventStart.value && !!eventNote.value.trim()
  && (!eventEnd.value || eventEnd.value >= eventStart.value))

async function saveEvent() {
  if (!eventValid.value || !eventResource.value || eventSaving.value) return
  const body = { userId: eventResource.value, name: eventNote.value.trim(), startDate: eventStart.value, endDate: eventEnd.value || null }
  eventSaving.value = true
  eventError.value = ''
  try {
    if (eventId.value) await schedulerService.updateEvent(eventId.value, body)
    else await schedulerService.createEvent(body)
    eventOpen.value = false
    await loadWeek(true)
  } catch (reason) {
    eventError.value = reason instanceof Error ? reason.message : 'Unable to save the note.'
  } finally {
    eventSaving.value = false
  }
}

async function deleteEvent() {
  if (!eventId.value || eventSaving.value) return
  eventSaving.value = true
  eventError.value = ''
  try {
    await schedulerService.deleteEvent(eventId.value)
    eventOpen.value = false
    await loadWeek(true)
  } catch (reason) {
    eventError.value = reason instanceof Error ? reason.message : 'Unable to delete the note.'
  } finally {
    eventConfirmDelete.value = false
    eventSaving.value = false
  }
}

/** After a send the emailed jobs are dispatched, so the grid is fetched again to show it. */
function onScheduleSent(result: DispatchResult) {
  if (!result.sent.length) return
  showNotice('success', `Schedule sent to ${result.sent.length} ${result.sent.length === 1 ? 'team member' : 'team members'}; ${result.dispatchedJobs} ${result.dispatchedJobs === 1 ? 'job' : 'jobs'} dispatched.`)
  void loadWeek(true)
}

function savePreferences() {
  writePreference('scheduler-show-sunday', String(!hideSunday.value))
  writePreference('scheduler-hide-saturday', String(hideSaturday.value))
  settingsOpen.value = false
}

async function loadUserTypes() {
  try {
    userTypes.value = (await schedulerService.userTypes()).map((type) => type.name).filter(Boolean)
    // remembered types that no longer exist are dropped
    const known = selectedUserTypes.value.filter((name) => userTypes.value.includes(name))
    if (known.length !== selectedUserTypes.value.length) selectedUserTypes.value = known
  } catch {
    // The filter has nothing to offer if the list can't be loaded.
    userTypes.value = []
  }
}

const REFRESH_INTERVAL_MS = 10_000
let refreshTimer: number | undefined

/** Skips a tick while the page is hidden or the user is mid-action, so nothing is overwritten. */
function autoRefresh() {
  if (document.hidden || loading.value || sendOpen.value || draggedJobId.value) return
  if (orderOpen.value || eventOpen.value || openUserId.value) return
  if (jobs.value.some((item) => item.saving)) return
  void loadWeek(true)
}

/** Closes the user panel and picks up anything changed there (name, roles, user types, removal). */
function closeUser() {
  openUserId.value = null
  void loadWeek(true)
  void loadUserTypes()
}

watch([weekStart, selectedUserTypes], () => loadWeek())
onMounted(() => {
  void loadUserTypes()
  void loadWeek()
  loadSession()
    .then((session) => { canViewUsers.value = session.roles.some((role) => role === RoleEnum.ADMIN || role === RoleEnum.SUPER_ADMIN) })
    .catch(() => {})
  refreshTimer = window.setInterval(autoRefresh, REFRESH_INTERVAL_MS)
})
onBeforeUnmount(() => window.clearInterval(refreshTimer))
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016] tall:flex tall:h-dvh tall:min-h-0 tall:flex-col" @dragover.prevent @drop.prevent="unscheduleDrop">
    <AppHeader />

    <main class="px-[clamp(1rem,3vw,2.5rem)] pt-7 pb-12 max-[600px]:px-[.65rem] max-[600px]:pt-4 max-[600px]:pb-8 tall:flex tall:min-h-0 tall:flex-1 tall:flex-col tall:pb-6 max-[600px]:tall:pb-3">
      <section class="mx-auto mb-[1.35rem] flex w-full max-w-[1800px] shrink-0 items-end justify-between gap-4 max-[600px]:hidden">
        <div>
          <p class="mb-[.35rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Resource planning</p>
          <div class="flex items-baseline gap-4 max-[600px]:flex-col max-[600px]:items-start max-[600px]:gap-[.35rem]"><h1 class="m-0 text-[2rem] leading-none tracking-[-.04em] text-[#172033] dark:text-[#c7d1e6] max-[600px]:text-[1.6rem]">{{ monthLabel }}</h1><span class="text-[.9rem] text-[#7a8498] dark:text-[#818b9e]">{{ weekRange }}</span></div>
        </div>
        <Tag v-if="!loading && !loadError" class="max-[600px]:hidden" :value="`${jobCount} ${jobCount === 1 ? 'job' : 'jobs'} this week`" severity="secondary" icon="pi pi-briefcase" />
      </section>

      <section class="mx-auto flex min-h-[58px] w-full max-w-[1800px] shrink-0 items-center justify-between gap-4 rounded-t-2xl border border-b-0 border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] px-[.7rem] py-[.55rem] max-[900px]:flex-col max-[900px]:items-stretch" aria-label="Schedule controls">
        <div class="flex items-center gap-1">
          <Button label="Today" severity="secondary" outlined @click="goToToday" />
          <Button icon="pi pi-chevron-left" severity="secondary" text rounded aria-label="Previous week" @click="shiftWeek(-1)" />
          <Button icon="pi pi-chevron-right" severity="secondary" text rounded aria-label="Next week" @click="shiftWeek(1)" />
          <span class="ml-1 text-[.9rem] font-semibold text-[#30394c] dark:text-[#b1bace] min-[601px]:hidden">{{ weekRange }}</span>
        </div>
        <div class="flex items-center gap-1 max-[900px]:flex-wrap max-[900px]:[&_.p-button:last-child]:flex-1">
          <MultiSelect v-model="selectedUserTypes" :options="userTypes" :max-selected-labels="1" selected-items-label="{0} types" placeholder="All types" :filter="userTypes.length > 8" show-clear class="w-48" aria-label="Filter by user type" />
          <Button icon="pi pi-cog" severity="secondary" text rounded aria-label="Preferences" @click="settingsOpen = true" />
          <Button icon="pi pi-plus" label="New work order" severity="secondary" outlined @click="newWorkOrder" />
          <Button icon="pi pi-file-edit" severity="secondary" text rounded aria-label="Add schedule note" @click="openEventDialog" />
          <Button icon="pi pi-inbox" severity="secondary" text rounded aria-label="Open unscheduled queue" :badge="unscheduledJobs.length ? String(unscheduledJobs.length) : undefined" @click="queueOpen = true" />
          <RouterLink :to="{ name: 'help', query: { guide: 'scheduler' } }"><Button icon="pi pi-question-circle" severity="secondary" text rounded aria-label="Scheduler help" title="Scheduler help" tabindex="-1" /></RouterLink>
          <Button icon="pi pi-send" label="Send schedule" @click="sendOpen = true" />
        </div>
      </section>

      <div v-if="notice" :class="['mx-auto w-full max-w-[1800px] shrink-0 border border-b-0 px-4 py-[.7rem] text-[.86rem] font-semibold', notice.severity === 'success' ? 'border-[#afe2d7] dark:border-[#1d5045] bg-[#e8faf5] dark:bg-[#0e201b] text-[#08745f] dark:text-[#88f7e1]' : 'border-[#f0c7c7] dark:border-[#501616] bg-[#fff7f7] dark:bg-[#1d0707] text-[#9c3f3f] dark:text-[#c26868]']" role="status"><i :class="['pi mr-[.4rem]', notice.severity === 'success' ? 'pi-check-circle' : 'pi-exclamation-circle']" />{{ notice.text }}<button v-if="notice.retimedJobId" type="button" class="ml-3 cursor-pointer border-0 bg-transparent p-0 font-[inherit] font-extrabold text-inherit underline" @click="changeTime(notice.retimedJobId)">Change</button></div>
      <Message v-if="loadError" severity="error" :closable="false" class="mx-auto w-full max-w-[1800px] shrink-0">{{ loadError }}</Message>

      <section class="relative mx-auto w-full max-w-[1800px] overflow-hidden rounded-b-2xl tall:flex tall:min-h-0 tall:flex-1 tall:flex-col border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.05)]">
        <div v-if="loading" class="absolute inset-0 z-10 grid place-items-center bg-white dark:bg-[#161b26]/70" role="status" aria-label="Loading schedule"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" /></div>
        <div v-if="!loading && !loadError && !visibleResources.length" class="px-6 py-16 text-center text-[#7f899b] dark:text-[#7d879a]"><i class="pi pi-users text-2xl" /><p class="mb-0">{{ selectedUserTypes.length ? 'No team members in the selected user types.' : 'No technicians to schedule.' }}</p></div>
        <div v-else class="overflow-x-auto tall:min-h-0 tall:flex-1 tall:overflow-y-auto">
          <div class="grid min-w-[calc(210px+var(--day-count)*180px)] [grid-template-columns:210px_repeat(var(--day-count),minmax(180px,1fr))] max-[600px]:min-w-[calc(160px+var(--day-count)*170px)] max-[600px]:[grid-template-columns:160px_repeat(var(--day-count),minmax(170px,1fr))]" :style="{ '--day-count': visibleDays.length }">
            <div class="sticky top-0 left-0 z-4 flex min-h-[68px] flex-col justify-center border-r border-b border-[#dfe4ec] dark:border-[#263040] bg-[#f8f9fc] dark:bg-[#0e1016] px-4"><span class="text-[.76rem] font-extrabold tracking-[.04em] text-[#414b60] dark:text-[#9fa9be] uppercase">Team member</span><small class="mt-[.22rem] text-[#9098a8] dark:text-[#6d778c]">{{ visibleResources.length }} resources</small></div>
            <div v-for="day in visibleDays" :key="`header-${day}`" class="sticky top-0 z-3 flex min-h-[68px] items-center justify-center gap-2 border-r border-b border-[#e5e8ef] dark:border-[#272e3f] bg-[#f8f9fc] dark:bg-[#0e1016] text-[#7c8598] dark:text-[#818a9c]">
              <span class="text-[.72rem] font-extrabold tracking-[.08em]">{{ dayName(day) }}</span><strong :class="['grid h-8 w-8 place-items-center text-[.95rem]', isToday(day) ? 'rounded-full bg-[#5d66da] dark:bg-[#3e4489] text-white' : 'text-[#30394c] dark:text-[#b1bace]']">{{ dateForDay(day).getDate() }}</strong>
            </div>

            <template v-for="resource in visibleResources" :key="resource.id">
              <component
                :is="canViewUsers ? 'button' : 'div'"
                v-bind="canViewUsers ? { type: 'button', title: `View ${resource.name}` } : {}"
                :class="['sticky left-0 z-2 flex min-h-28 items-start gap-[.7rem] border-0 border-r border-b border-solid border-[#dfe4ec] dark:border-[#263040] px-[.85rem] py-4 text-left font-[inherit]', resource.color ? '' : 'bg-[#fbfcfe] dark:bg-[#0b1018]', canViewUsers ? 'cursor-pointer hover:brightness-95' : '']"
                :style="resource.color ? { backgroundColor: resource.color } : undefined"
                @click="canViewUsers && (openUserId = resource.id)"
              >
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-[.6rem] bg-[#e9ebff] dark:bg-[#080a20] text-[.68rem] font-extrabold text-[#4e58c4] dark:text-[#878ed7]">{{ resource.name.split(' ').map((part) => part[0]).slice(0, 2).join('') }}</span>
                <div class="min-w-0"><strong class="block overflow-hidden text-[.84rem] text-ellipsis whitespace-nowrap text-[#2d374b] dark:text-[#b2bcd1]">{{ resource.name }}</strong><small class="mt-1 block text-[.7rem] text-[#8a93a5] dark:text-[#717c91]">{{ resource.roles.join(' · ') || 'Team member' }}</small></div>
              </component>
              <div v-for="day in visibleDays" :key="`${resource.id}-${day}`" :class="['min-h-28 border-r border-b border-[#e2e6ed] dark:border-[#27303f] p-[.38rem] transition-colors has-[.dragging]:bg-[#f0f2ff]', resource.color ? '' : isToday(day) ? 'bg-[#fafaff] dark:bg-[#07071d]' : 'bg-white dark:bg-[#161b26]']" :style="resource.color ? { backgroundColor: resource.color } : undefined" @dragover.prevent @drop.prevent.stop="dropJob(resource.id, day)">
                <button
                  v-for="note in eventsFor(resource.id, day)" :key="`note-${note.id}`" type="button"
                  class="mb-[.38rem] flex w-full items-start gap-[.4rem] rounded-[.65rem] border border-dashed border-[#c5cbe0] dark:border-[#242a42] bg-[#f7f8fd] dark:bg-[#0b0e18] px-[.55rem] py-[.45rem] text-left font-[inherit] text-[.72rem] font-semibold text-[#4a5470] dark:text-[#919bb6] hover:border-[#8f99d8] hover:bg-white"
                  :title="noteTitle(note)" @click="editEvent(note)"
                ><i class="pi pi-comment mt-[.12rem] text-[.7rem] text-[#7a84c8] dark:text-[#4653a9]" /><span class="min-w-0 break-words">{{ note.name }}</span></button>
                <button
                  v-for="item in jobsFor(resource.id, day)" :key="item.id"
                  :class="jobClasses(item)" :style="jobStyle(item)"
                  draggable="true" :title="cardTitle(item)" type="button"
                  @dragstart="startDrag(item, $event)" @dragend="draggedJobId = null" @click="openJob(item)"
                  @dragover.prevent @drop.prevent.stop="dropJob(resource.id, day, item.id)"
                >
                  <span class="block overflow-hidden text-[.74rem] font-extrabold text-ellipsis whitespace-nowrap">{{ item.property }}</span>
                  <span v-if="item.detail.trim()" class="mt-[.18rem] block overflow-hidden text-[.68rem] font-semibold text-ellipsis whitespace-nowrap">{{ item.detail }}</span>
                  <span v-if="item.dispatched" class="absolute top-[.25rem] right-[.3rem] flex h-[1.1rem] w-[1.1rem] items-center justify-center rounded-full bg-white dark:bg-[#161b26] text-red-500" role="img" aria-label="Dispatched"><i class="pi pi-send text-[.62rem]" /></span>
                  <i v-if="item.updatedByTech" class="pi pi-info-circle absolute right-[.3rem] bottom-[.25rem] rounded-full bg-white dark:bg-[#161b26] p-[.15rem] text-[.68rem] text-[#335cff] dark:text-[#8099ff]" aria-label="Updated by technician" />
                </button>
              </div>
            </template>
          </div>
        </div>
      </section>
    </main>

    <Drawer :visible="openUserId !== null" header="Team member" position="right" class="!w-[min(980px,100vw)] [&_.p-drawer-content]:bg-[#f5f7fb] [&_.p-drawer-content]:!pt-5" @update:visible="closeUser">
      <UserDetail v-if="openUserId" :key="openUserId" :user-id="openUserId" @removed="closeUser" @back="closeUser" />
    </Drawer>

    <Drawer v-model:visible="queueOpen" header="Unscheduled jobs" position="right" :modal="false">
      <p class="mt-0 mb-4 leading-6 text-[#778195] dark:text-[#858ea0]">New jobs waiting for a date or a team member. Drag one onto a team member’s day.</p>
      <div v-if="unscheduledJobs.length" class="grid gap-[.65rem]">
        <article v-for="item in unscheduledJobs" :key="item.id" class="grid cursor-grab gap-[.2rem] rounded-xl border border-[#dfe4ed] dark:border-[#252f41] p-[.85rem]" :class="item.alert ? '!border-2' : ''" :style="jobStyle(item)" draggable="true" @dragstart="startDrag(item, $event)" @dragend="draggedJobId = null" @click="openJob(item)">
          <span class="text-[.72rem] font-extrabold uppercase">{{ item.property }}</span><strong class="text-[.88rem]">{{ item.detail }}</strong><small>{{ item.status }}</small>
        </article>
      </div>
      <div v-else class="grid justify-items-center px-4 py-12 text-[#7f899b] dark:text-[#7d879a] [&_i]:text-[1.8rem] [&_i]:text-[#18a286]"><i class="pi pi-check-circle" /><p>No unscheduled jobs.</p></div>
    </Drawer>

    <Dialog :visible="timeJobId !== null" modal header="Scheduled time" :style="{ width: '18rem' }" @update:visible="timeJobId = null">
      <form class="grid gap-4" @submit.prevent="saveTime">
        <InputText v-model="timeValue" type="time" required autofocus aria-label="Scheduled time" />
        <div class="flex justify-end gap-2"><Button type="button" label="Cancel" severity="secondary" text @click="timeJobId = null" /><Button type="submit" label="Save" /></div>
      </form>
    </Dialog>

    <Dialog v-model:visible="settingsOpen" modal header="Scheduler preferences" :style="{ width: '28rem' }">
      <div class="flex items-center justify-between gap-8 border-b border-[#edf0f5] dark:border-[#242f42] py-4 [&_strong]:block [&_small]:mt-1 [&_small]:block [&_small]:text-[#7d8799]"><div><strong>Hide Sunday</strong><small>Start the visible week on Monday.</small></div><ToggleSwitch v-model="hideSunday" /></div>
      <div class="flex items-center justify-between gap-8 border-b border-[#edf0f5] dark:border-[#242f42] py-4 [&_strong]:block [&_small]:mt-1 [&_small]:block [&_small]:text-[#7d8799]"><div><strong>Hide Saturday</strong><small>Show weekdays only.</small></div><ToggleSwitch v-model="hideSaturday" /></div>
      <template #footer><Button label="Cancel" severity="secondary" text @click="settingsOpen = false" /><Button label="Save preferences" @click="savePreferences" /></template>
    </Dialog>

    <Dialog v-model:visible="eventOpen" modal :header="eventId ? 'Edit schedule note' : 'Add schedule note'" :style="{ width: '32rem' }">
      <div class="grid gap-4 [&_label]:grid [&_label]:gap-[.45rem] [&_label]:text-[.8rem] [&_label]:font-bold [&_label]:text-[#3c465a] [&_.p-inputtext]:w-full [&_.p-select]:w-full [&_.p-textarea]:w-full">
        <label>Team member<Select v-model="eventResource" :options="visibleResources" option-label="name" option-value="id" filter /></label>
        <div class="grid grid-cols-2 gap-4 max-[520px]:grid-cols-1">
          <label>From<InputText v-model="eventStart" type="date" /></label>
          <label>Through <span class="font-normal text-[#858e9f] dark:text-[#788295]">(optional, last day)</span><InputText v-model="eventEnd" type="date" :min="eventStart" /></label>
        </div>
        <label>Note<Textarea v-model="eventNote" rows="3" maxlength="128" placeholder="Vacation, training, no more work…" /></label>
        <Message v-if="eventError" severity="error" :closable="false">{{ eventError }}</Message>
        <p v-if="eventConfirmDelete" class="m-0 leading-6 text-[#667085] dark:text-[#7f889d]">Delete this note? It disappears from every day it covers. This can’t be undone.</p>
      </div>
      <template #footer>
        <template v-if="eventConfirmDelete"><Button label="Keep note" severity="secondary" text :disabled="eventSaving" @click="eventConfirmDelete = false" /><Button label="Delete note" severity="danger" :loading="eventSaving" @click="deleteEvent" /></template>
        <template v-else><Button v-if="eventId" label="Delete" icon="pi pi-trash" severity="danger" text class="mr-auto" :disabled="eventSaving" @click="eventConfirmDelete = true" /><Button label="Cancel" severity="secondary" text :disabled="eventSaving" @click="eventOpen = false" /><Button :label="eventId ? 'Save note' : 'Add note'" :loading="eventSaving" :disabled="!eventValid" @click="saveEvent" /></template>
      </template>
    </Dialog>

    <Dialog v-model:visible="jobOpen" modal header="Schedule item" :style="{ width: '32rem' }">
      <dl v-if="selectedJob?.source" class="m-0 grid grid-cols-2 gap-x-6 gap-y-4 text-sm max-[520px]:grid-cols-1 [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:font-bold [&_dt]:tracking-[.06em] [&_dt]:text-[#8a93a5] [&_dt]:uppercase [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:text-[#2d374b]">
        <div class="col-span-2 max-[520px]:col-span-1"><dt>Property</dt><dd>{{ selectedJob.property }}</dd></div>
        <div><dt>Unit</dt><dd>{{ selectedJob.source.workOrder?.unit || '—' }}</dd></div>
        <div><dt>Service</dt><dd>{{ selectedJob.source.serviceItem?.name || '—' }}</dd></div>
        <div><dt>Status</dt><dd :style="jobStatusTextStyle(selectedJob.status)">{{ selectedJob.status }}</dd></div>
        <div><dt>Scheduled</dt><dd>{{ formatDateTime(selectedJob.source.scheduled) }}</dd></div>
        <div><dt>Work order</dt><dd>{{ selectedJob.source.workOrder?.num ? `#${selectedJob.source.workOrder.num}` : '—' }}</dd></div>
        <div><dt>Job</dt><dd>{{ selectedJob.source.num ? `#${selectedJob.source.num}` : '—' }}</dd></div>
        <div><dt>Purchase order</dt><dd>{{ selectedJob.source.purchaseOrder || '—' }}</dd></div>
        <div><dt>Flags</dt><dd class="flex flex-wrap gap-1.5"><Tag v-if="selectedJob.dispatched" value="Dispatched" severity="info" icon="pi pi-send" /><Tag v-if="selectedJob.alert" value="Alert" severity="danger" /><Tag v-if="selectedJob.updatedByTech" value="Updated by tech" severity="secondary" /><span v-if="!selectedJob.dispatched && !selectedJob.alert && !selectedJob.updatedByTech">—</span></dd></div>
      </dl>
      <template #footer><Button v-if="selectedJob?.source?.workOrder" label="Open work order" icon="pi pi-external-link" severity="secondary" text @click="editWorkOrder" /><Button label="Done" @click="jobOpen = false" /></template>
    </Dialog>

    <SendScheduleDialog v-model:visible="sendOpen" @sent="onScheduleSent" />
    <WorkOrderDrawer v-model:visible="orderOpen" :order-id="orderId" :focus="focus" @saved="onOrderSaved" @deleted="onOrderSaved" />
  </div>
</template>
