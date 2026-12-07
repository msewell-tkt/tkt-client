<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { userService, type UserRecord, type UserRecordChanges } from '../services/UserService'
import { fromWallDate, toWallDate } from '../utils/timeZone'

/** The Super Admin's edit form: every column of a user but the ID and the created and updated times. */
const props = defineProps<{ userId: string; isSelf: boolean }>()
const emit = defineEmits<{ saved: [record: UserRecord]; close: [] }>()

const TEXT_FIELDS = [
  { key: 'firstName', label: 'First name', max: 45 },
  { key: 'lastName', label: 'Last name', max: 45 },
  { key: 'email', label: 'Email address', max: 128, wide: true },
  { key: 'phone', label: 'Phone', max: 15 },
  { key: 'color', label: 'Scheduler color', max: 20 },
  { key: 'address', label: 'Address', max: 45, wide: true },
  { key: 'address2', label: 'Address line 2', max: 45, wide: true },
  { key: 'city', label: 'City', max: 45 },
  { key: 'state', label: 'State', max: 2 },
  { key: 'postal', label: 'Postal', max: 15 },
  { key: 'image', label: 'Picture URL', max: 256, wide: true },
] as const
const TIME_FIELDS = [
  { key: 'lastLogin', label: 'Last sign-in' },
  { key: 'termsAcceptedAt', label: 'Terms accepted' },
  { key: 'smsConsentAt', label: 'Text message consent' },
  { key: 'pinExpiresAt', label: 'PIN expires' },
] as const
const FLAG_FIELDS = [
  { key: 'valid', label: 'Active' },
  { key: 'archived', label: 'Archived' },
  { key: 'smsTransactional', label: 'Opted in to text messages' },
] as const

type TextKey = (typeof TEXT_FIELDS)[number]['key']
type TimeKey = (typeof TIME_FIELDS)[number]['key']
type FlagKey = (typeof FLAG_FIELDS)[number]['key']

const original = ref<UserRecord | null>(null)
const text = ref({} as Record<TextKey, string>)
const times = ref({} as Record<TimeKey, Date | null>)
const flags = ref({} as Record<FlagKey, boolean>)
const openedTimes = {} as Record<TimeKey, number | undefined>
const pin = ref('')
const busy = ref(false)
const error = ref('')

userService.record(props.userId).then((record) => {
  for (const { key } of TEXT_FIELDS) text.value[key] = record[key] ?? ''
  for (const { key } of FLAG_FIELDS) flags.value[key] = record[key]
  for (const { key } of TIME_FIELDS) {
    const value = record[key]
    times.value[key] = toWallDate(value ? new Date(value) : null)
    openedTimes[key] = times.value[key]?.getTime()
  }
  original.value = record
}).catch((reason) => { error.value = reason instanceof Error ? reason.message : 'Couldn’t load the user.' })

/** Only what differs, so saving never overwrites what wasn't touched. */
const changes = computed(() => {
  const result: UserRecordChanges = {}
  const before = original.value
  if (!before) return result
  for (const { key } of TEXT_FIELDS) {
    const value = text.value[key].trim()
    if (value !== (before[key] ?? '')) result[key] = value
  }
  for (const { key } of FLAG_FIELDS) if (flags.value[key] !== before[key]) result[key] = flags.value[key]
  // The pickers drop seconds, so compare with what they were given rather than with the stored instants.
  for (const { key } of TIME_FIELDS) {
    if (times.value[key]?.getTime() !== openedTimes[key]) result[key] = fromWallDate(times.value[key])?.toISOString() ?? ''
  }
  if (pin.value) result.pin = pin.value
  return result
})

async function save() {
  if (busy.value || !Object.keys(changes.value).length) return
  busy.value = true
  error.value = ''
  try {
    emit('saved', await userService.updateRecord(props.userId, changes.value))
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save the user.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :visible="true" modal header="Edit user" :style="{ width: '36rem', maxWidth: 'calc(100vw - 2rem)' }" @update:visible="emit('close')">
    <form v-if="original" class="grid grid-cols-2 gap-4 max-[560px]:grid-cols-1" @submit.prevent="save">
      <label class="col-span-full grid gap-1 text-sm font-semibold">User ID<InputText :model-value="userId" readonly class="font-mono" /></label>
      <label v-for="field in TEXT_FIELDS" :key="field.key" class="grid gap-1 text-sm font-semibold" :class="{ 'col-span-full': 'wide' in field }">{{ field.label }}<InputText v-model="text[field.key]" :maxlength="field.max" autocomplete="off" /></label>
      <label v-for="field in TIME_FIELDS" :key="field.key" class="grid gap-1 text-sm font-semibold">{{ field.label }}<DatePicker v-model="times[field.key]" show-time hour-format="12" show-button-bar /></label>
      <label class="col-span-full grid gap-1 text-sm font-semibold">New PIN
        <InputText v-model="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Leave blank to keep the current PIN" />
        <span class="font-normal text-[#7d8698] dark:text-[#818a9b]">6 digits. Signs the user out; it doesn’t expire unless you set “PIN expires”.</span>
      </label>
      <label v-for="field in FLAG_FIELDS" :key="field.key" class="col-span-full flex items-center gap-2 text-sm font-semibold"><Checkbox v-model="flags[field.key]" binary :disabled="field.key === 'archived' && isSelf" />{{ field.label }}</label>
      <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
    </form>
    <Message v-if="error" severity="error" :closable="false" class="mt-4">{{ error }}</Message>
    <template #footer><Button label="Cancel" severity="secondary" text :disabled="busy" @click="emit('close')" /><Button label="Save" :loading="busy" :disabled="!Object.keys(changes).length" @click="save" /></template>
  </Dialog>
</template>
