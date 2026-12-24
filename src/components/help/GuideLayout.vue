<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import { auth } from '../../auth'
import type { GuideSection } from './guide'

/**
 * The layout every reference guide on the Help page shares: a topic list on the left and the chosen topic on the right.
 * Each topic's content is the slot named after its id.
 */
const props = defineProps<{
  /** Small label above each topic title, e.g. "Jobs". */
  eyebrow: string
  sections: GuideSection[]
  /** The page the guide is about, and the button label that opens it. Left out when there is no single page. */
  to?: string
  action?: string
}>()

/** Visitors reading the public help can't open the app's pages. */
const signedIn = auth.isAuthenticated

const active = ref(props.sections[0]?.id ?? '')
const activeIndex = computed(() => props.sections.findIndex((section) => section.id === active.value))
const activeSection = computed(() => props.sections[activeIndex.value])
const nextSection = computed(() => props.sections[activeIndex.value + 1])

function go(offset: number) {
  const next = props.sections[activeIndex.value + offset]
  if (next) active.value = next.id
}
</script>

<template>
  <div class="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-5 max-[860px]:grid-cols-1">
    <nav class="grid gap-2 min-[861px]:sticky min-[861px]:top-[88px]" :aria-label="`${eyebrow} topics`">
      <button
        v-for="section in sections"
        :key="section.id"
        type="button"
        :aria-current="active === section.id ? 'true' : undefined"
        :class="[
          'flex w-full items-center gap-3 rounded-xl border bg-white dark:bg-[#161b26] px-4 py-3 text-left text-inherit',
          active === section.id ? 'border-[#5962d8] dark:border-[#979de7] shadow-[0_8px_24px_rgba(89,98,216,.12)]' : 'border-[#e3e7ef] dark:border-[#252e41] hover:border-[#c9cdf3]',
        ]"
        @click="active = section.id"
      >
        <span :class="['grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm', active === section.id ? 'bg-[#5962d8] dark:bg-[#40468d] text-white' : 'bg-[#f0f2f7] dark:bg-[#111318] text-[#667085] dark:text-[#7f889d]']"><i :class="['pi', section.icon]" /></span>
        <strong class="text-[.9rem] text-[#293246] dark:text-[#b6c0d4]">{{ section.title }}</strong>
      </button>
    </nav>

    <article v-if="activeSection" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
      <header class="flex items-start justify-between gap-4 border-b border-[#e8ebf1] dark:border-[#272f3f] px-6 py-5 max-[520px]:px-4">
        <div class="flex items-center gap-3">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eceeff] dark:bg-[#070a1e] text-[#5962d8] dark:text-[#979de7]"><i :class="['pi', activeSection.icon]" /></span>
          <div>
            <p class="m-0 text-[.7rem] font-extrabold tracking-[.1em] text-[#6972ea] dark:text-[#a6abf2] uppercase">{{ eyebrow }}</p>
            <h2 class="m-0 text-xl tracking-[-.03em]">{{ activeSection.title }}</h2>
          </div>
        </div>
        <RouterLink v-if="to && signedIn" :to="to" class="shrink-0"><Button :label="action" icon="pi pi-arrow-right" icon-pos="right" size="small" outlined /></RouterLink>
      </header>

      <div class="help-body px-6 py-6 text-[.92rem] leading-7 text-[#4e586d] dark:text-[#949eb2] max-[520px]:px-4">
        <slot :name="active" />
      </div>

      <footer v-if="sections.length > 1" class="flex items-center justify-between gap-3 border-t border-[#e8ebf1] dark:border-[#272f3f] px-6 py-4 max-[520px]:px-4">
        <Button label="Back" icon="pi pi-arrow-left" severity="secondary" text :disabled="activeIndex === 0" @click="go(-1)" />
        <Button v-if="nextSection" :label="`Next: ${nextSection.title}`" icon="pi pi-arrow-right" icon-pos="right" text @click="go(1)" />
      </footer>
    </article>
  </div>
</template>
