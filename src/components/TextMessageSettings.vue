<template>
  <Dialog v-model:visible="open" modal header="Text messages" :style="{ width: '30rem', maxWidth: 'calc(100vw - 2rem)' }">
    <div v-if="loading" class="grid place-items-center py-8"><ProgressSpinner stroke-width="4" class="!h-8 !w-8" aria-label="Loading" /></div>
    <form v-else id="text-message-form" class="grid gap-4" @submit.prevent="save">
      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
      <Message v-if="saved" severity="success" :closable="false">{{ sms ? 'You’ll get text messages for your work.' : 'You’ve opted out of text messages.' }}</Message>
      <label
        for="settings-sms"
        :class="['flex cursor-pointer items-start gap-3 rounded-lg border bg-white dark:bg-[#161b26] p-4', sms ? 'border-[#5962d8] dark:border-[#979de7]' : 'border-[#d5dae6] dark:border-[#262e40]']"
      >
        <Checkbox v-model="sms" binary input-id="settings-sms" class="mt-[.15rem] shrink-0" @update:model-value="saved = false" />
        <span class="grid gap-1">
          <strong class="text-[.95rem] text-[#1f2937] dark:text-[#c4cede]">I agree to receive text messages from Turnkey Tracker</strong>
          <span class="text-sm leading-6 text-[#697386] dark:text-[#7e879a]">At the number below: two-factor authentication codes, job assignments, schedule changes, appointment reminders and account alerts. Message frequency varies. Untick to opt out.</span>
        </span>
      </label>
      <div class="grid gap-2">
        <label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="settings-phone">Mobile phone number <span class="font-normal text-[#8a93a5] dark:text-[#717c91]">{{ sms ? '(required for text messages)' : '(optional)' }}</span></label>
        <InputText id="settings-phone" v-model.trim="phone" type="tel" maxlength="15" autocomplete="tel" placeholder="(555) 000-0000" :required="sms" fluid />
      </div>
      <p class="m-0 text-[.8rem] leading-5 text-[#697386] dark:text-[#7e879a]"><strong class="text-[#374151] dark:text-[#adb7c7]">Msg &amp; data rates may apply.</strong> You can also reply <strong class="text-[#374151] dark:text-[#adb7c7]">STOP</strong> to any message to opt out, or <strong class="text-[#374151] dark:text-[#adb7c7]">HELP</strong> for help, or contact <a :href="`mailto:${SUPPORT_EMAIL}`" class="text-[#2f3a8f] dark:text-[#4856c3] underline">{{ SUPPORT_EMAIL }}</a>. See our <a :href="TERMS_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] dark:text-[#4856c3] underline">Terms of Service</a> and <a :href="PRIVACY_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] dark:text-[#4856c3] underline">Privacy Policy</a>.</p>
    </form>
    <template #footer>
      <Button label="Close" severity="secondary" text :disabled="saving" @click="open = false" />
      <Button type="submit" form="text-message-form" label="Save" :loading="saving" :disabled="loading" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '../constants/legal'
import { profileService } from '../services/ProfileService'

/** Where a user turns their own text messages on or off, and sets the number they go to. */
const open = defineModel<boolean>('open', { default: false })
const loading = ref(false)
const saving = ref(false)
const saved = ref(false)
const error = ref('')
const sms = ref(false)
const phone = ref('')

watch(open, async (visible) => {
  if (!visible) return
  loading.value = true
  saved.value = false
  error.value = ''
  try {
    const profile = await profileService.load()
    sms.value = profile.smsTransactional
    phone.value = profile.phone ?? ''
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to load your settings.'
  } finally {
    loading.value = false
  }
})

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  saved.value = false
  try {
    // The terms were accepted at registration or first login; saving only changes the text message choice.
    await profileService.saveConsent({ termsAccepted: true, smsTransactional: sms.value, phone: phone.value || undefined })
    saved.value = true
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save your choice.'
  } finally {
    saving.value = false
  }
}
</script>
