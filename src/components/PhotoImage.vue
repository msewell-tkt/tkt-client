<script setup lang="ts">
import { ref, watch } from 'vue'

/**
 * An uploaded photo. Until the browser has downloaded and decoded it (which takes seconds for a very large photo) the
 * box says it is loading, rather than showing the dark card behind it as if the photo were black.
 */
const props = withDefaults(defineProps<{ src: string; alt: string; fit?: 'cover' | 'contain' }>(), { fit: 'cover' })

/**
 * Chrome does not decode a photo this big ahead of time: `decode()` answers at once and the photo appears seconds later,
 * without any event. The loading text then stays behind the photo, which covers it when it appears.
 */
const MAX_DECODED_AHEAD_PIXELS = 24_000_000

const state = ref<'loading' | 'ready' | 'failed'>('loading')

watch(() => props.src, () => { state.value = 'loading' })

async function onLoad(event: Event) {
  const image = event.target as HTMLImageElement
  if (image.naturalWidth * image.naturalHeight > MAX_DECODED_AHEAD_PIXELS) return
  const src = props.src
  // `load` only means the bytes arrived. If decoding ahead of time is refused, the browser may still paint the photo.
  await image.decode?.().catch(() => undefined)
  if (src === props.src) state.value = 'ready'
}
</script>

<template>
  <div class="relative overflow-hidden bg-[#eef1f6] dark:bg-[#232b3b]">
    <div v-if="state !== 'ready'" class="absolute inset-0 grid place-items-center text-xs text-[#667085] dark:text-[#a3acbd]">
      <span v-if="state === 'loading'" class="flex items-center gap-2"><i class="pi pi-spin pi-spinner" />Loading photo…</span>
      <span v-else class="flex items-center gap-2"><i class="pi pi-image" />Photo couldn’t be loaded</span>
    </div>
    <img v-if="state !== 'failed'" :src="src" :alt="alt" loading="lazy" decoding="async" :class="['relative block h-full w-full', fit === 'contain' ? 'object-contain' : 'object-cover']" @load="onLoad" @error="state = 'failed'">
  </div>
</template>
