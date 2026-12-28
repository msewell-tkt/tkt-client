<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'sign-in', title: 'Signing in', icon: 'pi-key' },
  { id: 'mobile', title: 'In the mobile app', icon: 'pi-mobile' },
  { id: 'web', title: 'On the web', icon: 'pi-desktop' },
]
</script>

<template>
  <GuideLayout eyebrow="Troubleshooting" :sections="sections">
    <template #sign-in>
      <h3>The PIN doesn’t arrive</h3>
      <p>The sign-in page says whether it was texted or emailed, so check the right place, including your spam folder. PINs are texted only to people who have opted in to text messages. Make sure you typed the email address your account uses, then choose <strong>Resend PIN</strong>.</p>
      <HelpImage name="sign-in" caption="The sign-in page says where the PIN was sent. Resend PIN is at the bottom right." alt="Sign-in page saying a PIN was texted, with a PIN box and a Resend PIN button" :width="960" :height="810" narrow />
      <h3>The PIN is rejected</h3>
      <p>PINs expire after 10 minutes. Request a new one and use only the latest.</p>
      <h3>The invitation link doesn’t work</h3>
      <p>Invitation links expire after a week. Ask an Admin to send a new invitation.</p>
    </template>

    <template #mobile>
      <h3>A job is missing from a technician’s phone</h3>
      <ul>
        <li>On the phone: pull down to refresh, tap <strong>All</strong> and clear any filters.</li>
        <li>In the office: check that the job is assigned to them and <strong>Dispatched</strong>. Moving a job to another day or person takes it off dispatch.</li>
        <li>Technicians don’t see New, Hold or Go Back jobs, or finished ones.</li>
      </ul>
      <h3>An Admin or Dispatcher sees no jobs in the app</h3>
      <p>The app lists jobs only for the Technician, QA and Property Manager roles. Give them the one they need as well.</p>
      <h3>A Property Manager sees no jobs or properties</h3>
      <p>An Admin needs to link them to their properties on their page under <strong>Users</strong>.</p>
      <h3>Can’t decline a job</h3>
      <p>Add a Technician note today, then tap <strong>Decline</strong> again.</p>
      <h3>Can’t change a job’s status</h3>
      <p>The job is already declined or finished. The office can change it from the work order.</p>
      <h3>No alerts for new messages</h3>
      <p>Turn on notifications for Turnkey Tracker in the phone’s settings.</p>
      <h3>Can’t switch workspace</h3>
      <p>Changes are still waiting to sync. Get back in service, let them send, and try again.</p>
    </template>

    <template #web>
      <h3>A page or button is missing, or gives a permission error</h3>
      <p>Your role may not allow it. <strong>Current access</strong> on the dashboard shows your roles; ask an Admin if you need another.</p>
      <h3>Can’t change a contact’s name or email</h3>
      <p>If the contact is also on your staff, only an Admin can change those details.</p>
      <h3>A job type isn’t listed on a new job</h3>
      <p>Add it to the property as a service item first. See <strong>Getting started → Set up service items</strong>.</p>
      <h3>An unscheduled job isn’t in the queue</h3>
      <p>The queue holds only <strong>New</strong> jobs. Find the job on the <strong>Jobs</strong> page and schedule it from its work order.</p>
    </template>
  </GuideLayout>
</template>
