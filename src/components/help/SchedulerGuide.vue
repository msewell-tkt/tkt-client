<script setup lang="ts">
import Tag from 'primevue/tag'
import { JOB_STATUSES, jobStatusStyle } from '../../constants/jobStatus'
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'grid', title: 'Reading the schedule', icon: 'pi-table' },
  { id: 'navigate', title: 'Weeks, filters and preferences', icon: 'pi-filter' },
  { id: 'work-orders', title: 'Creating work orders', icon: 'pi-plus' },
  { id: 'scheduling', title: 'Scheduling and moving jobs', icon: 'pi-arrows-alt' },
  { id: 'details', title: 'Job details and editing', icon: 'pi-file-edit' },
  { id: 'notes', title: 'Schedule notes', icon: 'pi-comment' },
  { id: 'team', title: 'Team member details', icon: 'pi-user' },
  { id: 'inbox', title: 'The inbox', icon: 'pi-bell' },
  { id: 'send', title: 'Sending the schedule', icon: 'pi-send' },
  { id: 'day-before', title: 'Day-before notices to properties', icon: 'pi-envelope' },
]
</script>

<template>
  <GuideLayout eyebrow="Scheduler" :sections="sections" to="/scheduler" action="Open scheduler">
    <template #grid>
      <p>The scheduler shows one week at a time. Each <strong>row</strong> is a team member and each <strong>column</strong> is a day. Today’s date is circled. The tag at the top right counts the jobs scheduled this week.</p>
      <HelpImage name="scheduler" caption="One week on the scheduler. Each row is a team member and each card is a job." alt="Weekly scheduler grid with colored job cards for four technicians" :width="2250" :height="1215" />
      <h3>Rows</h3>
      <p>A row is shaded in the team member’s <strong>scheduler color</strong>, which is set on their user page. Their roles are listed under their name.</p>
      <h3>Job cards</h3>
      <p>Each card shows the <strong>property</strong> on the first line and the <strong>unit · service item</strong> on the second. Hover over a card to see its scheduled time and status. Cards in a day are listed by scheduled time, earliest first.</p>
      <ul>
        <li><strong>Card color</strong> shows the job’s status (see below).</li>
        <li>A <strong class="text-[#ff4d4f] dark:text-[#ff999a]">red border</strong> means the job has an <strong>Alert</strong> and needs attention.</li>
        <li>A <i class="pi pi-send text-[.8rem] text-red-500" /> <strong>send icon</strong> in the top corner means the job has been <strong>dispatched</strong> to its team member. Technicians only see dispatched jobs in the mobile app.</li>
        <li>A <i class="pi pi-info-circle text-[.8rem] text-[#335cff] dark:text-[#8099ff]" /> <strong>blue info icon</strong> in the bottom corner means the technician <strong>updated the job</strong> from the mobile app.</li>
        <li>A dashed card with a <i class="pi pi-comment text-[.8rem] text-[#7a84c8] dark:text-[#4653a9]" /> is a <strong>schedule note</strong>, not a job.</li>
      </ul>
      <h3>Status colors</h3>
      <div class="flex flex-wrap gap-2">
        <span v-for="status in JOB_STATUSES" :key="status" class="rounded-lg border border-[rgba(36,48,71,.35)] px-2.5 py-1 text-xs font-bold" :style="jobStatusStyle(status)">{{ status }}</span>
      </div>
      <p>A job with no changes, notes or attachments for 90 days, and no later date, is set to <strong>Archived</strong> overnight. Serviced, Reviewed and Ready to Bill jobs are kept until they’re invoiced. A work order whose jobs are all archived is marked <strong>Archived</strong> too. Archived jobs don’t appear in the mobile apps.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>The schedule refreshes itself every 10 seconds, so changes made by other dispatchers and by technicians in the field show up without reloading. It pauses while you’re dragging a job or have a work order or note open.</p></div>
    </template>

    <template #navigate>
      <h3>Changing the week</h3>
      <ul>
        <li>Use the <i class="pi pi-chevron-left text-xs" /> and <i class="pi pi-chevron-right text-xs" /> arrows to go back or forward a week.</li>
        <li>Click <strong>Today</strong> to jump back to the current week.</li>
      </ul>
      <h3>Filtering by user type</h3>
      <p>Use the <strong>All types</strong> dropdown to show only team members in certain <strong>user types</strong>, the scheduling groups set on each user’s page (for example, “Painters” or “Cleaners”). Pick one or more; clear it to show everyone. The scheduler remembers your filter next time.</p>
      <h3>Preferences</h3>
      <p>Click the <i class="pi pi-cog text-xs" /> <strong>gear</strong> to choose which days to show:</p>
      <ul>
        <li><strong>Hide Sunday</strong> starts the week on Monday. It’s on by default.</li>
        <li><strong>Hide Saturday</strong> shows weekdays only.</li>
      </ul>
      <p>Click <strong>Save preferences</strong>. They’re saved in this browser.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Days run midnight to midnight in your workspace’s time zone, which an Admin sets under <strong>Settings</strong>.</p></div>
    </template>

    <template #work-orders>
      <p>A <strong>work order</strong> is a request for work at one property and unit. It holds one or more <strong>jobs</strong>, and each job is one service item done by one team member.</p>
      <HelpImage name="new-work-order" caption="The Overview tab of a new work order." alt="New work order panel with property, unit, dates and the Occupied unit box" :width="1470" :height="1275" />
      <ol>
        <li>Click <strong>New work order</strong> in the scheduler toolbar.</li>
        <li>On the <strong>Overview</strong> tab, choose the <strong>Property</strong> and enter the <strong>Unit</strong>. Add the <strong>Move in</strong> and <strong>Move out</strong> dates if you know them.</li>
        <li>Turn on <strong>Occupied unit</strong> if someone lives there, so the technician knows to notify them before entering.</li>
        <li>Click <strong>Add job</strong> and choose the <strong>Job type</strong>. The list contains the property’s regular service items, and the cost and list price fill in from the item.</li>
        <li>Optionally set <strong>Scheduled</strong> and <strong>Assigned to</strong> now, or leave them blank to schedule from the queue later.</li>
        <li>Add more jobs to the same order if needed, then click <strong>Create work order</strong>.</li>
      </ol>
      <p>Every new job starts as <strong>New</strong>. Jobs without a date and a team member go to the <strong>unscheduled queue</strong>; jobs with both appear on the grid right away.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>If the job type you need isn’t listed, add it as a service item on the property first. See <strong>Getting started → Set up service items</strong>.</p></div>
    </template>

    <template #scheduling>
      <h3>Scheduling from the unscheduled queue</h3>
      <HelpImage name="scheduler-queue" caption="Drag a job from the queue on the right onto a person’s day." alt="Scheduler with the Unscheduled jobs panel open and three jobs waiting" :width="2250" :height="1215" />
      <ol>
        <li>Click the <i class="pi pi-inbox text-xs" /> <strong>queue</strong> button in the toolbar. Its badge shows how many jobs are waiting. Alerted jobs are listed first, then the oldest.</li>
        <li>Drag a job from the queue onto a team member’s day.</li>
      </ol>
      <p>The job is assigned to that person on that day and its status changes to <strong>Assigned</strong>. If it already had a time of day, that time is kept; otherwise it starts at <strong>8:00 AM</strong>.</p>
      <p>The queue holds only jobs in the <strong>New</strong> status that are missing a date or a team member. A job in any other status never appears there, so it has to be scheduled from the grid or its work order.</p>
      <h3>Moving a job</h3>
      <ul>
        <li><strong>Time:</strong> a job keeps its time if that fits where you drop it. Otherwise it gets an hour after the job above, an hour before the first job, or halfway between two. A job with no time dropped on an empty day gets 8:00 AM. A message shows the new time, with <strong>Change</strong> to set another.</li>
        <li><strong>Different day or person:</strong> drag the card to another cell. Its status changes to <strong>Assigned</strong> so the team member confirms it again, even if it was Confirmed, Hold, Go Back or Declined. Finished jobs (Serviced and later, or Canceled) keep their status. Reordering within the same day doesn’t change the status.</li>
        <li><strong>Order within a day:</strong> drop a card on another to put it just before that one, or in the empty part of the cell to put it last. Its time changes to match, and it goes back to <strong>Assigned</strong> and is no longer dispatched.</li>
        <li><strong>Back to the queue:</strong> drag the card off the grid and drop it anywhere outside the schedule. Its date and team member are cleared and its status goes back to <strong>New</strong>. Use this for a <strong>Declined</strong> job you want to reassign later. Finished jobs (Serviced and later, or Canceled) can’t be sent back.</li>
      </ul>
      <p>A card pulses while the move is saving. If the save fails, the card goes back where it was and an error message appears above the grid.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Changing a job’s date or team member takes it <strong>off dispatch</strong>, and technicians only see dispatched jobs in the app, so the job <strong>disappears from their phone</strong> until it’s dispatched again. Once the new assignment is final, use <strong>Send schedule</strong> (or tick <strong>Dispatched</strong> on the job).</p></div>
    </template>

    <template #details>
      <p>Click any job card to see a summary: property, unit, service, status, scheduled time, work order and job numbers, PO and flags. Click <strong>Open work order</strong> to edit it.</p>
      <HelpImage name="job-details" caption="A job in its work order. Dispatched and Alert are on the right." alt="Work order panel showing a job’s status, schedule, assignee, prices and dispatch boxes" :width="1470" :height="1275" />
      <p>The work order opens with a tab for each job. Each job has these sections:</p>
      <ul>
        <li><strong>Details</strong>: <strong>Status</strong>, <strong>PO number</strong>, <strong>Scheduled</strong> date and time, <strong>Assigned to</strong>, <strong>Cost</strong> and <strong>List price</strong>. On the right, <strong>Dispatched</strong> marks the job as sent to its assignee, and <strong>Alert</strong> flags it as needing attention (a red border on the schedule).</li>
        <li><strong>Notes</strong>: updates for the team. Notes save as soon as you add them. A note added here, or saved to a job from Messages, is an <strong>Office</strong> note, which the property’s Property Managers can read. So can the note a Dispatcher or Admin types when creating a work order or setting up a recurring visit. A translated note shows the English first, with the Spanish underneath.</li>
        <li><strong>Additional items</strong>: extras (add-on service items) done on the job, such as an extra room. You can create a new service item for the property here too.</li>
        <li><strong>Attachments</strong>: photos, including those uploaded from the phone app. Click the upload box or drag images onto it to add PNG, JPEG, GIF or WebP images; a very large photo is made smaller before it’s sent. Type under a photo to give it a <strong>caption</strong>, and use the pencil to replace the picture. With Spanish on, a second box holds the Spanish caption; changing the English translates it again.</li>
        <li><strong>Status history</strong>: every status change, with who made it and when. <strong>System</strong> means it happened automatically.</li>
      </ul>
      <p>Click <strong>Save work order</strong> to save changes to the details.</p>
      <h3>Canceling or deleting</h3>
      <ul>
        <li><strong>Cancel job</strong> keeps the job on the work order, marked <Tag value="Canceled" severity="secondary" />, and takes it off the open queues.</li>
        <li><strong>Remove job</strong> deletes the job, and <strong>Delete</strong> at the bottom deletes the whole work order. Both are permanent. A work order’s only job can’t be removed; delete the work order instead.</li>
      </ul>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Clearing a job’s <strong>Scheduled</strong> date or its <strong>Assigned to</strong> in the work order sends it back to the unscheduled queue and sets it to <strong>New</strong>, just like dragging it off the grid.</p></div>
    </template>

    <template #notes>
      <p>Schedule notes mark a team member’s days for things that aren’t jobs, such as vacation, training or “no more work today”. They appear as dashed cards on each day they cover.</p>
      <ol>
        <li>Click the <i class="pi pi-file-edit text-xs" /> <strong>note</strong> button in the toolbar.</li>
        <li>Choose the <strong>Team member</strong>.</li>
        <li>Set the <strong>From</strong> date. For a note over several days, also set <strong>Through</strong>, the last day it covers.</li>
        <li>Type the <strong>Note</strong> (up to 128 characters) and click <strong>Add note</strong>.</li>
      </ol>
      <p>To change or remove a note, click it on the grid. Edit it and click <strong>Save note</strong>, or click <strong>Delete</strong> to remove it from every day it covers.</p>
    </template>

    <template #team>
      <p>Admins can click a team member’s <strong>name</strong> on the left of the grid to open their details without leaving the scheduler. From there you can change their roles, <strong>scheduler color</strong>, <strong>user types</strong> and <strong>properties</strong>, and see their text message history.</p>
      <p>When you close the panel, the scheduler reloads so any changes show up right away. For example, a new user type may move them in or out of your current filter.</p>
    </template>

    <template #inbox>
      <p>The <i class="pi pi-bell text-xs" /> <strong>bell</strong> in the top bar collects what happens in the field, for Admins and Dispatchers:</p>
      <HelpImage name="inbox" caption="The inbox, open beside the scheduler." alt="Inbox panel listing three conversations, the newest unread" :width="2250" :height="1215" />
      <ul>
        <li>a technician <strong>replies</strong> to a message,</li>
        <li>a technician <strong>declines</strong> a job, which then needs reassigning,</li>
        <li>a technician <strong>adds an extra</strong> to a job.</li>
      </ul>
      <p>Replies are under <strong>Messages</strong>, one row per conversation. Click one to answer, or <strong>New message</strong> to write to someone. Your message shows <strong>Read</strong> once it’s been seen, and translated messages show the English first (see the Users guide).</p>
      <p>Declined jobs and extras are under <strong>Field updates</strong>. Click one to open its work order. On the scheduler or Jobs page it opens right there; from anywhere else it takes you to Jobs.</p>
      <p>The badge counts what you haven’t read. A conversation stays unread until you open it; job events are read once you’ve viewed <strong>Field updates</strong>.</p>
    </template>

    <template #send>
      <p><strong>Send schedule</strong> emails team members their jobs for one day. Admins and Dispatchers can use it.</p>
      <HelpImage name="send-schedule" caption="Not yet sent has ticked the two people with unsent jobs." alt="Send schedule window with a day, four team members and a Send to 2 button" :width="816" :height="953" narrow />
      <ol>
        <li>Click <i class="pi pi-send text-[.8rem]" /> <strong>Send schedule</strong> above the grid. It starts on today; change the <strong>Day</strong> to send another.</li>
        <li>Everyone with jobs that day is listed, with how many jobs they have and how many were already sent. Tick the people who should get their schedule, or use <strong>Not yet sent</strong> to tick everyone with jobs they haven’t been sent.</li>
        <li>Click <strong>Send</strong>. Each person gets an email listing their jobs in order, with the property, address (linked to a map), primary contact, what’s to be done and the job’s notes.</li>
      </ol>
      <p>This is what a team member receives. Someone whose app is in Spanish gets it in Spanish.</p>
      <HelpImage name="email-schedule" caption="The schedule email: one card for each job, in time order." alt="Schedule email listing two jobs with times, properties, work to be done, addresses, contacts and notes" :width="930" :height="1799" narrow />
      <p>The jobs in each email are then marked <strong>Dispatched</strong> and show the send icon on the grid. If someone can’t be sent to (no email address, or no jobs that day) the dialog says so, and their jobs are left as they were. Finished and canceled jobs aren’t included.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Moving a job takes it off dispatch, so after rearranging a day, send that person’s schedule again.</p></div>
    </template>

    <template #day-before>
      <p>A property can be told about its work the day before. Each afternoon its <strong>primary contact</strong> is emailed the next day’s jobs there. It works for any job on the schedule, not only recurring visits.</p>
      <HelpImage name="email-day-before" caption="The day-before notice a property’s primary contact receives." alt="Email listing tomorrow’s two jobs at a property with their times, units, services and extras" :width="930" :height="1002" narrow />
      <h3>Switching it on</h3>
      <ol>
        <li>Open <strong>Properties</strong> and click the property.</li>
        <li>On the <strong>Contacts</strong> tab, add the person with their email address and click the star to make them the <strong>Primary contact</strong>.</li>
        <li>On the <strong>Property info</strong> tab, switch on <strong>Communicate with property</strong> (it is off to begin with) and click <strong>Save property</strong>.</li>
      </ol>
      <h3>What is sent, and when</h3>
      <ul>
        <li>It goes out from 3 PM in your workspace’s time zone, and no later than 9 PM.</li>
        <li>It lists each job’s time, unit, service and extras. It has no gate codes, prices or notes.</li>
        <li>Jobs on Hold, finished and canceled jobs are left out. With no jobs or no contact email, nothing is sent.</li>
        <li>It is sent once per property and day, so changes made after it goes out are not sent again.</li>
        <li>A contact whose app language is Spanish gets it in Spanish, an English one in English, and one with no language recorded gets both.</li>
      </ul>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Replies to this email don’t reach you, and it asks the contact to get in touch with your company directly.</p></div>
    </template>
  </GuideLayout>
</template>
