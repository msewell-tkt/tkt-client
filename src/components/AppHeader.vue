<template>
  <header class="sticky top-0 z-10 flex h-[68px] items-center justify-between gap-3 border-b border-[#e4e7ee] dark:border-[#272e3f] bg-white dark:bg-[#161b26]/90 px-[clamp(1rem,4vw,3.5rem)] backdrop-blur-2xl">
    <RouterLink class="flex shrink-0 items-center gap-3 font-extrabold tracking-[-.02em]" to="/">
      <TenantLogo v-if="tenantId" :tenant-id="tenantId" :alt="tenantName" img-class="block h-9 max-h-9 w-auto max-w-[9rem] object-contain">
        <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="block h-8 w-auto object-contain" />
        <span class="max-[520px]:hidden">Turnkey Tracker</span>
      </TenantLogo>
      <template v-else>
        <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="block h-8 w-auto object-contain" />
        <span class="max-[520px]:hidden">Turnkey Tracker</span>
      </template>
    </RouterLink>

    <nav class="mr-auto ml-10 flex self-stretch items-stretch gap-1 max-[800px]:ml-2" aria-label="Primary navigation">
      <RouterLink
        v-for="link in visibleLinks"
        :key="link.to"
        :to="link.to"
        :aria-label="link.label"
        :aria-current="isActive(link.to) ? 'page' : undefined"
        :class="[
          'flex items-center gap-2 border-b-2 px-[.8rem] text-[.88rem] font-semibold max-[800px]:px-[.6rem]',
          isActive(link.to) ? 'border-b-[#5962d8] text-[#5962d8] dark:text-[#979de7]' : 'border-transparent text-[#667085] dark:text-[#7f889d] hover:text-[#313a51]',
        ]"
      >
        <i :class="['pi text-[.85rem] min-[801px]:hidden', link.icon]" />
        <span class="max-[800px]:hidden">{{ link.label }}</span>
      </RouterLink>
    </nav>

    <Select
      v-if="tenants.length > 1"
      :model-value="tenantId"
      :options="tenants"
      option-label="name"
      option-value="id"
      :filter="tenants.length > 8"
      :loading="switching"
      :disabled="switching || signingOut"
      aria-label="Workspace"
      class="w-[13rem] min-w-0 max-[800px]:w-[9rem] max-[520px]:w-[7rem]"
      @update:model-value="switchTenant"
    />
    <Message v-if="switchError" severity="error" closable class="absolute top-[76px] right-4" @close="switchError = ''">{{ switchError }}</Message>

    <InboxBell v-if="inbox" />

    <RouterLink :to="helpLink" class="shrink-0" aria-label="Help for this page">
      <Button icon="pi pi-question-circle" severity="secondary" text rounded aria-label="Help for this page" title="Help" tabindex="-1" />
    </RouterLink>

    <Button
      icon="pi pi-comments"
      severity="secondary"
      text
      rounded
      aria-label="Text message settings"
      class="shrink-0"
      @click="textOpen = true"
    />
    <TextMessageSettings v-model:open="textOpen" />

    <Button
      icon="pi pi-sign-out"
      label="Sign out"
      severity="secondary"
      text
      class="shrink-0 max-[520px]:[&_.p-button-label]:hidden"
      :loading="signingOut"
      @click="signOut"
    />
  </header>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Select from 'primevue/select'
import { auth, type TenantOption } from '../auth'
import { hasDispatcherRole, RoleEnum } from '../constants/roles'
import { tenantSwitchService } from '../services/TenantSwitchService'
import { loadSession } from '../session'
import InboxBell from './InboxBell.vue'
import TenantLogo from './TenantLogo.vue'
import TextMessageSettings from './TextMessageSettings.vue'

const links = [
  { to: '/scheduler', label: 'Scheduler', icon: 'pi-calendar' },
  { to: '/properties', label: 'Properties', icon: 'pi-building' },
  { to: '/jobs', label: 'Jobs', icon: 'pi-briefcase' },
  { to: '/reports', label: 'Reports', icon: 'pi-chart-bar', reports: true },
  { to: '/users', label: 'Users', icon: 'pi-users' },
  { to: '/settings', label: 'Settings', icon: 'pi-cog', dispatcher: true },
  { to: '/tenants', label: 'Tenants', icon: 'pi-sitemap', superAdmin: true },
]

const superAdmin = ref(false)
/** The inbox of field events is for the office: Admin, Super Admin and Dispatcher. */
const inbox = ref(false)
const tenantId = ref('')
const tenantName = ref('')
onMounted(async () => {
  try {
    const session = await loadSession()
    superAdmin.value = session.roles.includes(RoleEnum.SUPER_ADMIN)
    dispatcher.value = hasDispatcherRole(session.roles)
    reports.value = session.roles.some((role) => role === RoleEnum.ADMIN || role === RoleEnum.SUPER_ADMIN || role === RoleEnum.DISPATCHER || role === RoleEnum.PROPERTY_MANAGER)
    inbox.value = session.roles.some((role) => role === RoleEnum.ADMIN || role === RoleEnum.SUPER_ADMIN || role === RoleEnum.DISPATCHER)
    tenantId.value = session.tid
    tenantName.value = session.tenantName
  } catch {
    // The header still works without the session; it just shows the default brand and hides admin links.
  }
})

const tenants = ref<TenantOption[]>([])
const switching = ref(false)
const switchError = ref('')
onMounted(async () => {
  // Without the list there is just no switcher.
  tenants.value = await tenantSwitchService.mine().catch(() => [])
})

async function switchTenant(id: string) {
  if (!id || id === tenantId.value || switching.value) return
  switching.value = true
  switchError.value = ''
  try {
    await tenantSwitchService.switchTo(id)
    // A full load, so nothing of the previous workspace stays on screen and the menu follows the new roles.
    window.location.assign('/')
  } catch (reason) {
    switchError.value = reason instanceof Error ? reason.message : 'Unable to switch workspaces.'
    switching.value = false
  }
}

const dispatcher = ref(false)
/** Reports are for the office, and Property Managers over their own properties (the API checks too). */
const reports = ref(false)
const visibleLinks = computed(() => links.filter((link) => (!link.superAdmin || superAdmin.value) && (!link.dispatcher || dispatcher.value) && (!link.reports || reports.value)))

const route = useRoute()
const router = useRouter()
const signingOut = ref(false)
const textOpen = ref(false)

/** The help guide for the page being viewed; pages without one get the getting-started guide. */
const HELP_GUIDES: Record<string, string> = { '/': 'dashboard', '/scheduler': 'scheduler', '/jobs': 'jobs', '/recurring': 'jobs', '/reports': 'reports', '/users': 'users', '/settings': 'settings' }
const helpLink = computed(() => {
  const section = route.path === '/' ? '/' : `/${route.path.split('/')[1]}`
  const guide = HELP_GUIDES[section]
  return { name: 'help', query: guide ? { guide } : {} }
})

function isActive(path: string) {
  return route.path === path || route.path.startsWith(`${path}/`)
}

async function signOut() {
  signingOut.value = true
  try {
    await auth.logout()
  } finally {
    signingOut.value = false
    await router.replace({ name: 'login', query: { tenantId: auth.lastTenantId() ?? undefined } })
  }
}
</script>
