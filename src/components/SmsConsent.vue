<template>
  <div class="col-span-full grid gap-3">
    <label
      for="sms-transactional"
      :class="['flex cursor-pointer items-start gap-3 rounded-lg border bg-white dark:bg-[#161b26] p-4', smsTransactional ? 'border-[#5962d8] dark:border-[#979de7]' : 'border-[#d5dae6] dark:border-[#262e40]']"
    >
      <Checkbox v-model="smsTransactional" binary input-id="sms-transactional" class="mt-[.15rem] shrink-0" />
      <span class="grid gap-1">
        <strong class="text-[.95rem] text-[#1f2937] dark:text-[#c4cede]">I agree to receive text messages from Turnkey Tracker</strong>
        <span class="text-sm leading-6 text-[#697386] dark:text-[#7e879a]">
          At the number above: two-factor authentication codes, job assignments, schedule changes, appointment reminders and account alerts.
          Message frequency varies.
        </span>
      </span>
    </label>

    <label for="terms-accepted" class="flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#4b5563] dark:text-[#9da7b5]">
      <Checkbox v-model="termsAccepted" binary input-id="terms-accepted" class="mt-[.2rem] shrink-0" />
      <span>I have read and agree to the <a :href="TERMS_URL" target="_blank" rel="noopener" class="font-semibold text-[#2f3a8f] dark:text-[#4856c3] underline">Terms of Service</a> and <a :href="PRIVACY_URL" target="_blank" rel="noopener" class="font-semibold text-[#2f3a8f] dark:text-[#4856c3] underline">Privacy Policy</a>.</span>
    </label>

    <div class="grid gap-2 rounded-lg border border-[#e2e6ef] dark:border-[#242d42] bg-[#f6f7fb] dark:bg-[#0e0f16] p-4 text-[.8rem] leading-5 text-[#697386] dark:text-[#7e879a]">
      <p class="m-0"><strong class="text-[#374151] dark:text-[#adb7c7]">Msg &amp; data rates may apply.</strong> Message frequency varies. You are not required to consent to text messages as a condition of using Turnkey Tracker.</p>
      <p class="m-0">Reply <strong class="text-[#374151] dark:text-[#adb7c7]">STOP</strong> to opt out of any or all messages at any time. Reply <strong class="text-[#374151] dark:text-[#adb7c7]">HELP</strong> for help or contact us at <a :href="`mailto:${SUPPORT_EMAIL}`" class="text-[#2f3a8f] dark:text-[#4856c3] underline">{{ SUPPORT_EMAIL }}</a>.</p>
      <p class="m-0">For more information, see our <a :href="TERMS_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] dark:text-[#4856c3] underline">Terms of Service</a> and <a :href="PRIVACY_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] dark:text-[#4856c3] underline">Privacy Policy</a>.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import Checkbox from 'primevue/checkbox'
import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '../constants/legal'

/** Agreement to receive transactional text messages (optional). */
const smsTransactional = defineModel<boolean>('smsTransactional', { default: false })
/** Agreement to the Terms of Service and Privacy Policy (required to register). */
const termsAccepted = defineModel<boolean>('termsAccepted', { default: false })
</script>
