<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import { recurringVisitService, type RecurringVisit, type VisitDate } from '../services/RecurringVisitService'
import { today } from '../utils/timeZone'
import { formatDay, formatTime } from '../utils/visitFormat'

/** A schedule's coming visits, each of which can be skipped or moved on its own. */
const props = defineProps<{ visit: RecurringVisit }>()
/** `changed` says whether the schedule list needs reloading. */
const emit = defineEmits<{ close: [changed: boolean] }>()

const dates = ref<VisitDate[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')
/** The visit being moved, and where to. */
const moving = ref<{ date: string; toDate: string; toTime: string } | null>(null)
let changed = false

const message = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback)

async function load() {
  dates.value = await recurringVisitService.dates(props.visit.id)
}

async function change(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
    changed = true
    moving.value = null
    await load()
  } catch (reason) {
    error.value = message(reason, 'Something went wrong.')
  } finally {
    busy.value = false
  }
}

function startMove(item: VisitDate) {
  moving.value = { date: item.date, toDate: item.scheduledDate ?? item.date, toTime: item.time?.slice(0, 5) ?? props.visit.time }
}

function saveMove() {
  const move = moving.value
  if (!move?.toDate || !move.toTime) return
  void change(() => recurringVisitService.move(props.visit.id, move.date, { date: move.toDate, time: move.toTime }))
}

function describe(item: VisitDate) {
  if (item.state === 'SKIPPED') return 'Skipped'
  if (item.state === 'DELETED') return 'Work order deleted'
  if (item.state === 'PLANNED') return 'Not created yet'
  return item.status ?? ''
}

onMounted(async () => {
  try {
    await load()
  } catch (reason) {
    error.value = message(reason, 'Couldn’t load upcoming visits.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <Dialog :visible="true" modal :header="`Upcoming visits · ${visit.property.name}${visit.unit ? ` · ${visit.unit}` : ''}`" :style="{ width: '38rem', maxWidth: 'calc(100vw - 2rem)' }" @update:visible="emit('close', changed)">
    <Message v-if="error" severity="error" :closable="false" class="mb-3">{{ error }}</Message>
    <div v-if="loading" class="grid place-items-center p-6"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
    <p v-else-if="!dates.length && !error" class="text-sm">No upcoming visits.</p>
    <ul v-else class="m-0 list-none p-0">
      <li v-for="item in dates" :key="item.date" class="border-b border-[#e4e7ee] dark:border-[#272e3f] py-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-sm">
            <strong :class="item.state === 'SKIPPED' ? 'line-through opacity-60' : ''">
              {{ item.scheduledDate ? formatDay(item.scheduledDate) : formatDay(item.date) }}<template v-if="item.time"> at {{ formatTime(item.time.slice(0, 5)) }}</template>
            </strong>
            <div class="text-xs text-[#7c8597] dark:text-[#828b9c]">
              {{ describe(item) }}
              <template v-if="item.scheduledDate && item.scheduledDate !== item.date"> · moved from {{ formatDay(item.date) }}</template>
              <template v-if="item.workOrderId"> · <RouterLink :to="{ name: 'jobs', query: { order: item.workOrderId } }">Open work order</RouterLink></template>
            </div>
          </div>
          <div v-if="item.changeable" class="flex gap-1">
            <Button v-if="item.state === 'SKIPPED'" label="Restore" size="small" severity="secondary" outlined :disabled="busy" @click="change(() => recurringVisitService.setSkipped(visit.id, item.date, false))" />
            <template v-else>
              <Button label="Move" size="small" severity="secondary" text :disabled="busy" @click="startMove(item)" />
              <Button label="Skip" size="small" severity="secondary" outlined :disabled="busy" @click="change(() => recurringVisitService.setSkipped(visit.id, item.date, true))" />
            </template>
          </div>
        </div>
        <form v-if="moving?.date === item.date" class="mt-2 flex flex-wrap items-end gap-2 text-sm font-semibold" @submit.prevent="saveMove">
          <label class="grid gap-1">New date<InputText v-model="moving.toDate" type="date" :min="today()" required /></label>
          <label class="grid gap-1">Time<InputText v-model="moving.toTime" type="time" required /></label>
          <Button type="submit" label="Save" size="small" :loading="busy" />
          <Button type="button" label="Cancel" size="small" severity="secondary" text @click="moving = null" />
        </form>
      </li>
    </ul>
  </Dialog>
</template>
