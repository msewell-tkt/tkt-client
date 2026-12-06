<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProgressSpinner from 'primevue/progressspinner'
import AppHeader from '../components/AppHeader.vue'
import OpenJobsAging from '../components/reports/OpenJobsAging.vue'
import ReadyToBill from '../components/reports/ReadyToBill.vue'
import { RoleEnum } from '../constants/roles'
import { loadSession } from '../session'

const OFFICE = [RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.DISPATCHER]

/**
 * The reports, in tab order, each with the roles that may see it (the API checks too). Add one here and it gets a
 * tab and a `?report=` link.
 */
const REPORTS = [
  { key: 'aging', label: 'Open jobs aging', icon: 'pi-hourglass', component: OpenJobsAging, roles: [...OFFICE, RoleEnum.PROPERTY_MANAGER] },
  { key: 'ready', label: 'Ready to Bill', icon: 'pi-dollar', component: ReadyToBill, roles: OFFICE },
]

const route = useRoute()
const router = useRouter()
/** Null until the session says who is looking. */
const roles = ref<string[] | null>(null)
onMounted(() => {
  void loadSession().then((session) => { roles.value = session.roles }).catch(() => { roles.value = [] })
})

const reports = computed(() => REPORTS.filter((report) => report.roles.some((role) => roles.value?.includes(role))))
const current = computed(() => reports.value.find((report) => report.key === route.query.report) ?? reports.value[0])

function show(key: string) {
  void router.replace({ query: { ...route.query, report: key } })
}
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016]">
    <AppHeader />

    <main class="mx-auto w-[min(1500px,calc(100%-2rem))] py-[clamp(1.5rem,4vw,3rem)] max-[560px]:w-[calc(100%-1.25rem)]">
      <section class="mb-6">
        <p class="mb-[.45rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Operations</p>
        <h1 class="m-0 text-[clamp(2rem,4vw,3rem)] leading-none tracking-[-.05em]">Reports</h1>
      </section>

      <div v-if="roles === null" class="grid min-h-64 place-items-center" role="status" aria-label="Loading reports"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" /></div>

      <template v-else-if="current">
        <nav class="mb-5 flex gap-1 overflow-x-auto border-b border-[#e2e6ef] dark:border-[#242d42]" aria-label="Reports">
          <button v-for="report in reports" :key="report.key" type="button" :class="['-mb-px flex cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-3.5 py-2.5 font-[inherit] text-[.88rem] font-bold whitespace-nowrap', current.key === report.key ? 'border-[#5962d8] dark:border-[#979de7] text-[#293246] dark:text-[#b6c0d4]' : 'border-transparent text-[#80899a] dark:text-[#7e8799] hover:text-[#3b4252]']" :aria-current="current.key === report.key ? 'page' : undefined" @click="show(report.key)">
            <i :class="['pi text-xs', report.icon]" aria-hidden="true" />{{ report.label }}
          </button>
        </nav>

        <component :is="current.component" :key="current.key" />
      </template>

      <p v-else class="text-[#717b8f] dark:text-[#8c94a5]">There are no reports for your role.</p>
    </main>
  </div>
</template>
