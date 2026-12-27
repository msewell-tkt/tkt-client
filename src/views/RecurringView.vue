<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import ToggleSwitch from 'primevue/toggleswitch'
import AppHeader from '../components/AppHeader.vue'
import UpcomingVisitsDialog from '../components/UpcomingVisitsDialog.vue'
import { propertyService, type Property, type ServiceItem } from '../services/PropertyService'
import {
  recurringVisitService,
  WEEKDAYS,
  type Frequency,
  type RecurringVisit,
  type RecurringVisitBody,
  type VisitPattern,
  type Weekday,
} from '../services/RecurringVisitService'
import type { User } from '../services/User'
import { userService } from '../services/UserService'
import { today, weekdayOf } from '../utils/timeZone'
import { formatDay, formatTime } from '../utils/visitFormat'

interface Draft {
  id?: string
  propertyId: string
  serviceItemId: string
  unit: string
  assigneeId: string | null
  frequency: Frequency
  interval: number
  weekdays: Weekday[]
  monthlyBy: 'date' | 'weekday'
  dayOfMonth: number
  weekOfMonth: number
  monthWeekday: Weekday
  time: string
  startDate: string
  endDate: string
  leadDays: number
  note: string
  purchaseOrder: string
  active: boolean
}

const FREQUENCIES: { label: string; value: Frequency; unit: string }[] = [
  { label: 'Daily', value: 'DAILY', unit: 'day' },
  { label: 'Weekly', value: 'WEEKLY', unit: 'week' },
  { label: 'Monthly', value: 'MONTHLY', unit: 'month' },
]
const MONTH_WEEKS = [
  { label: 'First', value: 1 },
  { label: 'Second', value: 2 },
  { label: 'Third', value: 3 },
  { label: 'Fourth', value: 4 },
  { label: 'Last', value: -1 },
]

const visits = ref<RecurringVisit[]>([])
const properties = ref<Property[]>([])
const users = ref<User[]>([])
const serviceItems = ref<ServiceItem[]>([])
const itemsLoading = ref(false)
const loading = ref(true)
const error = ref('')
const draft = ref<Draft | null>(null)
const saving = ref(false)
const saveError = ref('')
/** The id of the row being paused, resumed or deleted. */
const busy = ref<string | null>(null)
/** The schedule whose upcoming visits are open. */
const showing = ref<RecurringVisit | null>(null)

async function closeUpcoming(changed: boolean) {
  showing.value = null
  if (!changed) return
  try {
    await load()
  } catch (reason) {
    error.value = message(reason, 'Couldn’t load recurring visits.')
  }
}

const title = (day: Weekday) => day[0] + day.slice(1).toLowerCase()
const personName = (person: { firstName?: string | null; lastName?: string | null }) =>
  [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed'
const message = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback)

/** "Every 2 weeks on Monday and Friday at 9:00 AM". */
function describe(pattern: VisitPattern) {
  const unit = FREQUENCIES.find((item) => item.value === pattern.frequency)!.unit
  let text = pattern.interval === 1 ? `Every ${unit}` : `Every ${pattern.interval} ${unit}s`
  const days = WEEKDAYS.filter((day) => pattern.weekdays.includes(day)).map(title)
  if (pattern.frequency === 'WEEKLY') {
    text += ` on ${new Intl.ListFormat('en-US').format(days)}`
  } else if (pattern.frequency === 'MONTHLY') {
    text += pattern.weekOfMonth === null
      ? ` on day ${pattern.dayOfMonth}`
      : ` on the ${MONTH_WEEKS.find((item) => item.value === pattern.weekOfMonth)?.label.toLowerCase()} ${days[0]}`
  }
  return `${text} at ${formatTime(pattern.time)}`
}

const propertyOptions = computed(() => properties.value.filter((property) => !property.archived || property.id === draft.value?.propertyId))
const jobTypeOptions = computed(() => serviceItems.value.filter((item) => !item.extra))
const userOptions = computed(() => users.value.map((user) => ({ id: user.id, name: personName(user) })))
const intervalUnit = computed(() => {
  const unit = FREQUENCIES.find((item) => item.value === draft.value?.frequency)?.unit ?? 'day'
  return draft.value?.interval === 1 ? unit : `${unit}s`
})
const complete = computed(() => {
  const d = draft.value
  return !!d && !!d.propertyId && !!d.serviceItemId && !!d.time && !!d.startDate && (d.frequency !== 'WEEKLY' || d.weekdays.length > 0)
})

