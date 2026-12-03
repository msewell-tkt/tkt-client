<template>
  <div class="col-span-full grid gap-3">
    <label
      for="sms-transactional"
      :class="['flex cursor-pointer items-start gap-3 rounded-lg border bg-white p-4', smsTransactional ? 'border-[#5962d8]' : 'border-[#d5dae6]']"
    >
      <Checkbox v-model="smsTransactional" binary input-id="sms-transactional" class="mt-[.15rem] shrink-0" />
      <span class="grid gap-1">
        <strong class="text-[.95rem] text-[#1f2937]">Transactional Messages</strong>
        <span class="text-sm leading-6 text-[#697386]">
          Two factor authentication, text message alerts about your work: job assignments, schedule changes, appointment reminders and account alerts.
          Frequency depends on your activity.
        </span>
      </span>
    </label>

    <label for="terms-accepted" class="flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#4b5563]">
      <Checkbox v-model="termsAccepted" binary input-id="terms-accepted" class="mt-[.2rem] shrink-0" />
      <span>I have read and agree to the <a :href="TERMS_URL" target="_blank" rel="noopener" class="font-semibold text-[#2f3a8f] underline">Terms of Service</a> and <a :href="PRIVACY_URL" target="_blank" rel="noopener" class="font-semibold text-[#2f3a8f] underline">Privacy Policy</a>.</span>
    </label>

    <div class="grid gap-2 rounded-lg border border-[#e2e6ef] bg-[#f6f7fb] p-4 text-[.8rem] leading-5 text-[#697386]">
      <p class="m-0"><strong class="text-[#374151]">Msg &amp; data rates may apply.</strong> Message frequency varies by subscription type. You are not required to consent to text messages as a condition of using Turnkey Tracker.</p>
      <p class="m-0">Reply <strong class="text-[#374151]">STOP</strong> to opt out of any or all messages at any time. Reply <strong class="text-[#374151]">HELP</strong> for help or contact us at <a :href="`mailto:${SUPPORT_EMAIL}`" class="text-[#2f3a8f] underline">{{ SUPPORT_EMAIL }}</a>.</p>
      <p class="m-0">For more information, see our <a :href="TERMS_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] underline">Terms of Service</a> and <a :href="PRIVACY_URL" target="_blank" rel="noopener" class="text-[#2f3a8f] underline">Privacy Policy</a>.</p>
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
