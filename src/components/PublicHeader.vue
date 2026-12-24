<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import Button from 'primevue/button'

/** The top bar for visitors who aren't signed in. It makes no API calls, which would send them to the sign-in page. */
const route = useRoute()
</script>

<template>
  <header class="sticky top-0 z-10 flex h-[68px] items-center justify-between gap-3 border-b border-[#e4e7ee] bg-white px-[clamp(1rem,4vw,3.5rem)] dark:border-[#272e3f] dark:bg-[#161b26]">
    <div class="flex items-center gap-3 font-extrabold tracking-[-.02em]">
      <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="block h-8 w-auto object-contain" />
      <span>Turnkey Tracker</span>
    </div>
    <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }"><Button label="Sign in" icon="pi pi-sign-in" severity="secondary" text /></RouterLink>
  </header>
</template>
