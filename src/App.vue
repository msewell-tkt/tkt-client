<template>
  <RouterView />
  <ConsentPrompt />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'
import ConsentPrompt from './components/ConsentPrompt.vue'
</script>
