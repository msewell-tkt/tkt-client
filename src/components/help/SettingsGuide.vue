<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'time-zone', title: 'Workspace time zone', icon: 'pi-clock' },
  { id: 'user-types', title: 'User types', icon: 'pi-users' },
  { id: 'quickbooks', title: 'QuickBooks', icon: 'pi-dollar' },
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

    <template #user-types>
      <p>Admins manage the workspace’s user types under <strong>Settings</strong>, then <strong>User Types</strong>.</p>
      <ul>
        <li>To add one, enter a <strong>Name</strong>, then click <strong>Add</strong>. It goes at the bottom of the list.</li>
        <li>To delete one, click its <i class="pi pi-trash text-xs" /> button. The people in it are not deleted.</li>
        <li>To reorder, drag a row or use its arrow buttons. When the scheduler shows all types, they appear in this order, and people are listed alphabetically within each type.</li>
      </ul>
    </template>

    <template #quickbooks>
      <p>Admins connect the workspace to QuickBooks Online so Ready to Bill jobs can be sent there as invoices.</p>
      <ol>
        <li>Open <strong>Settings</strong>, then <strong>QuickBooks</strong>.</li>
        <li>To use your own Intuit app, enter its <strong>Client ID</strong>, <strong>Client secret</strong> and environment under <strong>App keys</strong>, add the redirect URI shown there to that app, and click <strong>Save keys</strong>.</li>
        <li>Click <strong>Connect to QuickBooks</strong> and approve access at Intuit.</li>
        <li>Choose the <strong>Product or service</strong> that invoice lines are booked to.</li>
      </ol>
      <p><strong>Sent invoices</strong> on the same page lists what has gone to QuickBooks. If you void or delete one there, click <strong>Forget</strong>, then change its jobs back to Ready to Bill to send them again.</p>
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