async function load() {
  visits.value = await recurringVisitService.list()
}

async function loadServiceItems(propertyId: string) {
  serviceItems.value = []
  if (!propertyId) return
  itemsLoading.value = true
  try {
    const items = await propertyService.serviceItems(propertyId)
    // the property may have been changed while these loaded
    if (draft.value?.propertyId === propertyId) serviceItems.value = items
  } catch (reason) {
    saveError.value = message(reason, 'Couldn’t load job types.')
  } finally {
    itemsLoading.value = false
  }
}

function pickProperty(propertyId: string) {
  if (!draft.value) return
  draft.value.propertyId = propertyId
  draft.value.serviceItemId = ''
  void loadServiceItems(propertyId)
}

function open(visit?: RecurringVisit) {
  const startDate = visit?.startDate ?? today()
  const startWeekday = WEEKDAYS[weekdayOf(startDate)]
  saveError.value = ''
  draft.value = {
    id: visit?.id,
    propertyId: visit?.property.id ?? '',
    serviceItemId: visit?.serviceItem.id ?? '',
    unit: visit?.unit ?? '',
    assigneeId: visit?.assignedTo?.id ?? null,
    frequency: visit?.frequency ?? 'WEEKLY',
    interval: visit?.interval ?? 1,
    weekdays: visit?.frequency === 'WEEKLY' ? [...visit.weekdays] : [startWeekday],
    monthlyBy: visit?.weekOfMonth != null ? 'weekday' : 'date',
    dayOfMonth: visit?.dayOfMonth ?? Number(startDate.slice(8)),
    weekOfMonth: visit?.weekOfMonth ?? 1,
    monthWeekday: visit?.weekOfMonth != null ? visit.weekdays[0] : startWeekday,
    time: visit?.time ?? '09:00',
    startDate,
    endDate: visit?.endDate ?? '',
    leadDays: visit?.leadDays ?? 14,
    note: visit?.note ?? '',
    purchaseOrder: visit?.purchaseOrder ?? '',
    active: visit?.active ?? true,
  }
  void loadServiceItems(draft.value.propertyId)
}

function toggleWeekday(day: Weekday) {
  if (!draft.value) return
  const days = draft.value.weekdays
  draft.value.weekdays = days.includes(day) ? days.filter((item) => item !== day) : [...days, day]
}

function body(d: Draft): RecurringVisitBody {
  const byWeekday = d.frequency === 'MONTHLY' && d.monthlyBy === 'weekday'
  return {
    property: { id: d.propertyId },
    serviceItem: { id: d.serviceItemId },
    unit: d.unit.trim() || null,
    assignedTo: d.assigneeId ? { id: d.assigneeId } : null,
    frequency: d.frequency,
    interval: d.interval || 1,
    weekdays: d.frequency === 'WEEKLY' ? d.weekdays : byWeekday ? [d.monthWeekday] : [],
    dayOfMonth: d.frequency === 'MONTHLY' && !byWeekday ? d.dayOfMonth : null,
    weekOfMonth: byWeekday ? d.weekOfMonth : null,
    time: d.time,
    startDate: d.startDate,
    endDate: d.endDate || null,
    leadDays: d.leadDays ?? 14,
    note: d.note.trim() || null,
    purchaseOrder: d.purchaseOrder.trim() || null,
    active: d.active,
  }
}

async function save() {
  if (!draft.value || !complete.value || saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    await recurringVisitService.save(body(draft.value), draft.value.id)
    draft.value = null
    await load()
  } catch (reason) {
    saveError.value = message(reason, 'Unable to save the recurring visit.')
  } finally {
    saving.value = false
  }
}

/** Runs a change to one row, then reloads the list. */
async function change(id: string, action: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = id
  error.value = ''
  try {
    await action()
    await load()
  } catch (reason) {
    error.value = message(reason, 'Something went wrong.')
  } finally {
    busy.value = null
  }
}

