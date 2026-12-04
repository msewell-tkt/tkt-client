<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'time-zone', title: 'Workspace time zone', icon: 'pi-clock' },
  { id: 'texts', title: 'Your text message settings', icon: 'pi-comments' },
]
</script>

<template>
  <GuideLayout eyebrow="Settings" :sections="sections" to="/settings" action="Open settings">
    <template #time-zone>
      <p><strong>Settings</strong> holds options for the whole workspace. Only Admins see it in the menu. Others who open it can see the settings but can’t change them.</p>
      <h3>Changing the time zone</h3>
      <ol>
        <li>Open <strong>Settings</strong> from the top menu.</li>
        <li>Choose the <strong>Workspace time zone</strong>. The current time there is shown underneath so you can check it.</li>
        <li>Click <strong>Save</strong>.</li>
      </ol>
      <p>Every time in Turnkey Tracker is shown in this zone, on the web and in the mobile apps, whatever zone each person is in. A scheduler day runs from midnight to midnight in it.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Changing the zone never moves a job: times are stored independently of the zone. A job at 9:00 AM Eastern will show as 8:00 AM after switching to Central, because it’s the same moment.</p></div>
    </template>

    <template #texts>
      <p>Everyone can choose whether they get text messages, from the <i class="pi pi-comments text-xs" /> button in the top bar.</p>
      <ol>
        <li>Click the <i class="pi pi-comments text-xs" /> button.</li>
        <li>Tick <strong>I agree to receive text messages</strong> and enter your <strong>mobile phone number</strong>. Untick it to opt out.</li>
        <li>Click <strong>Save</strong>.</li>
      </ol>
      <p>Texts include sign-in codes, job assignments, schedule changes, appointment reminders and account alerts. You can also reply <strong>STOP</strong> to any message to opt out, or <strong>HELP</strong> for help.</p>
      <p>An Admin can opt someone out from that person’s user page, but only the person can opt back in.</p>
    </template>
  </GuideLayout>
</template>
