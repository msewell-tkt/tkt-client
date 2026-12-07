<template>
  <Dialog
    :visible="open"
    modal
    :closable="false"
    :close-on-escape="false"
    header="Before you continue"
    :style="{ width: '34rem', maxWidth: 'calc(100vw - 2rem)' }"
  >
    <p class="mt-0 mb-4 text-sm leading-6 text-[#667085] dark:text-[#7f889d]">Please review the terms and tell us whether you’d like text messages from Turnkey Tracker.</p>
    <Message v-if="error" severity="error" :closable="false" class="mb-4">{{ error }}</Message>
    <form id="consent-form" class="grid gap-4" @submit.prevent="save">
      <div class="grid gap-2">
        <label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="consent-phone">Mobile phone number <span class="font-normal text-[#8a93a5] dark:text-[#717c91]">{{ smsTransactional ? '(required for text messages)' : '(optional)' }}</span></label>
        <InputText id="consent-phone" v-model.trim="phone" type="tel" maxlength="15" autocomplete="tel" placeholder="(555) 000-0000" :required="smsTransactional" fluid />
      </div>
      <SmsConsent v-model:sms-transactional="smsTransactional" v-model:terms-accepted="termsAccepted" />
    </form>
    <template #footer>
      <Button type="submit" form="consent-form" label="Continue" icon="pi pi-arrow-right" icon-pos="right" :loading="saving" :disabled="!termsAccepted" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import SmsConsent from './SmsConsent.vue'
import { auth } from '../auth'
import { profileService } from '../services/ProfileService'

/**
 * Blocks the app after sign-in until the user has accepted the terms and answered the text message question. It is for
 * accounts that never saw the registration form (added by an admin, or from before consent was asked). Once accepted,
 * localStorage remembers it per user, so this browser does not ask that person again.
 */
const ACCEPTED_KEY_PREFIX = 'tkt-consent-accepted-'
let userId = ''

function acceptedHere(): boolean {
  try {
    return localStorage.getItem(ACCEPTED_KEY_PREFIX + userId) !== null
  } catch {
    return false
  }
}

function rememberAccepted() {
  try {
    localStorage.setItem(ACCEPTED_KEY_PREFIX + userId, 'true')
  } catch {
    // Storage can be unavailable (private mode); the server's record still applies.
  }
}

const open = ref(false)
const phone = ref('')
const smsTransactional = ref(false)
const termsAccepted = ref(false)
const saving = ref(false)
const error = ref('')

async function check() {
  open.value = false
  if (!auth.isAuthenticated.value) return
  try {
    const profile = await profileService.load()
    userId = profile.id
    if (profile.termsAcceptedAt) return rememberAccepted()
    if (acceptedHere()) return
    phone.value = profile.phone ?? ''
    smsTransactional.value = false
    termsAccepted.value = false
    open.value = true
  } catch {
    // Without the profile there is nothing to ask; the next sign-in asks again.
  }
}

async function save() {
  if (saving.value || !termsAccepted.value) return
  saving.value = true
  error.value = ''
  try {
    await profileService.saveConsent({ termsAccepted: true, smsTransactional: smsTransactional.value, phone: phone.value || undefined })
    rememberAccepted()
    open.value = false
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save your choices.'
  } finally {
    saving.value = false
  }
}

watch(() => auth.isAuthenticated.value, () => void check(), { immediate: true })
</script>
