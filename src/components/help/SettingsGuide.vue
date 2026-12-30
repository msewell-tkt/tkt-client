<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'time-zone', title: 'Workspace time zone', icon: 'pi-clock' },
  { id: 'languages', title: 'Languages and translation', icon: 'pi-language' },
  { id: 'appearance', title: 'Appearance', icon: 'pi-palette' },
  { id: 'user-types', title: 'User types', icon: 'pi-users' },
  { id: 'quickbooks', title: 'QuickBooks', icon: 'pi-dollar' },
  { id: 'texts', title: 'Your text message settings', icon: 'pi-comments' },
]
</script>

<template>
  <GuideLayout eyebrow="Settings" :sections="sections" to="/settings" action="Open settings">
    <template #time-zone>
      <p><strong>Settings</strong> holds options for the whole workspace. Admins and Dispatchers see it in the menu. Only Admins can change the time zone, languages, user types and QuickBooks.</p>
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
      <p>With Spanish on, job notes can be translated too: with <strong>Auto translation</strong> on, a note typed in English also gets a Spanish version, and the other way round. Photo captions and property resource names are translated the same way.</p>
      <h3>Choosing languages</h3>
      <p>An Admin opens <strong>Settings</strong> and turns on each language under <strong>Languages</strong>. Turning one off hides its names without deleting them.</p>
      <h3>Translations</h3>
      <p>Service items, job notes and property notes that have no translation yet are translated automatically in the background, including ones added before you turned the language on. A large backlog can take a while.</p>
      <p>Even with Spanish off, what someone writes on a phone set to Spanish is translated into English: job notes, messages, photo captions and extras they type in. Messages from the office are translated into Spanish for a person whose phone is set to Spanish, and resource names once anyone in the workspace uses a Spanish phone.</p>
      <p>To check or change an item’s Spanish name, an Admin or Dispatcher edits the service item on its property. One name covers that item on every property. For an additional item on a job, use the pencil beside it and change <strong>Spanish name</strong>. A property’s notes have their own Spanish box and <strong>Auto translation</strong> switch on the property, and show on its work orders and in the mobile apps. To keep your own wording or leave it blank, turn <strong>Auto translation</strong> off for it.</p>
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
      <p>At present the texts sent are sign-in PINs. If you haven’t opted in, your PIN comes by email. You can also reply <strong>STOP</strong> to any message to opt out, or <strong>HELP</strong> for help.</p>
      <p>An Admin can opt someone out from that person’s user page, but only the person can opt back in.</p>
    </template>
  </GuideLayout>
</template>
