<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'
import { timeZoneOptions } from '../utils/timeZone'

const props = defineProps<{ modelValue: string; inputId?: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const options = computed(() => timeZoneOptions(props.modelValue))
</script>

<template>
  <Select
    :model-value="modelValue"
    :options="options"
    :input-id="inputId"
    :disabled="disabled"
    filter
    fluid
    placeholder="Choose a time zone"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
