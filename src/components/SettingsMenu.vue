<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { hasAdminRole, hasDispatcherRole } from '../constants/roles'
import { loadSession } from '../session'

const roles = ref<readonly string[]>([])
const items = computed(() => {
  const admin = hasAdminRole(roles.value)
  return [
    { to: '/settings', label: 'General', shown: true },
    { to: '/settings/user-types', label: 'User Types', shown: admin },
    { to: '/settings/item-names', label: 'Item Names', shown: true },
    { to: '/settings/quickbooks', label: 'QuickBooks', shown: admin },
  ].filter((item) => item.shown)
})
onMounted(async () => {
  roles.value = await loadSession().then((session) => session.roles).catch(() => [])
})
</script>

<template>
  <nav v-if="hasDispatcherRole(roles)" class="mb-6 flex gap-1 border-b border-[#e4e7ee] dark:border-[#272e3f]" aria-label="Settings">
    <RouterLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-[#667085] dark:text-[#7f889d]"
      exact-active-class="!border-b-[#5962d8] !text-[#5962d8] dark:!text-[#979de7]"
    >{{ item.label }}</RouterLink>
  </nav>
</template>
