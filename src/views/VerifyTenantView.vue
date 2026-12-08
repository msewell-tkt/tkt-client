<template>
  <main class="grid min-h-screen place-items-center bg-linear-to-br from-[#fafbfe] to-[#f1f3f9] p-4 min-[581px]:p-8">
    <Card class="w-full max-w-[520px] rounded-[1.25rem] border border-[#e6e9f2] dark:border-[#232b43] shadow-[0_25px_70px_rgba(21,30,59,.1)] [&_.p-card-body]:p-[clamp(1.5rem,4vw,2.6rem)]">
      <template #content>
        <div class="mb-8 flex items-center gap-[.8rem]">
          <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="h-[2.2rem] w-[2.2rem] object-contain" />
          <strong>Turnkey Tracker</strong>
        </div>

        <div v-if="loading" class="grid place-items-center py-10"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" aria-label="Loading registration" /></div>

        <template v-else-if="loadError">
          <h2 class="m-0 text-[1.6rem] tracking-[-.035em]">Link unavailable</h2>
          <Message severity="error" :closable="false" class="mt-5">{{ loadError }}</Message>
        </template>

        <template v-else-if="result">
          <p class="mb-[.65rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">You’re all set</p>
          <h2 class="m-0 text-[1.8rem] tracking-[-.035em]">{{ result.tenantName }} is ready</h2>
          <p v-if="result.existingUser" class="mt-[.7rem] mb-6 leading-6 text-[#697386] dark:text-[#7e879a]">Your existing account is now the administrator of this workspace. Sign in with a PIN to get started, then invite your team from the Users page.</p>
          <p v-else class="mt-[.7rem] mb-6 leading-6 text-[#697386] dark:text-[#7e879a]">We sent a PIN to your phone or to <strong>{{ result.email }}</strong>. Enter it on the sign-in page, then invite your team from the Users page.</p>
          <Button label="Continue to sign in" icon="pi pi-arrow-right" icon-pos="right" :loading="signingOut" fluid @click="goToLogin" />
        </template>

        <template v-else-if="registration">
          <p class="mb-[.65rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Confirm your email</p>
          <img v-if="registration.hasLogo" :src="tenantRegistrationService.logoUrl(token)" :alt="`${registration.tenantName} logo`" class="mb-4 h-16 max-w-[12rem] object-contain object-left" />
          <h2 class="m-0 text-[1.8rem] tracking-[-.035em]">Create {{ registration.tenantName }}</h2>
          <p class="mt-[.7rem] mb-[1.8rem] leading-6 text-[#697386] dark:text-[#7e879a]">Confirming <strong>{{ registration.email }}</strong> creates your workspace and makes you its administrator.<template v-if="registration.existingUser"> You already have an account with this email, so it will be used.</template></p>
          <Message v-if="error" severity="error" :closable="false" class="mb-5">{{ error }}</Message>
          <Button label="Confirm and create workspace" icon="pi pi-check" :loading="submitting" fluid @click="confirm" />
        </template>
      </template>
    </Card>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import { auth } from '../auth'
import { tenantRegistrationService, type TenantRegistrationResult, type TenantRegistrationView } from '../services/TenantRegistrationService'

const route = useRoute()
const router = useRouter()
const token = typeof route.query.token === 'string' ? route.query.token : ''
const registration = ref<TenantRegistrationView | null>(null)
const result = ref<TenantRegistrationResult | null>(null)
const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)
const signingOut = ref(false)
const error = ref('')

onMounted(async () => {
  try {
    if (!token) throw new Error('This link is missing its token. Open the link from your confirmation email.')
    registration.value = await tenantRegistrationService.view(token)
  } catch (reason) {
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load your registration.'
  } finally {
    loading.value = false
  }
})

// Confirming is a deliberate click, not something loading the page does, so mail scanners that open links can't use up the token.
async function confirm() {
  if (submitting.value) return
  submitting.value = true
  error.value = ''
  try {
    result.value = await tenantRegistrationService.verify(token)
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to confirm your email.'
  } finally {
    submitting.value = false
  }
}

// Any session still open here would send the login route straight home, so it is signed out first.
async function goToLogin() {
  const done = result.value
  if (!done || signingOut.value) return
  signingOut.value = true
  // A failed request still drops this page's session, so carry on to sign-in.
  await auth.logout().catch(() => {})
  await router.push({ name: 'login', query: { tenantId: done.tenantId, email: done.email, ...(done.existingUser ? {} : { pinSent: '1' }) } })
}
</script>
