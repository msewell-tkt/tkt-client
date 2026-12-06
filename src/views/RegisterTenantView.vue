<template>
  <main class="grid min-h-screen grid-cols-1 bg-white dark:bg-[#161b26] min-[861px]:grid-cols-[minmax(380px,.9fr)_minmax(520px,1.1fr)]">
    <section class="relative hidden flex-col justify-center overflow-hidden bg-[radial-gradient(circle_at_10%_10%,#5b63d3_0,transparent_38%),linear-gradient(145deg,#10172b,#19244a_62%,#252e68)] p-[clamp(3rem,7vw,7rem)] text-white after:absolute after:right-[-10rem] after:bottom-[-12rem] after:h-[32rem] after:w-[32rem] after:rounded-full after:border after:border-white/12 after:content-[''] after:shadow-[0_0_0_5rem_rgba(255,255,255,.025),0_0_0_10rem_rgba(255,255,255,.02)] min-[861px]:flex">
      <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="mb-7 h-11 w-11 object-contain" />
      <p class="mb-[.65rem] text-xs font-extrabold tracking-[.12em] text-[#aeb5ff] dark:text-[#000fb2] uppercase">Turnkey Tracker</p>
      <h1 class="m-0 max-w-[580px] text-[clamp(2.7rem,5vw,5rem)] leading-[.98] tracking-[-.055em]">Set up your workspace.</h1>
      <p class="my-7 mb-10 max-w-[520px] text-[1.08rem] leading-7 text-[#c7cee8] dark:text-[#34447f]">
        Create a workspace for your company, then invite your team to manage properties and work orders together.
      </p>
      <div class="grid gap-4 text-[.92rem] text-[#e5e9f8] dark:text-[#263b8d] [&_i]:mr-[.7rem] [&_i]:text-[#8de1ce]">
        <span><i class="pi pi-check-circle" /> You become the workspace administrator</span>
        <span><i class="pi pi-check-circle" /> Invite your team by email</span>
        <span><i class="pi pi-check-circle" /> Sign in with a one-time PIN, no password</span>
      </div>
    </section>

    <section class="grid min-h-screen place-items-center bg-linear-to-br from-[#fafbfe] to-[#f1f3f9] p-4 min-[581px]:p-8 min-[861px]:min-h-0">
      <Card class="w-full max-w-[540px] rounded-[1.25rem] border border-[#e6e9f2] dark:border-[#232b43] shadow-[0_25px_70px_rgba(21,30,59,.1)] [&_.p-card-body]:p-[clamp(1.5rem,4vw,2.6rem)]">
        <template #content>
          <div class="mb-8 flex items-center gap-[.8rem] min-[861px]:hidden">
            <img src="https://static.turnkeytracker.com/images/logo.png" alt="" class="h-[2.2rem] w-[2.2rem] object-contain" />
            <strong>Turnkey Tracker</strong>
          </div>

          <template v-if="sent">
            <p class="mb-[.65rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Almost there</p>
            <h2 class="m-0 text-[1.8rem] tracking-[-.035em]">Check your email</h2>
            <p class="mt-[.7rem] mb-6 leading-6 text-[#697386] dark:text-[#7e879a]">We sent a confirmation link to <strong>{{ form.email }}</strong>. Open it to create <strong>{{ form.tenantName }}</strong> and finish setting up your account. The link works for 24 hours.</p>
            <div class="flex flex-wrap justify-between gap-2">
              <Button type="button" label="Use a different email" severity="secondary" variant="text" size="small" @click="sent = false" />
              <Button type="button" label="Resend email" severity="secondary" variant="text" size="small" :loading="loading" @click="submit" />
            </div>
            <Message v-if="error" severity="error" :closable="false" class="mt-4">{{ error }}</Message>
          </template>

          <template v-else>
            <p class="mb-[.65rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Get started</p>
            <h2 class="m-0 text-[1.8rem] tracking-[-.035em]">Create your workspace</h2>
            <p class="mt-[.7rem] mb-[1.8rem] leading-6 text-[#697386] dark:text-[#7e879a]">Tell us about your company and you. We’ll email you a link to confirm your address.</p>

            <Message v-if="error" severity="error" :closable="false" class="mb-5">{{ error }}</Message>

            <form class="grid grid-cols-2 gap-4 max-[560px]:grid-cols-1" @submit.prevent="submit">
              <div class="col-span-full grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="tenant-name">Workspace name</label><InputText id="tenant-name" v-model.trim="form.tenantName" maxlength="45" placeholder="Acme Property Services" autocomplete="organization" required fluid /></div>
              <div class="grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="first-name">First name</label><InputText id="first-name" v-model.trim="form.firstName" maxlength="45" autocomplete="given-name" required fluid /></div>
              <div class="grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="last-name">Last name</label><InputText id="last-name" v-model.trim="form.lastName" maxlength="45" autocomplete="family-name" required fluid /></div>
              <div class="col-span-full grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="email">Email address</label><InputText id="email" v-model.trim="form.email" type="email" maxlength="128" placeholder="you@company.com" autocomplete="email" required fluid /></div>
              <div class="col-span-full grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="phone">Mobile phone number <span class="font-normal text-[#8a93a5] dark:text-[#717c91]">{{ form.smsTransactional ? '(required for text messages)' : '(optional)' }}</span></label><InputText id="phone" v-model.trim="form.phone" type="tel" maxlength="15" autocomplete="tel" :required="form.smsTransactional" placeholder="(555) 000-0000" fluid /></div>
              <div class="col-span-full grid gap-2"><label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="time-zone">Time zone <span class="font-normal text-[#8a93a5] dark:text-[#717c91]">(shown everywhere in your workspace)</span></label><TimeZoneSelect v-model="form.timeZone" input-id="time-zone" /></div>
              <div class="col-span-full grid gap-2">
                <label class="text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]" for="tenant-logo">Logo <span class="font-normal text-[#8a93a5] dark:text-[#717c91]">(optional)</span></label>
                <div class="flex items-center gap-4">
                  <div class="grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-[#d5dae6] dark:border-[#262e40] bg-[#f6f7fb] dark:bg-[#0e0f16] text-[#8a93a5] dark:text-[#717c91]">
                    <img v-if="logoPreview" :src="logoPreview" alt="Logo preview" class="h-full w-full object-contain p-2" />
                    <i v-else class="pi pi-image text-xl" />
                  </div>
                  <div class="grid gap-1">
                    <input id="tenant-logo" ref="logoInput" type="file" :accept="LOGO_TYPES.join(',')" class="hidden" @change="chooseLogo">
                    <div class="flex gap-2">
                      <Button type="button" :label="logo ? 'Replace logo' : 'Upload logo'" icon="pi pi-upload" severity="secondary" outlined size="small" @click="logoInput?.click()" />
                      <Button v-if="logo" type="button" label="Remove" icon="pi pi-trash" severity="danger" text size="small" @click="clearLogo" />
                    </div>
                    <small class="text-[#8a93a5] dark:text-[#717c91]">PNG, JPEG, GIF or WebP, up to {{ MAX_LOGO_BYTES / 1024 }} KB.</small>
                    <small v-if="logoError" class="text-red-600">{{ logoError }}</small>
                  </div>
                </div>
              </div>
              <SmsConsent v-model:sms-transactional="form.smsTransactional" v-model:terms-accepted="form.termsAccepted" />
              <Button type="submit" label="Email me a confirmation link" icon="pi pi-arrow-right" icon-pos="right" :loading="loading" :disabled="!form.termsAccepted" class="col-span-full" fluid />
            </form>

            <p class="mt-6 mb-0 text-center text-sm text-[#697386] dark:text-[#7e879a]">Already have a workspace? <RouterLink class="font-semibold text-[#5962d8] dark:text-[#979de7] hover:underline" :to="{ name: 'login' }">Sign in</RouterLink></p>
          </template>
        </template>
      </Card>
    </section>
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import SmsConsent from '../components/SmsConsent.vue'
import TimeZoneSelect from '../components/TimeZoneSelect.vue'
import { LOGO_TYPES, MAX_LOGO_BYTES } from '../services/TenantService'
import { tenantRegistrationService } from '../services/TenantRegistrationService'
import { browserTimeZone } from '../utils/timeZone'

const form = ref({ tenantName: '', firstName: '', lastName: '', email: '', phone: '', smsTransactional: false, termsAccepted: false, timeZone: browserTimeZone() })
const loading = ref(false)
const error = ref('')
const sent = ref(false)

const logoInput = ref<HTMLInputElement | null>(null)
const logo = ref<File | null>(null)
const logoPreview = ref('')
const logoError = ref('')

function clearLogo() {
  if (logoPreview.value) URL.revokeObjectURL(logoPreview.value)
  logo.value = null
  logoPreview.value = ''
  logoError.value = ''
}

function chooseLogo(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!LOGO_TYPES.includes(file.type)) { logoError.value = 'The logo must be a PNG, JPEG, GIF or WebP image.'; return }
  if (file.size > MAX_LOGO_BYTES) { logoError.value = `The logo must be at most ${MAX_LOGO_BYTES / 1024} KB.`; return }
  clearLogo()
  logo.value = file
  logoPreview.value = URL.createObjectURL(file)
}

onBeforeUnmount(clearLogo)

async function submit() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    await tenantRegistrationService.register(form.value, logo.value)
    sent.value = true
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to start your registration.'
  } finally {
    loading.value = false
  }
}
</script>
