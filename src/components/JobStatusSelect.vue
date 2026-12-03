<script setup lang="ts">
import Select from 'primevue/select'
import { jobStatusTextStyle } from '../constants/jobStatus'

/**
 * A select of job statuses that writes each option, and the chosen value, in its status colour. Options that are not
 * statuses (such as "All statuses") show in grey. Other attributes (class, aria-label, disabled…) go to the Select.
 */
defineProps<{ options: readonly string[]; placeholder?: string }>()
const model = defineModel<string | null>()
</script>

<template>
  <Select v-model="model" :options="[...options]" :placeholder="placeholder">
    <template #value="{ value, placeholder: shown }">
      <span v-if="value" class="font-semibold" :style="jobStatusTextStyle(value)">{{ value }}</span>
      <span v-else>{{ shown }}</span>
    </template>
    <template #option="{ option }">
      <span class="font-semibold" :style="jobStatusTextStyle(option)">{{ option }}</span>
    </template>
  </Select>
</template>