function setActive(visit: RecurringVisit, active: boolean) {
  const { id, property, serviceItem, assignedTo, upcoming, problem, ...settings } = visit
  void change(id, () => recurringVisitService.save({
    ...settings,
    property: { id: property.id },
    serviceItem: { id: serviceItem.id },
    assignedTo: assignedTo ? { id: assignedTo.id } : null,
    active,
  }, id))
}

function remove(visit: RecurringVisit) {
  if (!window.confirm(`Delete this recurring visit at ${visit.property.name}? Work orders it has already created stay.`)) return
  void change(visit.id, () => recurringVisitService.remove(visit.id))
}

onMounted(async () => {
  try {
    const [, view, people] = await Promise.all([load(), propertyService.list(), userService.list()])
    properties.value = view.properties
    users.value = people.filter((user) => !user.archived)
  } catch (reason) {
    error.value = message(reason, 'Couldn’t load recurring visits.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#f7f8fc] dark:bg-[#0d0f17]">
    <AppHeader />
    <main class="mx-auto w-full max-w-[960px] px-4 py-8">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h1 class="m-0 text-[1.9rem] tracking-[-.04em]">Recurring visits</h1>
        <Button label="New recurring visit" icon="pi pi-plus" :disabled="loading" @click="open()" />
      </div>
      <p class="mt-0 mb-5 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
        Jobs that come round on a schedule. Each visit becomes its own work order ahead of time, ready to schedule, dispatch and bill.
      </p>
      <Message v-if="error" severity="error" :closable="false" class="mb-4">{{ error }}</Message>
      <div v-if="loading" class="grid place-items-center p-8"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
      <p v-else-if="!visits.length && !error" class="text-sm text-[#8a93a5] dark:text-[#717c91]">No recurring visits yet.</p>
      <ul v-else class="m-0 grid list-none gap-3 p-0">
        <li v-for="visit in visits" :key="visit.id" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-4 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div :class="['min-w-0 break-words', visit.active ? '' : 'opacity-60']">
              <strong>{{ visit.property.name }}<template v-if="visit.unit"> · {{ visit.unit }}</template></strong>
              <div class="text-sm">{{ visit.serviceItem.name }} · {{ visit.assignedTo ? personName(visit.assignedTo) : 'Unassigned' }}</div>
              <div class="text-sm">{{ describe(visit) }}<template v-if="visit.endDate">, until {{ formatDay(visit.endDate) }}</template></div>
              <div class="mt-1 text-xs text-[#7c8597] dark:text-[#828b9c]">
                <template v-if="!visit.active">Paused</template>
                <template v-else-if="visit.upcoming.length">Next to be created: {{ visit.upcoming.map(formatDay).join('; ') }}</template>
                <template v-else>Ended</template>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <Button label="Upcoming" icon="pi pi-calendar" size="small" severity="secondary" outlined @click="showing = visit" />
              <ToggleSwitch :model-value="visit.active" :disabled="!!busy" :aria-label="`Active: ${visit.property.name}`" @update:model-value="setActive(visit, $event)" />
              <Button icon="pi pi-pencil" severity="secondary" text rounded :disabled="!!busy" aria-label="Edit" @click="open(visit)" />
              <Button icon="pi pi-trash" severity="danger" text rounded :disabled="!!busy" aria-label="Delete" @click="remove(visit)" />
            </div>
          </div>
          <Message v-if="visit.problem" severity="warn" :closable="false" class="mt-3">The last visit wasn’t created: {{ visit.problem }}</Message>
        </li>
      </ul>
    </main>

    <UpcomingVisitsDialog v-if="showing" :visit="showing" @close="closeUpcoming" />

    <Dialog :visible="!!draft" modal :header="draft?.id ? 'Edit recurring visit' : 'New recurring visit'" :style="{ width: '38rem', maxWidth: 'calc(100vw - 2rem)' }" @update:visible="draft = null">
      <form v-if="draft" class="grid grid-cols-2 gap-4 text-sm font-semibold max-[560px]:grid-cols-1" @submit.prevent="save">
        <label class="grid gap-1">Property<Select :model-value="draft.propertyId || null" :options="propertyOptions" option-label="name" option-value="id" filter placeholder="Choose a property" @update:model-value="pickProperty" /></label>
        <label class="grid gap-1">Unit or room<InputText v-model="draft.unit" maxlength="20" /></label>
        <label class="grid gap-1">Job type<Select v-model="draft.serviceItemId" :options="jobTypeOptions" option-label="name" option-value="id" filter :loading="itemsLoading" :disabled="!draft.propertyId" :placeholder="!draft.propertyId ? 'Choose a property first' : 'Choose a job type'" /></label>
        <label class="grid gap-1">Assigned to<Select v-model="draft.assigneeId" :options="userOptions" option-label="name" option-value="id" show-clear filter placeholder="Unassigned" /></label>

        <label class="grid gap-1">Repeats<Select v-model="draft.frequency" :options="FREQUENCIES" option-label="label" option-value="value" /></label>
        <label class="grid gap-1">Every ({{ intervalUnit }})<InputNumber v-model="draft.interval" :min="1" :max="52" show-buttons fluid /></label>

        <fieldset v-if="draft.frequency === 'WEEKLY'" class="col-span-full m-0 flex flex-wrap gap-1 border-0 p-0">
          <legend class="mb-1 p-0">On</legend>
          <Button v-for="day in WEEKDAYS" :key="day" type="button" size="small" :label="title(day).slice(0, 3)" :severity="draft.weekdays.includes(day) ? undefined : 'secondary'" :outlined="!draft.weekdays.includes(day)" :aria-pressed="draft.weekdays.includes(day)" :aria-label="title(day)" @click="toggleWeekday(day)" />
        </fieldset>

        <template v-if="draft.frequency === 'MONTHLY'">
          <label class="col-span-full grid gap-1">Monthly on<Select v-model="draft.monthlyBy" :options="[{ label: 'A date, such as the 15th', value: 'date' }, { label: 'A weekday, such as the second Tuesday', value: 'weekday' }]" option-label="label" option-value="value" /></label>
          <label v-if="draft.monthlyBy === 'date'" class="col-span-full grid gap-1">Day of the month<InputNumber v-model="draft.dayOfMonth" :min="1" :max="31" show-buttons fluid /><small class="font-normal text-[#858e9f]">In shorter months, 29–31 mean the last day.</small></label>
          <template v-else>
            <label class="grid gap-1">Which<Select v-model="draft.weekOfMonth" :options="MONTH_WEEKS" option-label="label" option-value="value" /></label>
            <label class="grid gap-1">Weekday<Select v-model="draft.monthWeekday" :options="WEEKDAYS.map((day) => ({ label: title(day), value: day }))" option-label="label" option-value="value" /></label>
          </template>
        </template>

        <label class="grid gap-1">Starts<InputText v-model="draft.startDate" type="date" required /></label>
        <label class="grid gap-1">Ends (optional)<InputText v-model="draft.endDate" type="date" :min="draft.startDate" /></label>
        <label class="grid gap-1">Time<InputText v-model="draft.time" type="time" required /></label>
        <label class="grid gap-1">Create this many days ahead<InputNumber v-model="draft.leadDays" :min="0" :max="90" show-buttons fluid /></label>
        <label class="grid gap-1">PO number<InputText v-model="draft.purchaseOrder" maxlength="45" /></label>
        <label class="col-span-full grid gap-1">Note for each job<Textarea v-model="draft.note" rows="3" maxlength="10000" auto-resize /></label>

        <small class="col-span-full font-normal text-[#858e9f]">
          Prices come from the job type when each work order is created.
          <template v-if="draft.id">Work orders already created don’t change, and a new pattern starts after the last of them.</template>
        </small>
        <Message v-if="saveError" severity="error" :closable="false" class="col-span-full">{{ saveError }}</Message>
        <div class="col-span-full flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text @click="draft = null" />
          <Button type="submit" label="Save" :disabled="!complete" :loading="saving" />
        </div>
      </form>
    </Dialog>
  </div>
</template>
