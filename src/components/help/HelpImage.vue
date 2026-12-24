<script setup lang="ts">
import { computed } from 'vue'

/** Every picture in src/assets/help, by file name without its extension. They show made-up sample data. */
const files = import.meta.glob<string>('../../assets/help/*.webp', { eager: true, query: '?url', import: 'default' })

const props = defineProps<{
  /** File name in src/assets/help, without `.webp`. */
  name: string
  /** What the picture shows, for screen readers. */
  alt: string
  caption: string
  /** The picture's own size in pixels, so the page doesn't jump while it loads. */
  width: number
  height: number
  /** For dialogs and other narrow pictures, which would look oversized at full width. */
  narrow?: boolean
}>()

const src = computed(() => files[`../../assets/help/${props.name}.webp`])
</script>

<template>
  <figure v-if="src" :class="['mx-0 mt-2 mb-5', narrow ? 'max-w-[420px]' : '']">
    <a :href="src" target="_blank" rel="noopener" :aria-label="`Open larger picture: ${caption}`" class="block overflow-hidden rounded-xl border border-[#dfe3ec] shadow-[0_8px_24px_rgba(30,41,75,.08)] dark:border-[#2b354a]">
      <img :src="src" :alt="alt" :width="width" :height="height" loading="lazy" class="block h-auto w-full" />
    </a>
    <figcaption class="mt-2 text-[.8rem] leading-5 text-[#7d8698] dark:text-[#818a9b]">{{ caption }}</figcaption>
  </figure>
</template>
