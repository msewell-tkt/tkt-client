<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'time-zone', title: 'Workspace time zone', icon: 'pi-clock' },
  { id: 'languages', title: 'Languages and item names', icon: 'pi-language' },
  { id: 'appearance', title: 'Appearance', icon: 'pi-palette' },
  { id: 'user-types', title: 'User types', icon: 'pi-users' },
  { id: 'quickbooks', title: 'QuickBooks', icon: 'pi-dollar' },
  { id: 'texts', title: 'Your text message settings', icon: 'pi-comments' },
]
</script>

<template>
  <GuideLayout eyebrow="Settings" :sections="sections" to="/settings" action="Open settings">
    <template #time-zone>
      <p><strong>Settings</strong> holds options for the whole workspace. Admins and Dispatchers see it in the menu. Only Admins can change the time zone, languages, user types and QuickBooks; Dispatchers can also edit item names.</p>
      <HelpImage name="settings" caption="The General tab of Settings." alt="Settings page with the workspace time zone and languages" :width="1920" :height="1275" />
      <h3>Changing the time zone</h3>
      <ol>
        <li>Open <strong>Settings</strong> from the top menu.</li>
        <li>Choose the <strong>Workspace time zone</strong>. The current time there is shown underneath so you can check it.</li>
        <li>Click <strong>Save</strong>.</li>
      </ol>
      <p>Every time in Turnkey Tracker is shown in this zone, on the web and in the mobile apps, whatever zone each person is in. A scheduler day runs from midnight to midnight in it.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Changing the zone never moves a job: times are stored independently of the zone. A job at 9:00 AM Eastern will show as 8:00 AM after switching to Central, because it’s the same moment.</p></div>
    </template>

    <template #languages>
      <p>Service items are named in English. You can also name them in other languages, such as Spanish. Phones set to that language then show those names, and Spanish schedule emails use the Spanish ones.</p>
      <HelpImage name="item-names" caption="Item Names, with Spanish names filled in." alt="Item Names page with an English name and a Spanish box on each row" :width="1920" :height="1275" />
      <h3>Choosing languages</h3>
      <p>An Admin opens <strong>Settings</strong> and turns on each language under <strong>Languages</strong>. Turning one off hides its names without deleting them.</p>
      <h3>Naming your items</h3>
      <ol>
        <li>Open <strong>Settings</strong>, then <strong>Item Names</strong>. Admins and Dispatchers can use it.</li>
        <li>If you have more than one language, choose the one to work on.</li>
        <li>Type the name beside each item. It saves when you leave the box; clear the box to remove it.</li>
      </ol>
      <p>Tick <strong>Only missing</strong> to list the items that still need a name. One entry covers that item on every property, and items without one show in English.</p>
    </template>

    <template #appearance>
      <p>Under <strong>Settings</strong>, <strong>Appearance</strong> switches the web app between light and dark:</p>
      <ul>
        <li><strong>Auto</strong> follows your browser or device setting.</li>
        <li><strong>Light</strong> and <strong>Dark</strong> stay fixed.</li>
      </ul>
      <p>It applies only to the browser you’re using, so it doesn’t change anything for the rest of your team.</p>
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
      <p>Admins connect the workspace to QuickBooks Online under <strong>Settings</strong>, then <strong>QuickBooks</strong>. The <strong>QuickBooks</strong> guide on this Help page covers setup and invoicing.</p>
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
