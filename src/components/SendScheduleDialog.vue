<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import { schedulerService, type DispatchDay, type DispatchResult, type DispatchTechnician } from '../services/SchedulerService'
import { formatDate } from '../utils/workOrderFormat'
import { today } from '../utils/timeZone'

/**
 * Send schedule: pick a day (today to start), tick the team members with jobs that day, and email each their jobs.
 * The server marks the emailed jobs dispatched.
 */

const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ sent: [result: DispatchResult] }>()

const day = ref(today())
const schedule = ref<DispatchDay | null>(null)
const loading = ref(false)
const loadError = ref('')
const selected = ref<Set<string>>(new Set())
const sending = ref(false)
const sendError = ref('')
/** What the last send did; shown until the day changes or the dialog reopens. */
const result = ref<DispatchResult | null>(null)

let loadSeq = 0
async function load() {
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  result.value = null
  selected.value = new Set()
  try {
    const next = await schedulerService.dispatchDay(day.value)
    if (seq !== loadSeq) return
    schedule.value = next
  } catch (reason) {
    if (seq !== loadSeq) return
    schedule.value = null
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load who is working that day.'
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

// Each time it opens it starts again from today.
watch(visible, (open) => {
  if (!open) return
  sendError.value = ''
  if (day.value !== today()) day.value = today()
  else void load()
})
watch(day, (value) => {
  if (value) void load()
})

const technicians = computed(() => schedule.value?.technicians ?? [])
/** Only someone with an email address can be sent to. */
const sendable = computed(() => technicians.value.filter((tech) => tech.email))
const allSelected = computed(() => sendable.value.length > 0 && sendable.value.every((tech) => selected.value.has(tech.id)))
const someSelected = computed(() => selected.value.size > 0 && !allSelected.value)
const selectedJobs = computed(() => technicians.value.filter((tech) => selected.value.has(tech.id)).reduce((sum, tech) => sum + tech.jobs, 0))
const dayLabel = computed(() => (day.value === today() ? `today, ${formatDate(day.value)}` : formatDate(day.value)))

function name(tech: DispatchTechnician) {
  return [tech.firstName, tech.lastName].filter(Boolean).join(' ') || tech.email || 'Unnamed'
}

function toggle(id: string, checked: boolean) {
  const next = new Set(selected.value)
  if (checked) next.add(id)
  else next.delete(id)
  selected.value = next
}

function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(sendable.value.map((tech) => tech.id))
}

/** Ticks only those who have jobs not yet sent to them. */
function selectNotSent() {
  selected.value = new Set(sendable.value.filter((tech) => tech.dispatched < tech.jobs).map((tech) => tech.id))
}

async function send() {
  if (!selected.value.size) return
  sending.value = true
  sendError.value = ''
  try {
    const sent = await schedulerService.sendSchedule(day.value, [...selected.value])
    emit('sent', sent)
    await load()
    result.value = sent
  } catch (reason) {
    sendError.value = reason instanceof Error ? reason.message : 'Unable to send the schedule.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <Dialog v-model:visible="visible" modal header="Send schedule" class="w-[min(34rem,calc(100vw-2rem))]" :closable="!sending">
    <div class="flex flex-col gap-4">
      <label class="flex flex-col gap-1.5 text-[.8rem] font-bold text-[#5f687b] dark:text-[#8890a3]">Day<InputText v-model="day" type="date" :disabled="sending" class="w-48" /></label>

      <Message v-if="schedule && !schedule.emailReady" severity="warn" :closable="false">Schedule emails aren’t set up yet. Ask your administrator to add the SendGrid schedule template.</Message>
      <Message v-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>
      <Message v-if="result && result.sent.length" severity="success" :closable="false">Sent to {{ result.sent.length }} team member{{ result.sent.length === 1 ? '' : 's' }}; {{ result.dispatchedJobs }} job{{ result.dispatchedJobs === 1 ? '' : 's' }} marked dispatched.</Message>
      <Message v-if="result && result.notSent.length" severity="warn" :closable="false">
        Not sent:
        <ul class="m-0 mt-1 pl-5">
          <li v-for="miss in result.notSent" :key="miss.userId">{{ miss.name || 'Unknown' }}: {{ miss.reason }}</li>
        </ul>
      </Message>

      <div v-if="loading && !schedule" class="grid min-h-32 place-items-center" role="status" aria-label="Loading"><ProgressSpinner stroke-width="4" class="!h-8 !w-8" /></div>
      <template v-else-if="schedule">
        <p v-if="!technicians.length" class="m-0 rounded-xl bg-[#f6f7fa] dark:bg-[#0f1015] px-4 py-6 text-center text-sm text-[#717b8f] dark:text-[#8c94a5]">No one has jobs scheduled for {{ dayLabel }}.</p>
        <div v-else class="overflow-hidden rounded-xl border border-[#e2e6ef] dark:border-[#242d42]" :class="loading ? 'opacity-60' : ''">
          <div class="flex items-center gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] bg-[#fafbfc] dark:bg-[#0f1215] px-4 py-2.5">
            <Checkbox :model-value="allSelected" :indeterminate="someSelected" binary :disabled="!sendable.length || sending" input-id="send-all" @update:model-value="toggleAll" />
            <label for="send-all" class="flex-1 cursor-pointer text-[.8rem] font-bold text-[#5f687b] dark:text-[#8890a3]">{{ technicians.length }} team member{{ technicians.length === 1 ? '' : 's' }} working {{ dayLabel }}</label>
            <Button type="button" label="Not yet sent" size="small" severity="secondary" text :disabled="sending" @click="selectNotSent" />
          </div>
          <ul class="m-0 max-h-[45vh] list-none overflow-y-auto p-0">
            <li v-for="tech in technicians" :key="tech.id" class="border-b border-[#edf0f4] dark:border-[#27313f] last:border-b-0">
              <label :for="`send-${tech.id}`" :class="['flex items-center gap-3 px-4 py-3', tech.email ? 'cursor-pointer hover:bg-[#fafbff]' : 'cursor-not-allowed opacity-70']">
                <Checkbox :model-value="selected.has(tech.id)" binary :input-id="`send-${tech.id}`" :disabled="!tech.email || sending" @update:model-value="(checked: boolean) => toggle(tech.id, checked)" />
                <span class="min-w-0 flex-1">
                  <strong class="block truncate text-[.9rem] text-[#293246] dark:text-[#b6c0d4]">{{ name(tech) }}</strong>
                  <small class="block truncate text-[#8a93a4] dark:text-[#727d91]">{{ tech.email || 'No email address' }}</small>
                </span>
                <span class="shrink-0 text-right text-[.8rem] text-[#4e586d] dark:text-[#949eb2]">
                  {{ tech.jobs }} job{{ tech.jobs === 1 ? '' : 's' }}
                  <small v-if="tech.dispatched" :class="['block', tech.dispatched === tech.jobs ? 'text-[#13836e] dark:text-[#7cecd7]' : 'text-[#8a93a4] dark:text-[#727d91]']"><i class="pi pi-send mr-1 text-[.65rem]" />{{ tech.dispatched === tech.jobs ? 'All sent' : `${tech.dispatched} sent` }}</small>
                </span>
              </label>
            </li>
          </ul>
        </div>
      </template>

      <Message v-if="sendError" severity="error" :closable="false">{{ sendError }}</Message>
      <p class="m-0 text-[.78rem] text-[#8a93a4] dark:text-[#727d91]">Each person gets an email listing their jobs for the day with the property, address, primary contact, what’s to be done and the job’s notes. Those jobs are then marked <strong>Dispatched</strong>. Finished and canceled jobs aren’t included.</p>

      <div class="flex justify-end gap-2">
        <Button type="button" label="Close" severity="secondary" text :disabled="sending" @click="visible = false" />
        <Button type="button" icon="pi pi-send" :label="selected.size ? `Send to ${selected.size}` : 'Send'" :loading="sending" :disabled="!selected.size || !schedule?.emailReady || loading" :title="selected.size ? `${selectedJobs} jobs` : undefined" @click="send" />
      </div>
    </div>
  </Dialog>
</template>
