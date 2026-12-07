<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { hasAdminRole } from '../constants/roles'
import { loadSession } from '../session'

const admin = ref(false)
onMounted(async () => {
  admin.value = await loadSession().then((session) => hasAdminRole(session.roles)).catch(() => false)
})
</script>

<template>
  <nav v-if="admin" class="mb-6 flex gap-1 border-b border-[#e4e7ee] dark:border-[#272e3f]" aria-label="Settings">
    <RouterLink
      v-for="item in [{ to: '/settings', label: 'General' }, { to: '/settings/user-types', label: 'User Types' }, { to: '/settings/quickbooks', label: 'QuickBooks' }]"
      :key="item.to"
      :to="item.to"
      class="border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-[#667085] dark:text-[#7f889d]"
      exact-active-class="!border-b-[#5962d8] !text-[#5962d8] dark:!text-[#979de7]"
    >{{ item.label }}</RouterLink>
  </nav>
</template>
