<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'install', title: 'Getting the app and signing in', icon: 'pi-download' },
  { id: 'jobs', title: 'Finding your jobs', icon: 'pi-search' },
  { id: 'work', title: 'Working a job', icon: 'pi-check-circle' },
  { id: 'records', title: 'Notes, photos and extras', icon: 'pi-camera' },
  { id: 'qa', title: 'For QA: reviewing work', icon: 'pi-verified' },
  { id: 'managers', title: 'For Property Managers', icon: 'pi-building' },
  { id: 'messages', title: 'Messages and notifications', icon: 'pi-comments' },
  { id: 'offline', title: 'Working without service', icon: 'pi-cloud' },
  { id: 'account', title: 'Profile, workspaces and logging out', icon: 'pi-user' },
]
</script>

<template>
  <GuideLayout eyebrow="Mobile app" :sections="sections">
    <template #install>
      <p>Technicians, QA and Property Managers use the Turnkey Tracker app on their phone. The iPhone and Android apps work the same way.</p>
      <ul>
        <li><strong>iPhone</strong>: needs iOS 26 or later. Get it from the <a class="font-semibold text-[#5962d8] underline dark:text-[#979de7]" href="https://apps.apple.com/us/app/turnkey-tracker/id1667907857" target="_blank" rel="noopener">App Store</a>.</li>
        <li><strong>Android</strong>: needs Android 7.1 or later. Use the download link in your invitation email, or ask your office for it.</li>
      </ul>
      <h3>Signing in</h3>
      <p>There is no password. Each time you sign in you get a one-time PIN.</p>
      <ol>
        <li>Open the app, enter your email address and tap <strong>Send me a PIN</strong>.</li>
        <li>The PIN is texted if you have opted in to text messages, and emailed otherwise; the app tells you which. Enter it and tap <strong>Verify PIN</strong>. If it doesn’t arrive, tap <strong>Resend PIN</strong>.</li>
        <li>If you belong to more than one workspace, choose one and tap <strong>Sign in</strong>.</li>
      </ol>
      <p>The app keeps you signed in until you log out.</p>
      <HelpImage name="mobile-sign-in" caption="Signing in on Android: enter your email address to be sent a PIN." alt="Sign-in screen with an email address box and a Send me a PIN button" :width="540" :height="1165" narrow />
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>You need an account first. New users open the registration link in their invitation email. See <strong>Getting started → Invite mobile app users</strong>.</p></div>
    </template>

    <template #jobs>
      <p>The <strong>Jobs</strong> screen lists your open jobs, newest first. What it shows depends on your role:</p>
      <ul>
        <li><strong>Technician</strong>: jobs dispatched to you that are Assigned, In Progress or Declined.</li>
        <li><strong>QA</strong>: every technician’s dispatched jobs.</li>
        <li><strong>Property Manager</strong>: jobs at the properties you’re linked to.</li>
      </ul>
      <p>The app shows <strong>Confirmed</strong> jobs as <strong>In Progress</strong>.</p>
      <HelpImage name="mobile-jobs" caption="A technician’s job list on Android." alt="Jobs screen with search, filter buttons and a colored card for each job" :width="540" :height="1165" narrow />
      <h3>Narrowing the list</h3>
      <ul>
        <li>Tap <strong>All</strong>, <strong>New</strong> (includes Assigned) or <strong>In Progress</strong>.</li>
        <li>Search by job or work order number, property, unit, service or status.</li>
        <li>Open <strong>Filters</strong> to choose a property, status or date. Your filters are remembered, except the date.</li>
        <li>Pull down to refresh.</li>
      </ul>
    </template>

    <template #work>
      <ol>
        <li>Tap the job to open it. The app updates it by itself every few minutes; pull down to check for changes right away. <strong>Details</strong> shows the property, gate code, property notes, unit, service, schedule and whether the unit is occupied. Property notes show in the app’s language once translated. If the office has added <strong>Resources</strong> for the property, such as paint colors, they appear here too; tap one to enlarge it.</li>
        <li>Tap <strong>Confirm</strong> to accept it. It then shows as In Progress.</li>
        <li>Add notes, photos and extras as you go.</li>
        <li>Tap <strong>Serviced</strong> when the work is done. The job then leaves your list.</li>
      </ol>
      <HelpImage name="mobile-details" caption="A job that is in progress: details, resources, the status buttons and notes." alt="Job screen showing the property, gate code, property notes, service, schedule and resource pictures" :width="540" :height="1165" narrow />
      <p>The app follows the phone’s language, English or Spanish. On a phone set to Spanish, service names, property notes, job notes, photo captions, resource names and messages from the office show translated, usually within a minute of being written. Just type in your own language: what you write on a Spanish phone is translated into English for the office.</p>
      <HelpImage name="mobile-details-es" caption="The same job with the app in Spanish." alt="Job screen in Spanish with translated property notes, service and resource names" :width="540" :height="1165" narrow />
      <h3>Turning a job down</h3>
      <p>First add a note to the job explaining why, then tap <strong>Decline</strong>. The app needs a Technician note from today before it lets you decline. The office is told and can reassign the job.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Technicians can’t change a job’s status once it’s declined or serviced. Contact the office if it was a mistake.</p></div>
    </template>

    <template #records>
      <p>Each job has three tabs:</p>
      <ul>
        <li><strong>Details</strong>: tap <strong>New note</strong> to write down what happened.</li>
        <li><strong>Images</strong>: tap <strong>Take photo</strong>, or <strong>Gallery</strong> to pick one from your phone. Type a <strong>caption</strong> to say what it shows, or leave it blank, and add the photo.</li>
        <li><strong>Extras</strong>: tap <strong>Add extra</strong>, choose a service item or enter one yourself, and enter the <strong>Cost</strong>.</li>
      </ul>
      <p>You can edit or delete only your own notes and extras. To change what a photo of yours says, tap <strong>Add caption</strong> or <strong>Edit caption</strong> under it; clearing the text removes the caption. You can delete only your own photos.</p>
      <HelpImage name="mobile-photos" caption="Photos on a job, with their captions." alt="Images tab showing job photos, each with a caption and an Edit caption button" :width="540" :height="1165" narrow />
      <HelpImage name="mobile-note" caption="Writing a note." alt="New note window with the note type and text" :width="540" :height="1165" narrow />
      <HelpImage name="mobile-extras" caption="The extras added to a job." alt="Extras tab with an Add extra button and two extras with their costs" :width="540" :height="1165" narrow />
      <div class="help-tip"><i class="pi pi-lightbulb" /><p><strong>All extras must be approved.</strong> The office sees each extra in its inbox when you add it.</p></div>
    </template>

    <template #qa>
      <p>QA users see every technician’s dispatched jobs and can do everything a Technician can. They can also:</p>
      <ul>
        <li><strong>Approve finished work</strong>: open a Serviced job and tap <strong>Reviewed</strong>.</li>
        <li><strong>Send a job back</strong>: tap <strong>Go Back</strong> when it needs another visit. This works until the job is Ready to Bill, Invoiced, Complete or Canceled.</li>
        <li><strong>Create a work order</strong>, the same way a Property Manager does.</li>
      </ul>
      <h3>Finding jobs to review</h3>
      <p>Open <strong>Filters</strong> and turn on <strong>Billed</strong>. The list then shows Serviced and Reviewed jobs from the last 90 days instead of open ones. You can also filter by <strong>User</strong> (the technician) and <strong>Type</strong>.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>A job marked Go Back leaves the app until the office schedules and dispatches it again.</p></div>
    </template>

    <template #managers>
      <p>Property Managers see the jobs at their linked properties. They can add notes and photos to a job, but can’t change its status or extras, and aren’t shown what the work costs. Of the job’s notes they see only Property and Office notes, so write anything meant for them as an <strong>Office</strong> note. To see finished jobs too, open <strong>Filters</strong> and turn on <strong>Include closed jobs</strong>. That adds Serviced, Reviewed and Canceled jobs scheduled or changed in the last 90 days; a job leaves the app sooner once it’s ready to bill or has been archived.</p>
      <HelpImage name="mobile-manager-jobs" caption="A Property Manager’s jobs with Include closed jobs on." alt="Jobs screen for a Property Manager listing assigned, in progress and serviced jobs at one property" :width="540" :height="1165" narrow />
      <h3>Requesting work</h3>
      <ol>
        <li>On the Jobs screen, open the <i class="pi pi-bars text-xs" /> menu and tap <strong>New work order</strong>.</li>
        <li>Choose the property, enter the unit and turn on <strong>Occupied</strong> if someone lives there.</li>
        <li>Under <strong>What is needed</strong>, choose at least one service.</li>
        <li>Add a note for the technician and photos if they help. Each photo can have a caption.</li>
        <li>Tap <strong>Create</strong> (<strong>Create work order</strong> on Android). The office assigns and schedules it.</li>
      </ol>
      <p>You need service to create a work order; it isn’t saved for later.</p>
    </template>

    <template #messages>
      <p>You share one conversation with the office. Tap <strong>Messages</strong> at the top of the Jobs screen; a badge shows how many are unread.</p>
      <HelpImage name="mobile-messages" caption="A conversation with the office, with a message the office has read." alt="Messages screen with two messages from the office and one of yours marked Read" :width="540" :height="1165" narrow />
      <ul>
        <li>Type your message, add photos if needed, and send it.</li>
        <li>To write about a job, choose it under <strong>About a job</strong>, or tap an earlier message about that job.</li>
        <li>Tap <strong>Load older messages</strong> to see further back. This needs service.</li>
        <li>Your message shows <strong>Read</strong> once someone in the office has opened it.</li>
        <li>The office sees when you’ve read theirs: when you open <strong>Messages</strong>, or when a message that is also a job note is on screen with that job’s <strong>Details</strong>.</li>
      </ul>
      <h3>Notifications</h3>
      <p>Allow notifications to be alerted to new messages. If they’re off, the app shows a banner; tap <strong>Turn on</strong>.</p>
    </template>

    <template #offline>
      <p>Keep working when you lose service. Status changes, notes, photos and their captions, extras and messages are saved on your phone and sent when service returns. Resource pictures are saved when the app syncs, so sync while you have service to see them later. The app tells you where things stand:</p>
      <ul>
        <li><strong>Offline. Showing what’s saved on this device.</strong> You may not be seeing the latest changes.</li>
        <li><strong>Changes are waiting to sync.</strong> Nothing to do; they send by themselves.</li>
        <li><strong>Changes couldn’t be saved to the server.</strong> Check the job, make the change again if it’s missing, then tap <strong>Dismiss</strong>.</li>
      </ul>
      <p>Creating a work order, editing your profile and switching workspaces need service.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Don’t log out while changes are waiting to sync. Anything that hasn’t been sent is lost.</p></div>
    </template>

    <template #account>
      <h3>Your profile</h3>
      <p>Tap your picture at the top right of the Jobs screen to change your name, phone, photo and text message choice.</p>
      <h3>Switching workspace</h3>
      <p>Open the <i class="pi pi-bars text-xs" /> menu on the Jobs screen and tap <strong>Switch workspace</strong>. It appears only if you belong to more than one. Changes waiting to sync have to be sent first.</p>
      <h3>Logging out</h3>
      <p>Open the <i class="pi pi-bars text-xs" /> menu and tap <strong>Log out</strong>. This clears the app’s saved data from your phone, so make sure you have service and nothing is waiting to sync.</p>
    </template>
  </GuideLayout>
</template>
