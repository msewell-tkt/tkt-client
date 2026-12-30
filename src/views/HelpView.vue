<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import DashboardGuide from '../components/help/DashboardGuide.vue'
import HelpImage from '../components/help/HelpImage.vue'
import JobsGuide from '../components/help/JobsGuide.vue'
import MobileGuide from '../components/help/MobileGuide.vue'
import QuickBooksGuide from '../components/help/QuickBooksGuide.vue'
import ReportsGuide from '../components/help/ReportsGuide.vue'
import SchedulerGuide from '../components/help/SchedulerGuide.vue'
import SettingsGuide from '../components/help/SettingsGuide.vue'
import TroubleshootingGuide from '../components/help/TroubleshootingGuide.vue'
import UsersGuide from '../components/help/UsersGuide.vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Tag from 'primevue/tag'
import { auth } from '../auth'
import AppHeader from '../components/AppHeader.vue'
import PublicHeader from '../components/PublicHeader.vue'
import { MOBILE_ROLES, RoleEnum } from '../constants/roles'
import { persistedRef } from '../utils/persistedRef'

type StepId = 'properties' | 'services' | 'users' | 'invite-mobile' | 'invite-web'

interface Step {
  id: StepId
  title: string
  summary: string
  icon: string
  /** Where the step is done in the app. */
  to: string
  action: string
}

const steps: Step[] = [
  { id: 'properties', title: 'Add your properties', summary: 'The sites your team works at.', icon: 'pi-building', to: '/properties', action: 'Go to Properties' },
  { id: 'services', title: 'Set up service items', summary: 'The work types, costs and prices for each property.', icon: 'pi-wrench', to: '/properties', action: 'Go to Properties' },
  { id: 'users', title: 'Set up your users', summary: 'Roles, properties, user types and scheduler colors.', icon: 'pi-users', to: '/users', action: 'Go to Users' },
  { id: 'invite-mobile', title: 'Invite mobile app users', summary: 'Technicians, QA and Property Managers in the field.', icon: 'pi-mobile', to: '/users', action: 'Go to Users' },
  { id: 'invite-web', title: 'Invite web-only users', summary: 'Admins and Dispatchers who work from the office.', icon: 'pi-desktop', to: '/users', action: 'Go to Users' },
]

/** Steps the user has ticked off; kept in this browser so the checklist remembers where they left off. */
const completed = persistedRef<string[]>('onboarding-completed', [])
const active = ref<StepId>(steps.find((step) => !completed.value.includes(step.id))?.id ?? steps[0].id)
const activeIndex = computed(() => steps.findIndex((step) => step.id === active.value))
const activeStep = computed(() => steps[activeIndex.value])
const doneCount = computed(() => steps.filter((step) => completed.value.includes(step.id)).length)
const progress = computed(() => Math.round((doneCount.value / steps.length) * 100))

const WEB_ROLES = [RoleEnum.ADMIN, RoleEnum.DISPATCHER]

