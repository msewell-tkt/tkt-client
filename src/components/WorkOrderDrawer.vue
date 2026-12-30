<script setup lang="ts">
import { loadSession } from '../session'
import { hasDispatcherRole, seesCosts } from '../constants/roles'
import { itemNameService } from '../services/ItemNameService'
import { useBilingual } from '../utils/bilingual'
import AutoTranslationToggle from './AutoTranslationToggle.vue'
import PhotoImage from './PhotoImage.vue'
import { fitPhoto } from '../utils/fitPhoto'
import { tenantSettingsService } from '../services/TenantSettingsService'
import { computed, nextTick, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import { messageService } from '../services/MessageService'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { JOB_STATUSES, StatusEnum, jobStatusTextStyle } from '../constants/jobStatus'
import JobStatusSelect from './JobStatusSelect.vue'
import { DuplicateServiceItemError, propertyService, type Property, type ServiceItem } from '../services/PropertyService'
import { schedulerService } from '../services/SchedulerService'
import { userService } from '../services/UserService'
import { userName, type User } from '../services/User'
import { workOrderService, type JobAttachment, type JobExtra, type JobNote, type JobStatusEntry, type NewJob, type WorkOrder, type WorkOrderJob, type WorkOrderProperty } from '../services/WorkOrderService'
import { formatDate, formatTimestamp, money } from '../utils/workOrderFormat'
import { fromWallDate, toWallDate } from '../utils/timeZone'

/**
 * Slide-out editor for a work order and its jobs. With no `orderId` it creates a new work order
 * (new jobs land in the scheduler's unscheduled queue); with one it loads, edits and adds jobs to it.
 */
/** `focus` takes the drawer to a job's notes and highlights a note (the inbox does this for a message copied from a note). */
const props = defineProps<{ orderId?: string | null; focus?: { jobId?: string | null; noteId?: string | null } | null }>()
const visible = defineModel<boolean>('visible', { default: false })
const emit = defineEmits<{ saved: [order: WorkOrder]; deleted: [id: string] }>()

type WorkOrderStatus = string
type JobSection = 'details' | 'notes' | 'items' | 'attachments' | 'history'

/** A job as edited in the drawer: the API's job with empty strings for blanks. */
interface JobDraft {
  /** The job as the API last returned it; null until saved. Updates send it back with the edits applied. */
  source: WorkOrderJob | null
  /** The API id once saved, else a local `new-…` id. */
  id: string
  /** False for a job added in the drawer that hasn't been saved yet. */
  saved: boolean
  serviceItem: WorkOrderJob['serviceItem']
  num: string
  status: WorkOrderStatus
  /** Null while unscheduled. */
  scheduled: Date | null
  assignedTo: User | null
  purchaseOrder: string
  cost: number
  list: number
  dispatched: boolean
  alert: boolean
  techUpdated: boolean
  description: string
  extras: JobExtra[]
  notes: JobNote[]
  attachments: JobAttachment[]
  statuses: JobStatusEntry[]
}

/** A work order as edited in the drawer. */
interface OrderDraft {
  /** The work order as the API last returned it; null until saved. Updates send it back with the edits applied. */
  source: WorkOrder | null
  id: string
  /** Display number (`WO #`); empty for an order not yet saved. */
  num: string
  property: WorkOrderProperty | null
  unit: string
  occupied: boolean
  /** `YYYY-MM-DD`, or empty. */
  moveIn: string
  moveOut: string
  /** Work order status from the API (Open, Complete, Canceled, Archived), or a job status for a local draft. */
  status: string
  reportedBy: User | null
  /** ISO instant. */
  created: string
  jobs: JobDraft[]
}

const properties = ref<Property[]>([])
const orderStatusOptions = ref<string[]>([])
const assignees = ref<User[]>([])
const editing = ref<OrderDraft | null>(null)
const activeJobId = ref<string | 'overview'>('overview')
const activeJobSection = ref<JobSection>('details')
const saved = ref(false)
const saving = ref(false)
const deleting = ref(false)
const deleteOpen = ref(false)
const deleteJobOpen = ref(false)
const cancelJobOpen = ref(false)
const canceling = ref(false)
const detailLoading = ref(false)
const saveError = ref('')
const serviceItemsByProperty = ref<Record<string, ServiceItem[]>>({})
const noteText = ref('')
/** The workspace has another language, so the "Auto translation" toggles show. */
const translating = ref(false)
tenantSettingsService.load().then((settings) => { translating.value = settings.languages.length > 0 }).catch(() => undefined)
const noteAuto = ref(true)
const noteDraftAuto = ref(true)
const extraDraftAuto = ref(true)
const newItemAuto = ref(true)
/** What to send for a toggle: nothing when the workspace has no other language. */
const autoChoice = (on: boolean) => (translating.value ? on : undefined)
/** "Copy to Messages": also send the new note to a Technician, QA or Property Manager. */
const copyToMessages = ref(false)
const messageUserId = ref<string | null>(null)
/** Empty for someone who may not send messages, which hides the checkbox. */
const messageUsers = ref<User[]>([])
const MESSAGE_ROLES = ['Technician', 'QA', 'Property Manager']
const entryBusy = ref(false)
const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
const editingNoteId = ref<string | null>(null)
const noteDraft = ref('')
const editingExtraId = ref<string | null>(null)
const extraDraft = ref({ name: '', list: 0, cost: 0 })
const selectedServiceItem = ref('')
const newItemOpen = ref(false)
const newItem = ref({ name: '', list: 0, cost: 0 })
const newItemError = ref('')
const noteBoth = useBilingual(noteText, noteAuto, true)
const editBoth = useBilingual(noteDraft, noteDraftAuto, true)
const newItemName = computed({ get: () => newItem.value.name, set: (name: string) => { newItem.value.name = name } })
const newItemBoth = useBilingual(newItemName, newItemAuto)
const extraName = computed({ get: () => extraDraft.value.name, set: (name: string) => { extraDraft.value.name = name } })
const extraBoth = useBilingual(extraName, extraDraftAuto)
/** Names are shared by every property, so only dispatchers and admins type their Spanish. */
const namer = ref(false)
const showCosts = ref(false)
loadSession().then((session) => { namer.value = hasDispatcherRole(session.roles); showCosts.value = seesCosts(session.roles) }).catch(() => undefined)

/** The note to send: the English is the note and the Spanish its translation; either alone is the note. */
function bilingualNote(english: string, spanish: string) {
  const first = english.trim()
  const second = translating.value ? spanish.trim() : ''
  return { data: first || second, translations: first && second ? { es: second } : undefined }
}

async function saveSpanishName(name: string, spanish: string) {
  if (translating.value && namer.value && spanish.trim()) await itemNameService.save(name, 'es', spanish.trim())
}
/** Set to warn that the property already has the item; says which. */
const duplicateWarning = ref('')
/** The user chosen while editing a note, additional item or attachment. */
const entryUserId = ref<string | null>(null)
const editingAttachmentId = ref<string | null>(null)

let lookupsLoaded = false
let savedTimer: number | undefined

const jobStatuses: WorkOrderStatus[] = JOB_STATUSES
const jobSections: Array<{ value: JobSection; label: string; icon: string }> = [
  { value: 'details', label: 'Details', icon: 'pi-sliders-h' },
  { value: 'notes', label: 'Notes', icon: 'pi-comment' },
  { value: 'items', label: 'Additional items', icon: 'pi-shopping-cart' },
  { value: 'attachments', label: 'Attachments', icon: 'pi-images' },
  { value: 'history', label: 'Status history', icon: 'pi-history' },
]

const isNew = (id: string) => id.startsWith('new-')

const assignee = (job: JobDraft) => userName(job.assignedTo) || 'Unassigned'
/** The user's name, or System when there is no user (such as the nightly archiving); history rows, notes and items come back with just the user's id, so fall back to the users list. */
const authorName = (user: User | null) => userName(user) || userName(assignees.value.find((item) => item.id === user?.id)) || (user ? 'Unknown user' : 'System')
const jobName = (job: JobDraft) => job.serviceItem?.name ?? (job.saved ? 'Job' : 'New job')

/** The status's label, whether the API sent the enum's name (`GO_BACK`) or its label (`Go Back`). */
function statusLabel(status: string | null) {
  return Object.values(StatusEnum).find((label) => label === status) ?? StatusEnum[status as keyof typeof StatusEnum] ?? status ?? ''
}

/** Each status entry with the status before it, newest first. */
function statusChanges(job: JobDraft) {
  const entries = [...job.statuses].sort((a, b) => (a.created ?? '').localeCompare(b.created ?? ''))
  return entries.map((entry, index) => ({
    id: entry.id,
    from: index > 0 ? statusLabel(entries[index - 1].status) : null,
    to: statusLabel(entry.status),
    user: entry.user,
    created: entry.created,
  })).reverse()
}

/** The attachment's image source: its data when that is a URL, else the data as base64 of its type. */
function attachmentSrc(attachment: JobAttachment) {
  if (/^(https?:|data:|blob:)/.test(attachment.data)) return attachment.data
  // A bare `image` is not a MIME type; the browser reads the actual format from the bytes.
  const mime = attachment.type === 'image' ? 'image/jpeg' : attachment.type
  return `data:${mime};base64,${attachment.data}`
}

/** Uploads from the mobile app are typed `image`; files added here carry a MIME type such as `image/png`. */
const isImage = (attachment: JobAttachment) => /^image(\/|$)/i.test(attachment.type)

function blankJob(): JobDraft {
  return { source: null, id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, saved: false, serviceItem: null, num: '', status: 'New', scheduled: null, assignedTo: null, purchaseOrder: '', cost: 0, list: 0, dispatched: false, alert: false, techUpdated: false, description: '', extras: [], notes: [], attachments: [], statuses: [] }
}

function fromJob(job: WorkOrderJob): JobDraft {
  return {
    ...blankJob(),
    source: job,
    id: job.id,
    saved: true,
    serviceItem: job.serviceItem,
    num: job.num ?? '',
    status: job.status ?? 'New',
    scheduled: job.scheduled,
    assignedTo: job.assignedTo,
    purchaseOrder: job.purchaseOrder ?? '',
    cost: job.cost ?? 0,
    list: job.list ?? 0,
    dispatched: job.dispatched,
    alert: job.alert,
    techUpdated: job.techUpdated,
    extras: job.extras,
    notes: job.notes,
    attachments: job.attachments,
    statuses: job.statuses,
  }
}

function makeOrder(id: string, jobs: JobDraft[]): OrderDraft {
  return { source: null, id, num: '', property: null, unit: '', occupied: false, moveIn: '', moveOut: '', status: 'Open', reportedBy: null, created: '', jobs }
}

function fromOrder(order: WorkOrder): OrderDraft {
  return {
    ...makeOrder(order.id, order.jobs.map(fromJob)),
    source: order,
    num: order.num ?? '',
    property: order.property,
    unit: order.unit ?? '',
    occupied: order.occupied ?? false,
    moveIn: order.moveIn ?? '',
    moveOut: order.moveOut ?? '',
    status: order.status ?? '',
    reportedBy: order.reportedBy,
    created: order.created ?? '',
  }
}

const activeJob = computed(() => editing.value?.jobs.find((job) => job.id === activeJobId.value) ?? null)
/** The chosen property's notes, shown with the order. */
const propertyNotes = computed(() => properties.value.find((item) => item.id === editing.value?.property?.id))
const extraOptions = computed(() => (serviceItemsByProperty.value[editing.value?.property?.id ?? ''] ?? []).filter((item) => item.extra))
/** The tenant's users, plus the job's current assignee when the list doesn't include them. */
const assigneeOptions = computed(() => {
  const current = activeJob.value?.assignedTo
  return current && !assignees.value.some((user) => user.id === current.id) ? [current, ...assignees.value] : assignees.value
})
/** The users an entry can be credited to, plus its current user when the list doesn't include them. */
const entryUserOptions = (current: User | null) => (current && !assignees.value.some((user) => user.id === current.id) ? [current, ...assignees.value] : assignees.value)
const jobTypeOptions = computed(() => (serviceItemsByProperty.value[editing.value?.property?.id ?? ''] ?? []).filter((item) => !item.extra))
const jobTypePlaceholder = computed(() => {
  const propertyId = editing.value?.property?.id
  if (!propertyId) return 'Choose a property first'
  if (!serviceItemsByProperty.value[propertyId]) return 'Loading job types…'
  return jobTypeOptions.value.length ? 'Choose a job type' : 'No job types for this property'
})
const selectableProperties = computed(() => properties.value.filter((item) => !item.archived))

function loadLookups() {
  if (lookupsLoaded) return
  lookupsLoaded = true
  propertyService.list().then((view) => { properties.value = view.properties }).catch(() => { lookupsLoaded = false })
  workOrderService.statuses().then((values) => { orderStatusOptions.value = values }).catch(() => { lookupsLoaded = false })
  userService.list().then((users) => { assignees.value = users.filter((user) => !user.archived) }).catch(() => { lookupsLoaded = false })
}

function loadServiceItems(propertyId: string) {
  // always refetch: the drawer stays mounted, so a cached list would miss items added since it was first opened
  if (!propertyId) return
  propertyService.serviceItems(propertyId)
    .then((items) => { serviceItemsByProperty.value[propertyId] = items })
    .catch((reason) => { saveError.value = reason instanceof Error ? reason.message : 'Couldn’t load service items.' })
}

/** The note the inbox pointed at, shown with a ring until the drawer is next opened. */
const focusedNoteId = ref<string | null>(null)

/** Opens the focused job's notes and brings the focused note into view, when the order has it. */
async function showFocusedNote() {
  const noteId = props.focus?.noteId
  if (!noteId) return
  if (!activeJob.value?.notes.some((note) => note.id === noteId)) return
  activeJobSection.value = 'notes'
  focusedNoteId.value = noteId
  await nextTick()
  document.getElementById(`note-${noteId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function showOrder(order: OrderDraft, jobId?: string) {
  editing.value = order
  activeJobId.value = jobId && order.jobs.some((job) => job.id === jobId) ? jobId : order.jobs[0]?.id ?? 'overview'
  activeJobSection.value = 'details'
  loadServiceItems(order.property?.id ?? '')
}

/** Starts a blank draft, or loads `orderId` from the API. */
async function begin() {
  loadLookups()
  saved.value = false
  saveError.value = ''
  noteText.value = ''
  focusedNoteId.value = null
  copyToMessages.value = false
  void loadMessageUsers()
  selectedServiceItem.value = ''
  const id = props.orderId
  if (!id) {
    detailLoading.value = false
    showOrder(makeOrder(`new-${Date.now()}`, [blankJob()]))
    activeJobId.value = 'overview'
    return
  }
  editing.value = null
  detailLoading.value = true
  try {
    const detail = await workOrderService.detail(id)
    if (visible.value && props.orderId === id) {
      showOrder(fromOrder(detail), props.focus?.jobId ?? undefined)
      void showFocusedNote()
    }
  } catch (reason) {
    if (props.orderId === id) saveError.value = reason instanceof Error ? reason.message : 'Couldn’t load the work order.'
  } finally {
    if (props.orderId === id) detailLoading.value = false
  }
}

watch(() => visible.value, (open) => { if (open) void begin() }, { immediate: true })

function addJob() {
  if (!editing.value) return
  const job = blankJob()
  editing.value.jobs.push(job)
  activeJobId.value = job.id
  activeJobSection.value = 'details'
}

function pickProperty(propertyId: string) {
  if (!editing.value) return

  const property = properties.value.find((item) => item.id === propertyId)
  editing.value.property = { id: propertyId, name: property?.name ?? null, address1: property?.address1, city: property?.city, state: property?.state, requiresApproval: property?.requiresApproval }
  editing.value.jobs.forEach((job) => { job.serviceItem = null })
  loadServiceItems(propertyId)
}

function pickServiceItem(job: JobDraft, serviceItemId: string) {
  const item = jobTypeOptions.value.find((option) => option.id === serviceItemId)
  if (!item) return
  job.serviceItem = { id: serviceItemId, name: item.name }
  job.cost = item.cost ?? 0
  job.list = item.list ?? 0
}

function pickAssignee(job: JobDraft, userId: string | null) {
  job.assignedTo = userId ? assigneeOptions.value.find((user) => user.id === userId) ?? null : null
}

function selectJob(id: string | 'overview') {
  activeJobId.value = id
  activeJobSection.value = 'details'
  noteText.value = ''
  selectedServiceItem.value = ''
}

function dropJob(jobId: string) {
  if (!editing.value) return
  const index = editing.value.jobs.findIndex((job) => job.id === jobId)
  if (index < 0) return
  editing.value.jobs.splice(index, 1)
  activeJobId.value = editing.value.jobs[Math.max(0, index - 1)]?.id ?? 'overview'
}

/** An unsaved job is just dropped; a saved one is deleted through the API once confirmed. */
function removeJob() {
  if (!editing.value || !activeJob.value || editing.value.jobs.length === 1) return
  if (activeJob.value.saved) deleteJobOpen.value = true
  else dropJob(activeJob.value.id)
}

async function deleteJob() {
  const order = editing.value
  const job = activeJob.value
  if (!order || !job || !job.saved || deleting.value) return
  deleting.value = true
  saveError.value = ''
  try {
    await workOrderService.removeJob(order.id, job.id)
    dropJob(job.id)
    // let the list or scheduler behind the drawer pick up the change; the job is already gone either way
    workOrderService.detail(order.id).then((detail) => emit('saved', detail)).catch(() => {})
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : 'Unable to delete the job.'
  } finally {
    deleteJobOpen.value = false
    deleting.value = false
  }
}

/** A saved job that has not already been canceled can be canceled; it stays on the order, marked Canceled, and drops out of the open queues. */
const canCancelJob = computed(() => !!activeJob.value?.saved && !!activeJob.value.source && activeJob.value.status !== StatusEnum.CANCELED)

async function cancelJob() {
  const order = editing.value
  const job = activeJob.value
  if (!order || !job || !job.source || !job.saved || canceling.value) return
  canceling.value = true
  saveError.value = ''
  try {
    // only the status changes; edits to other fields on the draft are saved with the work order, not here
    await workOrderService.updateJob(order.id, { ...job.source, status: StatusEnum.CANCELED })
    const detail = await workOrderService.detail(order.id)
    showOrder(fromOrder(detail), job.id)
    emit('saved', detail)
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : 'Unable to cancel the job.'
  } finally {
    cancelJobOpen.value = false
    canceling.value = false
  }
}

function newJobBody(job: JobDraft): NewJob {
  return { serviceItem: job.serviceItem, assignedTo: job.assignedTo, scheduled: job.scheduled, purchaseOrder: job.purchaseOrder.trim() || null, cost: job.cost ?? 0, list: job.list ?? 0 }
}

/** Whether the drawer edited any of the fields the job save takes. Notes, items and attachments save on their own. */
function jobChanged(job: JobDraft, source: WorkOrderJob) {
  return job.status !== (source.status ?? 'New')
    || (job.purchaseOrder.trim() || null) !== (source.purchaseOrder ?? null)
    || (job.cost ?? 0) !== (source.cost ?? 0)
    || (job.list ?? 0) !== (source.list ?? 0)
    || job.dispatched !== source.dispatched
    || job.alert !== source.alert
}

/** Whether a saved job's assignee or scheduled time was edited; those save through the scheduler, not the job. */
function scheduleChanged(job: JobDraft, source: WorkOrderJob) {
  return (job.assignedTo?.id ?? null) !== (source.assignedTo?.id ?? null) || (job.scheduled?.getTime() ?? null) !== (source.scheduled?.getTime() ?? null)
}

/** Whether the drawer edited any of the fields the work order save takes. */
function orderChanged(order: OrderDraft, source: WorkOrder) {
  return (order.unit.trim() || null) !== (source.unit ?? null)
    || order.occupied !== (source.occupied ?? false)
    || (order.moveIn || null) !== (source.moveIn ?? null)
    || (order.moveOut || null) !== (source.moveOut ?? null)
    || (order.reportedBy?.id ?? null) !== (source.reportedBy?.id ?? null)
    || (order.status || source.status) !== source.status
}

/** The whole work order with the drawer's edits applied. */
function orderBody(order: OrderDraft, source: WorkOrder): WorkOrder {
  return {
    ...source,
    unit: order.unit.trim() || null,
    occupied: order.occupied,
    moveIn: order.moveIn || null,
    moveOut: order.moveOut || null,
    reportedBy: order.reportedBy,
    status: order.status || source.status,
  }
}

/** The whole job with the drawer's edits applied. */
function jobBody(job: JobDraft, source: WorkOrderJob): WorkOrderJob {
  return {
    ...source,
    status: job.status,
    purchaseOrder: job.purchaseOrder.trim() || null,
    cost: job.cost ?? 0,
    list: job.list ?? 0,
    dispatched: job.dispatched,
    alert: job.alert,
    extras: job.extras,
    notes: job.notes,
    attachments: job.attachments,
    statuses: job.statuses,
  }
}

async function saveOrder() {
  const order = editing.value
  if (!order || saving.value || detailLoading.value) return
  saveError.value = ''
  const property = order.property
  if (!property?.id) {
    activeJobId.value = 'overview'
    saveError.value = 'Choose a property.'
    return
  }
  const incomplete = order.jobs.find((job) => !job.serviceItem)
  if (incomplete) {
    activeJobId.value = incomplete.id
    activeJobSection.value = 'details'
    saveError.value = 'Choose a job type for every job.'
    return
  }
  const unscheduled = order.jobs.find((job) => job.source && scheduleChanged(job, job.source) && !job.scheduled && job.assignedTo && !job.source.scheduled)
  if (unscheduled) {
    activeJobId.value = unscheduled.id
    activeJobSection.value = 'details'
    saveError.value = 'Choose a date and time to assign the job.'
    return
  }
  saving.value = true
  try {
    let id = order.id
    if (isNew(id)) {
      const created = await workOrderService.create({
        property: { id: property.id, name: property.name },
        unit: order.unit.trim() || null,
        occupied: order.occupied,
        moveIn: order.moveIn || null,
        moveOut: order.moveOut || null,
        jobs: order.jobs.map(newJobBody),
      })
      id = created.id
    } else {
      if (!order.source) throw new Error('Reload the work order and try again.')
      // only Admins may save the order itself, so leave it alone when only its jobs were edited
      if (orderChanged(order, order.source)) await workOrderService.update(orderBody(order, order.source))
      for (const job of order.jobs) {
        if (job.source) {
          // the API logs a status history entry on every job save, so leave unedited jobs alone
          if (jobChanged(job, job.source)) await workOrderService.updateJob(id, jobBody(job, job.source))
          if (scheduleChanged(job, job.source)) {
            // clearing the date sends the job back to the unscheduled queue, which also clears its assignee
            if (job.scheduled) await schedulerService.moveJob(job.id, { assignedTo: job.assignedTo?.id ?? null, scheduled: job.scheduled })
            else await schedulerService.unscheduleJob(job.id)
          }
        } else {
          // mark it saved straight away so a retry after a later failure doesn't add it twice
          const added = await workOrderService.addJob(id, newJobBody(job))
          if (activeJobId.value === job.id) activeJobId.value = added.id
          job.id = added.id
          job.source = added
          job.saved = true
        }
      }
    }
    const detail = await workOrderService.detail(id)
    const keepJob = activeJobId.value
    showOrder(fromOrder(detail), keepJob)
    emit('saved', detail)
    saved.value = true
    window.clearTimeout(savedTimer)
    savedTimer = window.setTimeout(() => { saved.value = false }, 2200)
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : 'Unable to save the work order.'
  } finally {
    saving.value = false
  }
}

async function deleteOrder() {
  const order = editing.value
  if (!order || deleting.value || isNew(order.id)) return
  deleting.value = true
  saveError.value = ''
  try {
    await workOrderService.remove(order.id)
    deleteOpen.value = false
    visible.value = false
    emit('deleted', order.id)
  } catch (reason) {
    deleteOpen.value = false
    saveError.value = reason instanceof Error ? reason.message : 'Unable to delete the work order.'
  } finally {
    deleting.value = false
  }
}

/** Runs a change to the active saved job's notes, additional items or attachments, reporting any error. */
async function changeEntries(change: (orderId: string, job: JobDraft) => Promise<void>, fallback: string) {
  const order = editing.value
  const job = activeJob.value
  if (!order || !job?.saved || entryBusy.value) return
  entryBusy.value = true
  saveError.value = ''
  try {
    await change(order.id, job)
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : fallback
  } finally {
    entryBusy.value = false
  }
}

async function loadMessageUsers() {
  try {
    messageUsers.value = (await messageService.recipients()).filter((user) => user.roles?.some((role) => MESSAGE_ROLES.includes(role)))
  } catch {
    messageUsers.value = []
  }
}

/** Starts on the job's assigned technician, when they are one of the choices. */
function selectAssignee() {
  const assigned = activeJob.value?.assignedTo?.id
  messageUserId.value = messageUsers.value.some((user) => user.id === assigned) ? assigned! : null
}

watch([activeJobId, () => activeJob.value?.assignedTo?.id, messageUsers], () => {
  copyToMessages.value = false
  selectAssignee()
})

async function addNote() {
  await noteBoth.settled()
  const { data: text, translations } = bilingualNote(noteText.value, noteBoth.spanish)
  if (!text) return
  const recipient = copyToMessages.value ? messageUserId.value : null
  if (copyToMessages.value && !recipient) return
  await changeEntries(async (orderId, job) => {
    job.notes.unshift(await workOrderService.saveNote(orderId, job.id, { data: text, translations, type: 'Office', messageUserId: recipient ?? undefined, autoTranslate: autoChoice(noteAuto.value) }))
    noteText.value = ''
    noteBoth.reset()
    noteAuto.value = true
    copyToMessages.value = false
    selectAssignee()
  }, 'Unable to save the note.')
}

/** The user picked for an entry, or its current user when none was picked. */
const pickedUser = (current: User | null) => entryUserOptions(current).find((user) => user.id === entryUserId.value) ?? current

function startNoteEdit(note: JobNote) {
  editingNoteId.value = note.id
  entryUserId.value = note.user?.id ?? null
  // a note written in Spanish has its English beside it: show each in its own box
  noteDraft.value = note.translations?.en ?? note.data ?? ''
  noteDraftAuto.value = note.autoTranslate !== false
  editBoth.reset(note.translations?.en ? note.data ?? '' : note.translations?.es ?? '')
  if (translating.value) editBoth.translate()
}

/** Saves the edited text; the whole note goes back so the update keeps its other fields. */
async function saveNoteEdit(note: JobNote) {
  await editBoth.settled()
  const { data: text, translations } = bilingualNote(noteDraft.value, editBoth.spanish)
  if (!text) return
  await changeEntries(async (orderId, job) => {
    const updated = await workOrderService.saveNote(orderId, job.id, { ...note, data: text, translations, user: pickedUser(note.user), autoTranslate: autoChoice(noteDraftAuto.value) })
    job.notes = job.notes.map((item) => (item.id === updated.id ? updated : item))
    editingNoteId.value = null
  }, 'Unable to save the note.')
}

async function removeNote(id: string) {
  await changeEntries(async (orderId, job) => {
    await workOrderService.removeNote(orderId, job.id, id)
    job.notes = job.notes.filter((note) => note.id !== id)
  }, 'Unable to delete the note.')
}

async function addServiceItem() {
  const item = extraOptions.value.find((option) => option.id === selectedServiceItem.value)
  if (!item) return
  await changeEntries(async (orderId, job) => {
    job.extras.unshift(await workOrderService.saveExtra(orderId, job.id, { name: item.name, list: item.list, cost: item.cost }))
    selectedServiceItem.value = ''
  }, 'Unable to save the item.')
}

function openNewItem() {
  newItem.value = { name: '', list: 0, cost: 0 }
  newItemAuto.value = true
  newItemBoth.reset()
  newItemError.value = ''
  duplicateWarning.value = ''
  newItemOpen.value = true
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function duplicateMessage(existing: ServiceItem) {
  return existing.extra
    ? `“${existing.name}” already exists for this property. Choose it from the list to add it to the job.`
    : `“${existing.name}” already exists for this property as a job type, so it isn’t offered as an additional item.`
}

/** Adds a service item to the property, unless it already has one by that name, and puts it on the job. */
async function createServiceItem() {
  await newItemBoth.settled()
  const spanish = newItemBoth.spanish
  const order = editing.value
  const job = activeJob.value
  const propertyId = order?.property?.id
  const name = newItem.value.name.trim()
  if (!order || !job?.saved || !propertyId || !name || entryBusy.value) return
  entryBusy.value = true
  newItemError.value = ''
  saveError.value = ''
  try {
    // look at the property's current items: someone may have added this one since the drawer opened
    const items = await propertyService.serviceItems(propertyId)
    serviceItemsByProperty.value[propertyId] = items
    const existing = items.find((item) => sameName(item.name, name))
    if (existing) {
      duplicateWarning.value = duplicateMessage(existing)
      return
    }
    const created = await propertyService.saveServiceItem(propertyId, { id: null, name, list: newItem.value.list ?? 0, cost: newItem.value.cost ?? 0, extra: true, autoTranslate: autoChoice(newItemAuto.value) })
    serviceItemsByProperty.value[propertyId] = [...items, created].sort((a, b) => a.name.localeCompare(b.name))
    newItemOpen.value = false
    try {
      await saveSpanishName(created.name, spanish)
      job.extras.unshift(await workOrderService.saveExtra(order.id, job.id, { name: created.name, list: created.list, cost: created.cost }))
    } catch (reason) {
      // the property has the item now; leave it selected so "Add item" retries the job
      selectedServiceItem.value = created.id ?? ''
      saveError.value = `“${created.name}” was added to the property, but not to this job. ${reason instanceof Error ? reason.message : ''}`.trim()
    }
  } catch (reason) {
    if (reason instanceof DuplicateServiceItemError) duplicateWarning.value = reason.message
    else newItemError.value = reason instanceof Error ? reason.message : 'Unable to add the service item.'
  } finally {
    entryBusy.value = false
  }
}

function startExtraEdit(extra: JobExtra) {
  editingExtraId.value = extra.id
  entryUserId.value = extra.user?.id ?? null
  extraDraft.value = { name: extra.name, list: extra.list ?? 0, cost: extra.cost ?? 0 }
  extraDraftAuto.value = extra.autoTranslate !== false
  extraBoth.reset()
  if (translating.value && namer.value) {
    itemNameService.itemNames().then(({ items }) => {
      if (editingExtraId.value !== extra.id) return
      const saved = items.find((item) => sameName(item.name, extraDraft.value.name))?.translations.es
      if (saved) extraBoth.reset(saved)
      else extraBoth.translate()
    }).catch(() => undefined)
  }
}

async function saveExtraEdit(extra: JobExtra) {
  await extraBoth.settled()
  const spanish = extraBoth.spanish
  const { name, list, cost } = extraDraft.value
  if (!name.trim()) return
  await changeEntries(async (orderId, job) => {
    const updated = await workOrderService.saveExtra(orderId, job.id, { ...extra, name: name.trim(), list, cost, user: pickedUser(extra.user), autoTranslate: autoChoice(extraDraftAuto.value) })
    job.extras = job.extras.map((item) => (item.id === updated.id ? updated : item))
    await saveSpanishName(updated.name, spanish)
    editingExtraId.value = null
  }, 'Unable to save the item.')
}

async function removeServiceItem(id: string) {
  await changeEntries(async (orderId, job) => {
    await workOrderService.removeExtra(orderId, job.id, id)
    job.extras = job.extras.filter((extra) => extra.id !== id)
  }, 'Unable to delete the item.')
}

function handleAttachments(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  void addAttachments(files)
}

/** A file is being dragged over the upload box. */
const draggingPhotos = ref(false)

function dragPhotos(event: DragEvent) {
  draggingPhotos.value = Boolean(event.dataTransfer?.types.includes('Files'))
}

function leavePhotos(event: DragEvent) {
  // moving onto the box's own icon or text also fires `dragleave`
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) draggingPhotos.value = false
}

/** Dropped files skip the file input's `accept`, so check the types here. */
async function dropPhotos(event: DragEvent) {
  draggingPhotos.value = false
  const files = Array.from(event.dataTransfer?.files ?? [])
  const images = files.filter((file) => PHOTO_TYPES.includes(file.type))
  if (!activeJob.value?.saved || entryBusy.value) return
  await addAttachments(images)
  if (images.length < files.length) saveError.value = 'Only PNG, JPEG, GIF and WebP images can be added.'
}

async function addAttachments(files: File[]) {
  if (!files.length) return
  await changeEntries(async (orderId, job) => {
    for (const original of files) {
      const saved = await workOrderService.uploadAttachment(orderId, job.id, await fitPhoto(original))
      job.attachments.unshift(saved)
    }
  }, 'Unable to save the attachment.')
}

function startAttachmentEdit(attachment: JobAttachment) {
  editingAttachmentId.value = attachment.id
  entryUserId.value = attachment.user?.id ?? null
}

async function saveAttachmentUser(attachment: JobAttachment) {
  await changeEntries(async (orderId, job) => {
    const updated = await workOrderService.saveAttachment(orderId, job.id, { ...attachment, user: pickedUser(attachment.user) })
    job.attachments = job.attachments.map((item) => (item.id === updated.id ? updated : item))
    editingAttachmentId.value = null
  }, 'Unable to save the attachment.')
}

/** A caption as the office reads it: the English beside the Spanish, whichever of them was typed. */
const englishCaption = (attachment: JobAttachment) => attachment.captionTranslations?.en ?? attachment.caption ?? ''
const spanishCaption = (attachment: JobAttachment) => (attachment.captionTranslations?.en ? attachment.caption ?? '' : attachment.captionTranslations?.es ?? '')

/** Saves a corrected caption, when it changed; emptying the English box removes it. New English is translated again. */
async function saveCaption(attachment: JobAttachment, event: Event, language: 'en' | 'es' = 'en') {
  const typed = (event.target as HTMLInputElement).value.trim()
  if (typed === (language === 'en' ? englishCaption(attachment) : spanishCaption(attachment))) return
  const caption = language === 'en' ? typed : englishCaption(attachment) || typed
  const captionTranslations = language === 'es' && typed ? { es: typed } : undefined
  await changeEntries(async (orderId, job) => {
    const updated = await workOrderService.saveAttachment(orderId, job.id, { ...attachment, caption, captionTranslations })
    // the answer names the author by id only, so keep the one already shown
    job.attachments = job.attachments.map((item) => (item.id === updated.id ? { ...updated, user: item.user } : item))
  }, 'Unable to save the caption.')
}

/** Swaps an attachment's file for another one. */
async function replaceAttachment(attachment: JobAttachment, event: Event) {
  const input = event.target as HTMLInputElement
  const original = input.files?.[0]
  input.value = ''
  if (!original) return
  await changeEntries(async (orderId, job) => {
    const updated = await workOrderService.replaceAttachment(orderId, job.id, attachment.id, await fitPhoto(original))
    job.attachments = job.attachments.map((item) => (item.id === updated.id ? updated : item))
  }, 'Unable to save the attachment.')
}

async function removeAttachment(id: string) {
  await changeEntries(async (orderId, job) => {
    await workOrderService.removeAttachment(orderId, job.id, id)
    job.attachments = job.attachments.filter((attachment) => attachment.id !== id)
  }, 'Unable to delete the attachment.')
}
</script>

<template>
  <Drawer v-model:visible="visible" position="right" class="!w-[min(980px,100vw)] [&_.p-drawer-content]:!p-0 [&_.p-drawer-header]:!hidden">
    <div v-if="!editing" class="grid min-h-64 place-items-center p-6">
      <ProgressSpinner v-if="detailLoading" stroke-width="4" class="!h-10 !w-10" aria-label="Loading work order" />
      <div v-else class="w-full"><Message severity="error" :closable="false">{{ saveError || 'Couldn’t load the work order.' }}</Message><Button type="button" label="Close" severity="secondary" text class="mt-3" @click="visible = false" /></div>
    </div>
        <template v-else>
          <div class="sticky top-0 z-5 border-b border-[#e4e8ef] dark:border-[#262f40] bg-white dark:bg-[#161b26]">
            <div class="flex items-start justify-between gap-4 px-6 pt-6 pb-4 max-[540px]:px-4"><div><p class="mb-1 text-[.7rem] font-extrabold tracking-[.1em] text-[#6972ea] dark:text-[#a6abf2] uppercase">Work order #{{ editing.num || 'new' }}</p><h2 class="m-0 text-2xl tracking-[-.04em]">{{ editing.property?.name ?? (isNew(editing.id) ? 'New work order' : 'Unknown property') }}</h2><p class="mt-1 mb-0 text-sm text-[#7d8697] dark:text-[#828b9b]">Unit {{ editing.unit || 'not set' }} · {{ editing.jobs.length }} job{{ editing.jobs.length === 1 ? '' : 's' }}</p></div><Button icon="pi pi-times" severity="secondary" text rounded aria-label="Close" @click="visible = false" /></div>
            <nav class="flex gap-1 overflow-x-auto px-6 max-[540px]:px-4" aria-label="Work order jobs"><button type="button" :class="['shrink-0 border-0 border-b-2 bg-transparent px-3 py-3 text-[.8rem] font-bold', activeJobId === 'overview' ? 'border-[#5962d8] dark:border-[#979de7] text-[#5962d8] dark:text-[#979de7]' : 'border-transparent text-[#7a8395] dark:text-[#858d9d]']" @click="selectJob('overview')"><i class="pi pi-info-circle mr-2" />Overview</button><button v-for="job in editing.jobs" :key="job.id" type="button" :class="['shrink-0 border-0 border-b-2 bg-transparent px-3 py-3 text-[.8rem] font-bold', activeJobId === job.id ? 'border-[#5962d8] dark:border-[#979de7] text-[#5962d8] dark:text-[#979de7]' : 'border-transparent text-[#7a8395] dark:text-[#858d9d]']" @click="selectJob(job.id)"><i class="pi pi-wrench mr-2" />{{ jobName(job) }}</button><button type="button" class="shrink-0 border-0 border-b-2 border-transparent bg-transparent px-3 py-3 text-[.8rem] font-bold text-[#5962d8] dark:text-[#979de7]" @click="addJob"><i class="pi pi-plus mr-1" /> Add job</button></nav>
          </div>
  
          <form class="p-6 max-[540px]:p-4" @submit.prevent="saveOrder">
            <section v-if="activeJobId === 'overview'" class="grid grid-cols-2 gap-4 max-[620px]:grid-cols-1 [&_label]:grid [&_label]:gap-2 [&_label]:text-[.77rem] [&_label]:font-bold [&_label]:text-[#4c566a] [&_.p-inputtext]:w-full">
              <label>Property<Select v-if="isNew(editing.id)" :model-value="editing.property?.id" :options="selectableProperties" option-label="name" option-value="id" placeholder="Choose a property" filter @update:model-value="pickProperty" /><InputText v-else :model-value="editing.property?.name" disabled /></label><label>Unit<InputText v-model="editing.unit" placeholder="Unit or location" /></label><label>Move in<InputText v-model="editing.moveIn" type="date" /></label><label>Move out<InputText v-model="editing.moveOut" type="date" /></label><label v-if="!isNew(editing.id)" class="col-span-2 max-[620px]:col-span-1">Status<Select v-model="editing.status" :options="orderStatusOptions" /></label>
              <div v-if="propertyNotes?.description" class="col-span-2 rounded-xl border border-[#e2e6ed] dark:border-[#27303f] bg-[#fafbfc] dark:bg-[#0f1215] p-4 text-sm max-[620px]:col-span-1"><strong class="block text-[.84rem]">Property notes</strong><p class="mt-2 mb-0 whitespace-pre-line">{{ propertyNotes.description }}</p><p v-for="(text, language) in propertyNotes.descriptionTranslations" :key="language" :lang="String(language)" class="mt-2 mb-0 whitespace-pre-line text-[#697386] dark:text-[#8c95a6]">{{ text }}</p></div>
              <label class="col-span-2 flex !flex-row items-center gap-3 rounded-xl border border-[#e2e6ed] dark:border-[#27303f] p-4 max-[620px]:col-span-1"><Checkbox v-model="editing.occupied" binary /><span><strong class="block text-[.84rem]">Occupied unit</strong><small class="mt-1 block font-normal text-[#858e9f] dark:text-[#788295]">Notify the technician before entry.</small></span></label>
              <div class="col-span-2 mt-2 max-[620px]:col-span-1"><h3 class="mb-3 text-base">Jobs in this order</h3><div class="grid gap-2"><button v-for="job in editing.jobs" :key="job.id" type="button" class="flex items-center justify-between rounded-xl border border-[#e2e6ed] dark:border-[#27303f] bg-white dark:bg-[#161b26] px-4 py-3 text-left hover:border-[#b7bcef] hover:bg-[#fafbff]" @click="selectJob(job.id)"><span><strong class="block text-sm">{{ jobName(job) }}</strong><small class="mt-1 block">{{ assignee(job) }} · {{ formatDate(job.scheduled) }}</small></span><span class="text-[.78rem] font-bold" :style="jobStatusTextStyle(job.status)">{{ job.status }}</span></button></div></div>
            </section>
  
            <section v-else-if="activeJob">
              <div class="mb-5 flex items-start justify-between gap-4"><div><h3 class="m-0 text-xl tracking-[-.03em]">{{ jobName(activeJob) }}</h3><p class="mt-1 mb-0 text-sm text-[#7d8697] dark:text-[#828b9b]">{{ assignee(activeJob) }} · {{ formatDate(activeJob.scheduled) }}</p></div><div class="flex items-center gap-1"><Button v-if="canCancelJob" type="button" icon="pi pi-ban" label="Cancel job" severity="secondary" text size="small" @click="cancelJobOpen = true" /><Button type="button" icon="pi pi-trash" label="Remove job" severity="danger" text size="small" :disabled="editing.jobs.length === 1" @click="removeJob" /></div></div>
  
              <nav class="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-[#f3f5f8] dark:bg-[#101216] p-1" aria-label="Job sections">
                <button v-for="section in jobSections" :key="section.value" type="button" :class="['flex shrink-0 items-center gap-2 rounded-lg border-0 px-3 py-2.5 text-[.76rem] font-bold', activeJobSection === section.value ? 'bg-white dark:bg-[#161b26] text-[#5962d8] dark:text-[#979de7] shadow-sm' : 'bg-transparent text-[#747e91] dark:text-[#8a92a2] hover:text-[#3f485b]']" @click="activeJobSection = section.value"><i :class="['pi', section.icon]" />{{ section.label }}<span v-if="section.value === 'notes'" class="rounded-full bg-[#e9ebf2] dark:bg-[#16181e] px-1.5 py-0.5 text-[.62rem] text-[#626b7d] dark:text-[#868fa0]">{{ activeJob.notes.length }}</span><span v-else-if="section.value === 'items'" class="rounded-full bg-[#e9ebf2] dark:bg-[#16181e] px-1.5 py-0.5 text-[.62rem] text-[#626b7d] dark:text-[#868fa0]">{{ activeJob.extras.length }}</span><span v-else-if="section.value === 'attachments'" class="rounded-full bg-[#e9ebf2] dark:bg-[#16181e] px-1.5 py-0.5 text-[.62rem] text-[#626b7d] dark:text-[#868fa0]">{{ activeJob.attachments.length }}</span></button>
              </nav>
  
              <Message v-if="activeJobSection !== 'details' && !activeJob.saved" severity="info" :closable="false" class="mb-5">Save the work order to add notes, additional items and attachments to this job.</Message>
  
              <div v-if="activeJobSection === 'details'" class="grid grid-cols-[1fr_260px] gap-6 max-[760px]:grid-cols-1">
                <div class="grid grid-cols-2 gap-4 max-[560px]:grid-cols-1 [&_label]:grid [&_label]:gap-2 [&_label]:text-[.77rem] [&_label]:font-bold [&_label]:text-[#4c566a] [&_.p-inputtext]:w-full [&_.p-select]:w-full [&_.p-inputnumber]:w-full [&_.p-datepicker]:w-full">
                  <label class="col-span-2 max-[560px]:col-span-1">Job type<Select :model-value="activeJob.serviceItem?.id" :options="jobTypeOptions" option-label="name" option-value="id" filter :placeholder="jobTypePlaceholder" :disabled="activeJob.saved || !editing.property" @update:model-value="pickServiceItem(activeJob, $event)" /></label><label>Status<JobStatusSelect v-model="activeJob.status" :options="jobStatuses" :disabled="!activeJob.saved" /></label><label>PO number<InputText v-model="activeJob.purchaseOrder" /></label><label>Scheduled<DatePicker :model-value="toWallDate(activeJob.scheduled)" @update:model-value="activeJob.scheduled = fromWallDate($event as Date | null)" show-time hour-format="12" show-button-bar date-format="M d, yy" placeholder="Unscheduled" /></label><label>Assigned to<Select :model-value="activeJob.assignedTo?.id ?? null" :options="assigneeOptions" :option-label="userName" option-value="id" show-clear filter placeholder="Unassigned" @update:model-value="pickAssignee(activeJob, $event)" /></label><label v-if="showCosts">Cost<InputNumber v-model="activeJob.cost" mode="currency" currency="USD" locale="en-US" :min="0" /></label><label>List price<InputNumber v-model="activeJob.list" mode="currency" currency="USD" locale="en-US" :min="0" /></label><small class="col-span-2 font-normal text-[#858e9f] dark:text-[#788295] max-[560px]:col-span-1">Changing the date or assignee takes the job off dispatch. Clearing the date returns the job to the unscheduled queue, unassigns it and sets it back to New.</small>
                </div>
                <aside class="self-start rounded-2xl border border-[#e2e6ed] dark:border-[#27303f] bg-[#fafbfc] dark:bg-[#0f1215] p-5"><p class="mt-0 mb-4 text-[.7rem] font-extrabold tracking-[.1em] text-[#7a8395] dark:text-[#858d9d] uppercase">Dispatch attributes</p><label class="mb-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-white dark:bg-[#161b26] px-4 py-3 shadow-[0_1px_2px_rgba(20,30,55,.06)]"><span><strong class="block text-sm">Dispatched</strong><small class="text-[#858e9f] dark:text-[#788295]">Sent to assignee</small></span><Checkbox v-model="activeJob.dispatched" binary /></label><label class="mb-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-white dark:bg-[#161b26] px-4 py-3 shadow-[0_1px_2px_rgba(20,30,55,.06)]"><span><strong class="block text-sm">Alert</strong><small class="text-[#858e9f] dark:text-[#788295]">Needs attention</small></span><Checkbox v-model="activeJob.alert" binary /></label><label class="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-white dark:bg-[#161b26] px-4 py-3 shadow-[0_1px_2px_rgba(20,30,55,.06)]"><span><strong class="block text-sm">Tech updated</strong><small class="text-[#858e9f] dark:text-[#788295]">Changes reviewed</small></span><Checkbox v-model="activeJob.techUpdated" binary disabled /></label><div class="mt-5 border-t border-[#e2e5eb] dark:border-[#2a303c] pt-4"><div v-if="showCosts" class="mb-2 flex justify-between text-sm text-[#727c8f] dark:text-[#8c94a4]"><span>Cost</span><strong class="text-[#30394d] dark:text-[#b0b9ce]">{{ money(activeJob.cost) }}</strong></div><div class="flex justify-between text-sm text-[#727c8f] dark:text-[#8c94a4]"><span>List price</span><strong class="text-[#30394d] dark:text-[#b0b9ce]">{{ money(activeJob.list) }}</strong></div></div></aside>
              </div>
  
              <div v-else-if="activeJobSection === 'notes'">
                <div class="mb-5 rounded-2xl border border-[#e1e5ed] dark:border-[#262f40] bg-[#fafbfc] dark:bg-[#0f1215] p-4"><span v-if="translating" class="mb-1 block text-xs font-bold">English note</span><Textarea v-model="noteText" @blur="noteBoth.translate()" rows="3" class="w-full" :disabled="!activeJob.saved" placeholder="Add an update for the team…" :maxlength="copyToMessages ? 4000 : undefined" /><div v-if="messageUsers.length" class="mt-3 flex flex-wrap items-center gap-3"><label class="flex items-center gap-2 text-sm font-semibold"><Checkbox v-model="copyToMessages" binary :disabled="!activeJob.saved" />Copy to Messages</label><Select v-if="copyToMessages" v-model="messageUserId" :options="messageUsers" :option-label="userName" option-value="id" filter placeholder="Send to…" aria-label="Send to" class="min-w-0 flex-1" /></div><label v-if="translating" class="mt-3 grid gap-1 text-xs font-bold">Spanish note<Textarea v-model="noteBoth.spanish" rows="3" class="w-full" lang="es" :placeholder="noteBoth.translating ? 'Translating…' : ''" @blur="noteBoth.translate()" /><small v-if="noteBoth.failed" class="text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small></label><AutoTranslationToggle v-if="translating" v-model="noteAuto" class="mt-3" /><div class="mt-3 flex items-center justify-between gap-3"><small class="text-[#858e9f] dark:text-[#788295]">Notes are saved straight away.</small><Button type="button" icon="pi pi-send" label="Add note" size="small" :disabled="!activeJob.saved || !(noteText.trim() || noteBoth.spanish.trim()) || (copyToMessages && !messageUserId)" :loading="entryBusy" @click="addNote" /></div></div>
                <div class="relative ml-4 border-l border-[#dfe3ea] dark:border-[#28303e] pl-6"><article v-for="note in activeJob.notes" :id="`note-${note.id}`" :key="note.id" :class="['relative mb-4 rounded-xl border bg-white dark:bg-[#161b26] p-4 last:mb-0', focusedNoteId === note.id ? 'border-[#6972ea] ring-2 ring-[#6972ea]/40' : 'border-[#e3e7ee] dark:border-[#27303f]']"><span class="absolute top-5 -left-[2.05rem] grid h-4 w-4 place-items-center rounded-full border-4 border-white dark:border-[#2a3140] bg-[#6972ea] dark:bg-[#30357f]" /><div class="mb-2 flex flex-wrap items-center justify-between gap-2"><strong class="text-sm">{{ authorName(note.user) }}</strong><time class="text-xs text-[#8a93a4] dark:text-[#727d91]">{{ formatTimestamp(note.created) }}</time></div><div v-if="editingNoteId === note.id"><span v-if="translating" class="mb-1 block text-xs font-bold">English note</span><Textarea v-model="noteDraft" rows="3" class="w-full" @blur="editBoth.translate()" /><label v-if="translating" class="mt-2 grid gap-1 text-xs font-bold">Spanish note<Textarea v-model="editBoth.spanish" rows="3" class="w-full" lang="es" :placeholder="editBoth.translating ? 'Translating…' : ''" @blur="editBoth.translate()" /><small v-if="editBoth.failed" class="text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small></label><AutoTranslationToggle v-if="translating" v-model="noteDraftAuto" class="mt-2" /><Select v-model="entryUserId" :options="entryUserOptions(note.user)" :option-label="authorName" option-value="id" filter placeholder="Created by" aria-label="Created by" class="mt-3 w-full" /><div class="mt-3 flex justify-end gap-2"><Button type="button" label="Cancel" severity="secondary" text size="small" @click="editingNoteId = null" /><Button type="button" icon="pi pi-check" label="Save" size="small" :disabled="!(noteDraft.trim() || editBoth.spanish.trim())" :loading="entryBusy" @click="saveNoteEdit(note)" /></div></div><template v-else><p class="m-0 text-sm leading-6 text-[#505a6e] dark:text-[#939db1]">{{ note.translations?.en ?? note.data }}</p><p v-if="note.translations?.en && note.translations.en !== note.data" lang="es" class="mt-2 mb-0 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]"><span class="font-bold">En español:</span> {{ note.data }}</p><p v-if="note.translations?.es" lang="es" class="mt-2 mb-0 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]"><span class="font-bold">En español:</span> {{ note.translations.es }}</p><div class="mt-2 flex justify-end"><Button type="button" icon="pi pi-pencil" text rounded size="small" aria-label="Edit note" :disabled="entryBusy" @click="startNoteEdit(note)" /><Button type="button" icon="pi pi-trash" severity="danger" text rounded size="small" aria-label="Delete note" :disabled="entryBusy" @click="removeNote(note.id)" /></div></template></article></div>
              </div>
  
              <div v-else-if="activeJobSection === 'items'">
                <p v-if="editing?.property?.requiresApproval" class="mb-4 text-center text-[.9rem] font-extrabold text-[#d92d20] dark:text-[#e7685e]">ALL EXTRAS MUST BE APPROVED!</p>
                <div class="mb-5 flex gap-3 rounded-2xl border border-[#e1e5ed] dark:border-[#262f40] bg-[#fafbfc] dark:bg-[#0f1215] p-4 max-[560px]:flex-col"><Select v-model="selectedServiceItem" :options="extraOptions" option-label="name" option-value="id" class="min-w-0 flex-1" :disabled="!activeJob.saved" :placeholder="extraOptions.length ? 'Select a service item' : 'No additional items for this property'" filter /><Button type="button" icon="pi pi-plus" label="Add item" :disabled="!activeJob.saved || !selectedServiceItem" :loading="entryBusy" @click="addServiceItem" /><Button type="button" icon="pi pi-plus-circle" label="New service item" severity="secondary" outlined :disabled="!activeJob.saved || !editing.property || entryBusy" @click="openNewItem" /></div>
                <div class="overflow-hidden rounded-xl border border-[#e2e6ed] dark:border-[#27303f]"><div class="grid grid-cols-[1fr_80px_180px_44px] gap-3 border-b border-[#e7eaf0] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-4 py-3 text-[.68rem] font-extrabold tracking-[.08em] text-[#80899a] dark:text-[#7e8799] uppercase max-[620px]:hidden"><span>Service item</span><span>List</span><span>Added by</span><span></span></div><template v-for="item in activeJob.extras" :key="item.id"><div v-if="editingExtraId === item.id" class="grid grid-cols-[1fr_130px_130px_auto] items-center gap-3 border-b border-[#edf0f4] dark:border-[#27313f] bg-[#fafbfc] dark:bg-[#0f1215] px-4 py-4 last:border-0 max-[620px]:grid-cols-2"><InputText v-model="extraDraft.name" aria-label="English name" class="max-[620px]:col-span-2" @blur="extraBoth.translate()" /><InputNumber v-model="extraDraft.list" mode="currency" currency="USD" locale="en-US" :min="0" aria-label="List price" /><InputNumber v-if="showCosts" v-model="extraDraft.cost" mode="currency" currency="USD" locale="en-US" :min="0" aria-label="Cost" /><span class="flex justify-end gap-2 max-[620px]:col-span-2"><Button type="button" label="Cancel" severity="secondary" text size="small" @click="editingExtraId = null" /><Button type="button" icon="pi pi-check" label="Save" size="small" :disabled="!extraDraft.name.trim()" :loading="entryBusy" @click="saveExtraEdit(item)" /></span><Select v-model="entryUserId" :options="entryUserOptions(item.user)" :option-label="authorName" option-value="id" filter placeholder="Added by" aria-label="Added by" class="col-span-full" /><label v-if="translating && namer" class="col-span-full grid gap-1 text-sm font-semibold">Spanish name<InputText v-model="extraBoth.spanish" maxlength="128" lang="es" :placeholder="extraBoth.translating ? 'Translating…' : ''" @blur="extraBoth.translate()" /><small v-if="extraBoth.failed" class="text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small></label><AutoTranslationToggle v-if="translating" v-model="extraDraftAuto" class="col-span-full" /></div><div v-else class="grid grid-cols-[1fr_80px_180px_44px] items-center gap-3 border-b border-[#edf0f4] dark:border-[#27313f] px-4 py-4 last:border-0 max-[620px]:grid-cols-[1fr_auto]"><strong class="text-sm">{{ item.name }}</strong><span class="text-sm text-[#596276] dark:text-[#8c95a8] max-[620px]:hidden">{{ money(item.list ?? 0) }}</span><span class="max-[620px]:col-start-1"><span class="block text-xs font-semibold text-[#596276] dark:text-[#8c95a8]">{{ authorName(item.user) }}</span><time class="mt-1 block text-[.7rem] text-[#8a93a4] dark:text-[#727d91]">{{ formatTimestamp(item.created) }}</time></span><span class="flex"><Button type="button" icon="pi pi-pencil" text rounded size="small" aria-label="Edit item" :disabled="entryBusy" @click="startExtraEdit(item)" /><Button type="button" icon="pi pi-trash" severity="danger" text rounded size="small" aria-label="Remove item" :disabled="entryBusy" @click="removeServiceItem(item.id)" /></span></div></template></div>
              </div>
  
              <div v-else-if="activeJobSection === 'attachments'">
                <label class="mb-5 flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#d6dbe6] dark:border-[#272e3f] bg-[#fafbfc] dark:bg-[#0f1215] px-5 py-5 text-center hover:border-[#9ca3ed]" :class="{ '!border-[#6972ea]': draggingPhotos }" @dragenter.prevent="dragPhotos" @dragover.prevent="dragPhotos" @dragleave="leavePhotos" @drop.prevent="dropPhotos"><input class="hidden" type="file" :accept="PHOTO_TYPES.join()" multiple :disabled="!activeJob.saved || entryBusy" @change="handleAttachments"><span class="grid h-10 w-10 place-items-center rounded-full bg-[#eceeff] dark:bg-[#070a1e] text-[#5962d8] dark:text-[#979de7]"><i class="pi pi-camera" /></span><span class="text-left"><strong class="block text-sm">Upload technician photos</strong><small class="mt-1 block text-[#858e9f] dark:text-[#788295]">Click or drag images here. They are saved straight away.</small></span></label>
                <div class="grid grid-cols-2 gap-4 max-[560px]:grid-cols-1"><article v-for="attachment in activeJob.attachments" :key="attachment.id" class="overflow-hidden rounded-xl border border-[#e1e5ec] dark:border-[#28303e] bg-white dark:bg-[#161b26]"><div class="relative"><PhotoImage v-if="isImage(attachment)" :src="attachmentSrc(attachment)" :alt="englishCaption(attachment) || 'Job attachment'" fit="contain" class="h-44 w-full" /><div v-else class="grid h-44 place-items-center bg-[#f3f5f8] dark:bg-[#101216] text-[#8a93a4] dark:text-[#727d91]"><i class="pi pi-file text-3xl" /></div></div><div class="p-4"><input type="text" :value="englishCaption(attachment)" maxlength="500" placeholder="Add a caption" :aria-label="translating ? 'English caption' : 'Photo caption'" :readonly="entryBusy" class="mb-3 w-full rounded-lg border border-[#d5dae6] dark:border-[#2c3548] bg-transparent px-3 py-2 text-sm text-inherit" @change="saveCaption(attachment, $event)" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"><input v-if="translating && attachment.caption" type="text" lang="es" :value="spanishCaption(attachment)" maxlength="500" placeholder="Spanish caption" aria-label="Spanish caption" :readonly="entryBusy" class="mb-3 w-full rounded-lg border border-[#d5dae6] dark:border-[#2c3548] bg-transparent px-3 py-2 text-sm text-inherit" @change="saveCaption(attachment, $event, 'es')" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"><p v-else-if="attachment.captionTranslations?.en && attachment.captionTranslations.en !== attachment.caption" lang="es" class="mt-0 mb-3 text-sm text-[#7c8597] dark:text-[#828b9c]"><span class="font-bold">En español:</span> {{ attachment.caption }}</p><div class="flex items-center justify-between gap-3 text-xs text-[#7f8899] dark:text-[#808999]"><span v-if="editingAttachmentId === attachment.id" class="flex min-w-0 flex-1 items-center gap-1"><Select v-model="entryUserId" :options="entryUserOptions(attachment.user)" :option-label="authorName" option-value="id" filter placeholder="Added by" aria-label="Added by" class="min-w-0 flex-1" /><Button type="button" icon="pi pi-check" text rounded size="small" aria-label="Save user" :loading="entryBusy" @click="saveAttachmentUser(attachment)" /><Button type="button" icon="pi pi-times" severity="secondary" text rounded size="small" aria-label="Cancel" @click="editingAttachmentId = null" /></span><span v-else><i class="pi pi-user mr-1" />{{ authorName(attachment.user) }}<Button type="button" icon="pi pi-user-edit" text rounded size="small" aria-label="Change user" :disabled="entryBusy" @click="startAttachmentEdit(attachment)" /></span><span class="flex items-center gap-1"><time>{{ formatTimestamp(attachment.created) }}</time><label :class="['inline-grid h-8 w-8 place-items-center rounded-full text-[#6972ea] dark:text-[#a6abf2] hover:bg-[#eceeff]', entryBusy ? 'pointer-events-none opacity-50' : 'cursor-pointer']" title="Replace file" aria-label="Replace file"><i class="pi pi-pencil text-xs" /><input class="hidden" type="file" accept="image/png,image/jpeg,image/gif,image/webp" :disabled="entryBusy" @change="replaceAttachment(attachment, $event)"></label><Button type="button" icon="pi pi-trash" severity="danger" text rounded size="small" aria-label="Delete attachment" :disabled="entryBusy" @click="removeAttachment(attachment.id)" /></span></div></div></article></div>
              </div>
  
              <div v-else>
                <div class="relative ml-5 border-l-2 border-[#e0e4eb] dark:border-[#28303e] pl-7"><article v-for="change in statusChanges(activeJob)" :key="change.id" class="relative mb-6 last:mb-0"><span class="absolute top-0 -left-[2.34rem] grid h-5 w-5 place-items-center rounded-full border-4 border-white dark:border-[#2a3140] bg-[#6972ea] dark:bg-[#30357f] shadow-sm" /><div class="rounded-xl border border-[#e2e6ed] dark:border-[#27303f] bg-white dark:bg-[#161b26] p-4"><div class="flex flex-wrap items-center gap-2"><span v-if="change.from" class="text-[.78rem] font-bold" :style="jobStatusTextStyle(change.from)">{{ change.from }}</span><i v-if="change.from" class="pi pi-arrow-right text-[.65rem] text-[#9aa2af] dark:text-[#677181]" /><span class="text-[.78rem] font-bold" :style="jobStatusTextStyle(change.to)">{{ change.to }}</span></div><div class="mt-3 flex flex-wrap items-center justify-between gap-2"><span class="text-xs font-semibold text-[#596276] dark:text-[#8c95a8]">Changed by {{ authorName(change.user) }}</span><time class="text-xs text-[#8a93a4] dark:text-[#727d91]">{{ formatTimestamp(change.created) }}</time></div></div></article></div>
              </div>
            </section>
  
            <Message v-if="saveError" severity="error" :closable="false" class="mt-6">{{ saveError }}</Message>
            <div class="mt-8 flex items-center justify-end gap-3 border-t border-[#e8ebf1] dark:border-[#272f3f] pt-5"><span v-if="saved" class="mr-auto text-xs font-bold text-[#138c74] dark:text-[#74ecd4]"><i class="pi pi-check-circle mr-1" /> Saved</span><Button v-if="!isNew(editing.id)" type="button" icon="pi pi-trash" label="Delete" severity="danger" text :disabled="saving || detailLoading" @click="deleteOpen = true" /><Button type="button" label="Cancel" severity="secondary" text @click="visible = false" /><Button type="submit" icon="pi pi-check" :label="isNew(editing.id) ? 'Create work order' : 'Save work order'" :loading="saving" :disabled="detailLoading || !editing.property" /></div>
          </form>
        </template>

    <Dialog v-model:visible="newItemOpen" modal header="New service item" :style="{ width: '30rem', maxWidth: 'calc(100vw - 2rem)' }">
      <p class="mt-0 mb-4 text-sm leading-6 text-[#667085] dark:text-[#7f889d]">Adds an additional item to <strong>{{ editing?.property?.name }}</strong> and puts it on this job.</p>
      <form class="grid grid-cols-2 gap-4 max-[520px]:grid-cols-1" @submit.prevent="createServiceItem">
        <label class="col-span-full grid gap-1 text-sm font-semibold">{{ translating ? 'English name' : 'Name' }}<InputText v-model="newItem.name" maxlength="128" autocomplete="off" autofocus @blur="newItemBoth.translate()" /></label>
        <label v-if="translating && namer" class="col-span-full grid gap-1 text-sm font-semibold">Spanish name<InputText v-model="newItemBoth.spanish" maxlength="128" lang="es" :placeholder="newItemBoth.translating ? 'Translating…' : ''" @blur="newItemBoth.translate()" /><small v-if="newItemBoth.failed" class="text-[#858e9f] dark:text-[#788295]">Couldn’t translate right now. It will be tried again after you save.</small></label>
        <AutoTranslationToggle v-if="translating" v-model="newItemAuto" class="col-span-full" />
        <label class="grid gap-1 text-sm font-semibold">List price<InputNumber v-model="newItem.list" mode="currency" currency="USD" locale="en-US" :min="0" /></label>
        <label v-if="showCosts" class="grid gap-1 text-sm font-semibold">Cost<InputNumber v-model="newItem.cost" mode="currency" currency="USD" locale="en-US" :min="0" /></label>
        <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
      </form>
      <Message v-if="newItemError" severity="error" :closable="false" class="mt-4">{{ newItemError }}</Message>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="entryBusy" @click="newItemOpen = false" /><Button label="Add service item" icon="pi pi-plus" :loading="entryBusy" :disabled="!newItem.name.trim()" @click="createServiceItem" /></template>
    </Dialog>

    <Dialog :visible="duplicateWarning !== ''" modal header="Item already exists" :style="{ width: '28rem', maxWidth: 'calc(100vw - 2rem)' }" @update:visible="duplicateWarning = ''">
      <div class="flex gap-3"><i class="pi pi-exclamation-triangle mt-1 text-xl text-[#bb7914] dark:text-[#e9a132]" /><p class="m-0 leading-6 text-[#667085] dark:text-[#7f889d]">{{ duplicateWarning }}</p></div>
      <template #footer><Button label="OK" @click="duplicateWarning = ''" /></template>
    </Dialog>

    <Dialog v-model:visible="cancelJobOpen" modal header="Cancel job?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]"><strong>{{ activeJob ? jobName(activeJob) : '' }}</strong> will be marked Canceled. It stays on the work order and in its status history, but leaves the unscheduled queue and the technician’s open jobs.</p>
      <template #footer><Button label="Keep job" severity="secondary" text :disabled="canceling" @click="cancelJobOpen = false" /><Button label="Cancel job" severity="danger" :loading="canceling" @click="cancelJob" /></template>
    </Dialog>

    <Dialog v-model:visible="deleteJobOpen" modal header="Delete job?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]"><strong>{{ activeJob ? jobName(activeJob) : '' }}</strong> will be permanently deleted from this work order. This can’t be undone.</p>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="deleting" @click="deleteJobOpen = false" /><Button label="Delete job" severity="danger" :loading="deleting" @click="deleteJob" /></template>
    </Dialog>

    <Dialog v-model:visible="deleteOpen" modal header="Delete work order?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]">Work order #{{ editing?.num }} and its {{ editing?.jobs.length }} job{{ editing?.jobs.length === 1 ? '' : 's' }} will be permanently deleted. This can’t be undone.</p>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="deleting" @click="deleteOpen = false" /><Button label="Delete work order" severity="danger" :loading="deleting" @click="deleteOrder" /></template>
    </Dialog>
  </Drawer>
</template>
