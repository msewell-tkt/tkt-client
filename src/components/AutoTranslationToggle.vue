<script setup lang="ts">
import ToggleSwitch from 'primevue/toggleswitch'

/** Whether what is being typed, in English or Spanish, is translated after saving. */
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#5b6476] dark:text-[#8c95a6]"><ToggleSwitch v-model="on" /> Auto translation</label>
</template>