/** Which guide is shown, from `?guide=` so other pages can link straight to one. */
const guides = [
  { id: 'start', label: 'Getting started', icon: 'pi-flag', title: 'Getting started', intro: 'Set up your workspace in five steps: properties first, then their service items, then your team.' },
  { id: 'dashboard', label: 'Dashboard', icon: 'pi-home', title: 'The dashboard', intro: 'Your workspace at a glance: summary numbers, recent activity, your access and the top bar.' },
  { id: 'scheduler', label: 'Scheduler', icon: 'pi-calendar', title: 'Using the scheduler', intro: 'Everything the scheduler does: reading the grid, creating work orders, scheduling and moving jobs, notes and more.' },
  { id: 'jobs', label: 'Jobs', icon: 'pi-briefcase', title: 'Using the jobs page', intro: 'Find any job, sort and filter the list, open work orders and change statuses in bulk.' },
  { id: 'reports', label: 'Reports', icon: 'pi-chart-bar', title: 'Reports', intro: 'Open jobs aging and Ready to Bill: what each shows, and how to invoice from Ready to Bill, including with QuickBooks.' },
  { id: 'quickbooks', label: 'QuickBooks', icon: 'pi-dollar', title: 'QuickBooks Online', intro: 'How invoicing through QuickBooks works, how to set it up and how to send jobs.' },
  { id: 'users', label: 'Users', icon: 'pi-users', title: 'Managing users', intro: 'Invite your team, set roles and access and manage who can sign in.' },
  { id: 'settings', label: 'Settings', icon: 'pi-cog', title: 'Settings', intro: 'The workspace time zone, languages, appearance, user types and your own text message settings.' },
  { id: 'mobile', label: 'Mobile app', icon: 'pi-mobile', title: 'Using the mobile app', intro: 'For Technicians, QA and Property Managers: signing in, working jobs, messages and working without service.' },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: 'pi-wrench', title: 'Troubleshooting', intro: 'Quick fixes for sign-in problems, missing jobs and permission errors.' },
] as const
type GuideId = (typeof guides)[number]['id']
/** The page is public; links into the app and the full header are only for signed-in users. */
const signedIn = auth.isAuthenticated
const route = useRoute()
const router = useRouter()
const guide = computed<GuideId>(() => guides.find((item) => item.id === route.query.guide)?.id ?? 'start')
const currentGuide = computed(() => guides.find((item) => item.id === guide.value) ?? guides[0])
function showGuide(id: GuideId) {
  void router.replace({ query: id === 'start' ? {} : { guide: id } })
}

function isDone(id: StepId) {
  return completed.value.includes(id)
}

function setDone(id: StepId, done: boolean) {
  completed.value = done ? [...new Set([...completed.value, id])] : completed.value.filter((item) => item !== id)
}

function completeAndNext() {
  setDone(active.value, true)
  const next = steps.slice(activeIndex.value + 1).find((step) => !isDone(step.id)) ?? steps[activeIndex.value + 1]
  if (next) active.value = next.id
}

function go(offset: number) {
  const next = steps[activeIndex.value + offset]
  if (next) active.value = next.id
}
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016]">
    <AppHeader v-if="signedIn" />
    <PublicHeader v-else />

    <main class="mx-auto w-[min(1180px,calc(100%-2rem))] py-[clamp(1.5rem,4vw,3rem)] max-[560px]:w-[calc(100%-1.25rem)]">
      <section class="mb-7 flex items-end justify-between gap-6 max-[680px]:flex-col max-[680px]:items-stretch">
        <div>
          <p class="mb-[.45rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Help</p>
          <h1 class="m-0 text-[clamp(2rem,4vw,3rem)] leading-none tracking-[-.05em]">{{ currentGuide.title }}</h1>
          <p class="mt-3 mb-0 max-w-[640px] text-[#717b8f] dark:text-[#8c94a5]">{{ currentGuide.intro }}</p>
        </div>
        <div v-if="guide === 'start'" class="min-w-[220px] rounded-2xl border border-[#e3e7ef] dark:border-[#252e41] bg-white dark:bg-[#161b26] px-5 py-4">
          <div class="mb-2 flex items-center justify-between text-sm"><strong>{{ doneCount }} of {{ steps.length }} done</strong><span class="text-[#7d8698] dark:text-[#818a9b]">{{ progress }}%</span></div>
          <div class="h-2 overflow-hidden rounded-full bg-[#eceeff] dark:bg-[#070a1e]" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100" aria-label="Setup progress">
            <div class="h-full rounded-full bg-[#5962d8] dark:bg-[#40468d] transition-[width]" :style="{ width: `${progress}%` }" />
          </div>
        </div>
      </section>

      <nav class="mb-5 flex overflow-x-auto border-b border-[#e2e6ef] dark:border-[#242d42]" aria-label="Help guides">
        <button
          v-for="item in guides"
          :key="item.id"
          type="button"
          :aria-current="guide === item.id ? 'page' : undefined"
          :class="['flex shrink-0 items-center gap-2 border-0 border-b-2 bg-transparent px-3 py-3 text-[.88rem] font-semibold', guide === item.id ? 'border-[#5962d8] dark:border-[#979de7] text-[#5962d8] dark:text-[#979de7]' : 'border-transparent text-[#667085] dark:text-[#7f889d] hover:text-[#313a51]']"
          @click="showGuide(item.id)"
        ><i :class="['pi text-[.85rem]', item.icon]" />{{ item.label }}</button>
      </nav>

      <DashboardGuide v-if="guide === 'dashboard'" />
      <SchedulerGuide v-else-if="guide === 'scheduler'" />
      <JobsGuide v-else-if="guide === 'jobs'" />
      <ReportsGuide v-else-if="guide === 'reports'" />
      <QuickBooksGuide v-else-if="guide === 'quickbooks'" />
      <UsersGuide v-else-if="guide === 'users'" />
      <SettingsGuide v-else-if="guide === 'settings'" />
      <MobileGuide v-else-if="guide === 'mobile'" />
      <TroubleshootingGuide v-else-if="guide === 'troubleshooting'" />

      <div v-else class="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-5 max-[860px]:grid-cols-1">
        <nav class="grid gap-2 min-[861px]:sticky min-[861px]:top-[88px]" aria-label="Setup steps">
          <button
            v-for="(step, index) in steps"
            :key="step.id"
            type="button"
            :aria-current="active === step.id ? 'step' : undefined"
            :class="[
              'flex w-full items-center gap-3 rounded-xl border bg-white dark:bg-[#161b26] px-4 py-3 text-left text-inherit',
              active === step.id ? 'border-[#5962d8] dark:border-[#979de7] shadow-[0_8px_24px_rgba(89,98,216,.12)]' : 'border-[#e3e7ef] dark:border-[#252e41] hover:border-[#c9cdf3]',
            ]"
            @click="active = step.id"
          >
            <span :class="['grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold', isDone(step.id) ? 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#138c74] dark:text-[#74ecd4]' : active === step.id ? 'bg-[#5962d8] dark:bg-[#40468d] text-white' : 'bg-[#f0f2f7] dark:bg-[#111318] text-[#667085] dark:text-[#7f889d]']">
              <i v-if="isDone(step.id)" class="pi pi-check text-xs" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="min-w-0">
              <strong class="block text-[.9rem] text-[#293246] dark:text-[#b6c0d4]">{{ step.title }}</strong>
              <small class="mt-0.5 block text-[#858ea0] dark:text-[#778195]">{{ step.summary }}</small>
            </span>
          </button>
        </nav>

        <article class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
          <header class="flex items-start justify-between gap-4 border-b border-[#e8ebf1] dark:border-[#272f3f] px-6 py-5 max-[520px]:px-4">
            <div class="flex items-center gap-3">
              <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eceeff] dark:bg-[#070a1e] text-[#5962d8] dark:text-[#979de7]"><i :class="['pi', activeStep.icon]" /></span>
              <div>
                <p class="m-0 text-[.7rem] font-extrabold tracking-[.1em] text-[#6972ea] dark:text-[#a6abf2] uppercase">Step {{ activeIndex + 1 }} of {{ steps.length }}</p>
                <h2 class="m-0 text-xl tracking-[-.03em]">{{ activeStep.title }}</h2>
              </div>
            </div>
            <RouterLink v-if="signedIn" :to="activeStep.to" class="shrink-0"><Button :label="activeStep.action" icon="pi pi-arrow-right" icon-pos="right" size="small" outlined /></RouterLink>
          </header>

          <div class="help-body px-6 py-6 text-[.92rem] leading-7 text-[#4e586d] dark:text-[#949eb2] max-[520px]:px-4">
            <!-- 1. Properties -->
            <template v-if="active === 'properties'">
              <p>Everything in Turnkey Tracker hangs off a property: its service items, its jobs and the people linked to it. Add each property you service before anything else. Admins and Dispatchers can add and edit properties.</p>
              <ol>
                <li>Open <strong>Properties</strong> from the top menu and click <strong>Add property</strong>.</li>
                <li>On the <strong>Property info</strong> tab, enter the <strong>Property name</strong> (required), street address, city, state and ZIP.</li>
                <li>Add the <strong>Gate code</strong>, phone and any <strong>Notes</strong> your team needs on site, such as parking or access instructions. If Spanish is on under <strong>Settings</strong>, notes are translated for you (you can correct the Spanish, or turn <strong>Auto translation</strong> off), and phones show them in their own language.</li>
                <li>If another property already has the service items you want, choose it under <strong>Copy service items from</strong>. This is only offered when creating a property.</li>
                <li>Click <strong>Save property</strong>. The property image and the Contacts, Service items and Resources tabs unlock once the property is saved.</li>
              </ol>
              <h3>Optional: image, contacts and resources</h3>
              <ul>
                <li><strong>Contacts</strong> are people your team may need on site, such as a manager or leasing office. Click the star on a saved contact to make it the <strong>Primary contact</strong>.</li>
                <li><strong>Property image</strong>, on the Property info tab, is the picture shown in the property list. Use <strong>Upload image</strong>, <strong>Replace image</strong> or <strong>Remove</strong>.</li>
                <li><strong>Resources</strong> are pictures to keep with the property, such as paint colors. Click <strong>Upload images</strong> and choose as many as you like. Click one to see it full size. Type a name under each one, such as the room and paint color. Technicians see them on the job in the phone app. If Spanish is on under <strong>Settings</strong>, names are translated, and you can correct the Spanish.</li>
                <li><strong>Communicate with property</strong>, on the Property info tab, is off to begin with. Switch it on to email the primary contact the next day’s jobs each afternoon.</li>
              </ul>
              <HelpImage name="property-resources" caption="A property’s resources, each named in English and Spanish." alt="Property panel on the Resources tab with four paint color pictures and their names" :width="1470" :height="1275" />
              <div class="help-tip"><i class="pi pi-lightbulb" /><p>Properties are never deleted. <strong>Archive</strong> one to hide it from active lists; tick <strong>Archived</strong> on the list to find and restore it.</p></div>
            </template>

            <!-- 2. Service items -->
            <template v-else-if="active === 'services'">
              <p>Service items are the work types offered at a property, like “Full paint” or “Carpet clean”. A job can only be created from a service item on its property, so each property needs at least one.</p>
              <HelpImage name="property-items" caption="A property’s service items, with list price and cost." alt="Property panel on the Service items tab listing seven items and prices" :width="1140" :height="1275" />
              <ol>
                <li>Open <strong>Properties</strong> and click the property.</li>
                <li>Go to the <strong>Service items</strong> tab and click <strong>Add item</strong>.</li>
                <li>In the panel that opens, enter the <strong>Name</strong>, the <strong>Cost</strong> (what the work costs you) and the <strong>List price</strong> (what you charge). Admins and Dispatchers can also name the item in each language picked under <strong>Settings</strong>, such as a <strong>Spanish name</strong>; it is shared by every property with an item of that name.</li>
                <li>Turn on <strong>Extra (add-on item)</strong> for items that are added to an existing job rather than booked on their own, such as an extra room or a stain treatment.</li>
                <li>Click <strong>Add item</strong> in the panel to save it. Repeat for each work type. To change an item later, click it in the list.</li>
              </ol>
              <h3>Regular items vs. extras</h3>
              <ul>
                <li><strong>Regular items</strong> show up as the job type when you create a job.</li>
                <li><strong>Extras</strong> show up as add-ons you can attach to a job that already has a type.</li>
              </ul>
              <div class="help-tip"><i class="pi pi-lightbulb" /><p>Set up one property’s price list completely, then use <strong>Copy service items from</strong> when adding the rest. The copies are independent, so you can adjust prices per property afterwards. Each name can only be used once per property.</p></div>
            </template>

            <!-- 3. Users -->
            <template v-else-if="active === 'users'">
              <p>Every person who signs in has a <strong>role</strong> that decides what they can do and whether they use the web app or the mobile app.</p>
              <div class="my-4 overflow-x-auto rounded-xl border border-[#e2e6ed] dark:border-[#27303f]">
                <table class="w-full min-w-[480px] border-collapse text-left text-sm">
                  <thead class="bg-[#fafbfc] dark:bg-[#0f1215] text-[.7rem] tracking-[.08em] text-[#7d8698] dark:text-[#818a9b] uppercase"><tr><th class="px-4 py-2.5">Role</th><th class="px-4 py-2.5">Works in</th><th class="px-4 py-2.5">Typically</th></tr></thead>
                  <tbody>
                    <tr class="border-t border-[#edf0f4] dark:border-[#27313f]"><td class="px-4 py-2.5 font-semibold">Admin</td><td class="px-4 py-2.5"><Tag value="Web" severity="info" /></td><td class="px-4 py-2.5">Owners and office managers. Full access, including Settings.</td></tr>
                    <tr class="border-t border-[#edf0f4] dark:border-[#27313f]"><td class="px-4 py-2.5 font-semibold">Dispatcher</td><td class="px-4 py-2.5"><Tag value="Web" severity="info" /></td><td class="px-4 py-2.5">Schedules and assigns jobs from the office.</td></tr>
                    <tr class="border-t border-[#edf0f4] dark:border-[#27313f]"><td class="px-4 py-2.5 font-semibold">Technician</td><td class="px-4 py-2.5"><Tag value="Mobile" severity="success" /></td><td class="px-4 py-2.5">Does the work in the field. Sees only the jobs dispatched to them.</td></tr>
                    <tr class="border-t border-[#edf0f4] dark:border-[#27313f]"><td class="px-4 py-2.5 font-semibold">QA</td><td class="px-4 py-2.5"><Tag value="Mobile" severity="success" /></td><td class="px-4 py-2.5">Inspects finished work. Sees every technician’s dispatched jobs.</td></tr>
                    <tr class="border-t border-[#edf0f4] dark:border-[#27313f]"><td class="px-4 py-2.5 font-semibold">Property Manager</td><td class="px-4 py-2.5"><Tag value="Mobile" severity="success" /></td><td class="px-4 py-2.5">Your client at a property. Sees that property’s jobs.</td></tr>
                  </tbody>
                </table>
              </div>
              <div class="help-tip"><i class="pi pi-lightbulb" /><p>The mobile app goes by these roles exactly. An Admin or Dispatcher who also wants to use the app needs the <strong>Technician</strong> or <strong>QA</strong> role too; otherwise the app shows them no jobs.</p></div>
              <p>Only <strong>Admins, Dispatchers, Technicians and QA</strong> use a license seat, one each however many of those roles they have. Property Managers and people with no role are free.</p>
              <p>New users are added by invitation (the next two steps). Once someone has accepted, finish setting them up:</p>
              <ol>
                <li>Open <strong>Users</strong> and click the person.</li>
                <li>Under <strong>Roles</strong>, add or remove roles. A person can have more than one.</li>
                <li>Under <strong>Properties</strong>, link a Property Manager to the properties they manage. The section appears only for Property Managers.</li>
                <li>Under <strong>User types</strong>, add them to the scheduling groups they belong to.</li>
                <li>Under <strong>Scheduler color</strong>, pick the color of their row on the scheduler.</li>
              </ol>
              <div class="help-tip"><i class="pi pi-lightbulb" /><p>The <strong>Primary user</strong> is the workspace’s billing contact and must be an Admin. You can change it from any Admin’s page.</p></div>
            </template>

            <!-- 4. Invite mobile users -->
            <template v-else-if="active === 'invite-mobile'">
              <p>Use this for people who work from their phone: <strong>{{ MOBILE_ROLES.join(', ') }}</strong>. Their invitation email includes a registration link <em>and</em> links to download the mobile app.</p>
              <HelpImage name="invite" caption="The Invite users window." alt="Invite users window with a box for email addresses, a role list and scheduler colors" :width="816" :height="921" narrow />
              <p><strong>Property Manager users don’t count against your license’s per-seat total</strong>, so you can invite as many as you need.</p>
              <ol>
                <li>Open <strong>Users</strong> and click <strong>Invite users</strong>.</li>
                <li>Enter up to 50 email addresses, separated by commas, spaces or new lines.</li>
                <li>Under <strong>Role</strong>, choose <strong>Technician</strong>, <strong>QA</strong> or <strong>Property Manager</strong>. The dialog confirms they’ll get the mobile app download links.</li>
                <li>Pick a <strong>Scheduler color</strong> for their row, then click <strong>Send invitation</strong>.</li>
              </ol>
              <h3>What the invited person does</h3>
              <ol>
                <li>Opens the email and taps the registration link.</li>
                <li>Enters their name and <strong>mobile phone number</strong>, accepts the terms and taps <strong>Create my account</strong>. Ask them to opt in to text messages if they want their sign-in PINs by text.</li>
                <li>Installs the mobile app from the download link in the email.</li>
                <li>Signs in to the app with their email. A one-time PIN is texted to their phone if they have opted in to text messages, and emailed otherwise.</li>
              </ol>
              <div class="help-tip"><i class="pi pi-lightbulb" /><p>Everyone in one batch gets the same role and color, so send Technicians and Property Managers as separate batches. After they accept, link each Property Manager to their properties (step 3).</p></div>
            </template>

            <!-- 5. Invite web users -->
            <template v-else>
              <p>Use this for people who work at a computer: <strong>{{ WEB_ROLES.join(' and ') }}</strong>. Their invitation email has a registration link only, with no app download. They use Turnkey Tracker in the browser.</p>
              <ol>
                <li>Open <strong>Users</strong> and click <strong>Invite users</strong>.</li>
                <li>Enter their email addresses.</li>
                <li>Under <strong>Role</strong>, choose <strong>Admin</strong> or <strong>Dispatcher</strong>.</li>
                <li>Pick a <strong>Scheduler color</strong> and click <strong>Send invitation</strong>.</li>
              </ol>
              <h3>What the invited person does</h3>
              <ol>
                <li>Opens the email and clicks the registration link.</li>
                <li>Enters their name, accepts the terms and clicks <strong>Create my account</strong>. A phone number is optional unless they want text messages.</li>
                <li>Signs in on the web with their email and the PIN that is texted or emailed to them.</li>
              </ol>
              <h3>Checking on invitations</h3>
              <ul>
                <li>Each address shows a result after sending: <Tag value="Invited" severity="success" />, <Tag value="Already a member" severity="secondary" />, or <Tag value="Invalid email" severity="danger" />. Addresses that failed stay in the box so you can fix them and send again.</li>
                <li><strong>Pending invites</strong> on the Users page counts invitations not yet accepted. Links expire after a week; send a new invitation if one expires.</li>
                <li>Someone who already has a Turnkey Tracker account in another workspace just accepts, and this workspace is added to their account.</li>
              </ul>
            </template>
          </div>

          <footer class="flex items-center justify-between gap-3 border-t border-[#e8ebf1] dark:border-[#272f3f] px-6 py-4 max-[520px]:flex-col max-[520px]:items-stretch max-[520px]:px-4">
            <label class="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#5f687c] dark:text-[#878fa3]">
              <Checkbox :model-value="isDone(activeStep.id)" binary @update:model-value="setDone(activeStep.id, $event)" /> Mark this step done
            </label>
            <div class="flex gap-2">
              <Button label="Back" icon="pi pi-arrow-left" severity="secondary" text :disabled="activeIndex === 0" @click="go(-1)" />
              <Button v-if="activeIndex < steps.length - 1" label="Done, next step" icon="pi pi-arrow-right" icon-pos="right" @click="completeAndNext" />
              <Button v-else label="Finish" icon="pi pi-check" :disabled="isDone(activeStep.id)" @click="setDone(activeStep.id, true)" />
            </div>
          </footer>
        </article>
      </div>
    </main>
  </div>
</template>

<style>
/* Shared by every help guide (not scoped, so the guide components pick it up). */
.help-body p { margin: 0 0 1rem; }
.help-body h3 { margin: 1.5rem 0 .5rem; font-size: 1rem; color: #293246; letter-spacing: -.01em; }
.help-body ol, .help-body ul { margin: 0 0 1rem; padding-left: 1.4rem; display: grid; gap: .35rem; }
.help-body ol { list-style: decimal; }
.help-body ul { list-style: disc; }
.help-body strong { color: #293246; }
.help-tip { display: flex; gap: .75rem; margin-top: 1.25rem; border: 1px solid #f3e2b8; background: #fffaf0; border-radius: .75rem; padding: .85rem 1rem; color: #6b5a2e; }
.help-tip i { margin-top: .4rem; color: #c58a12; }
.help-body .help-tip p { margin: 0; }
.app-dark .help-body h3, .app-dark .help-body strong { color: #e4e8f0; }
.app-dark .help-tip { border-color: #4a3d1c; background: #262012; color: #e0cf9c; }
.app-dark .help-tip i { color: #e0a82e; }
</style>
