<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'overview', title: 'The dashboard at a glance', icon: 'pi-home' },
  { id: 'activity', title: 'Recent activity', icon: 'pi-history' },
  { id: 'access', title: 'Current access', icon: 'pi-shield' },
  { id: 'header', title: 'The top bar', icon: 'pi-bars' },
]
</script>

<template>
  <GuideLayout eyebrow="Dashboard" :sections="sections" to="/" action="Open dashboard">
    <template #overview>
      <p>The dashboard is the first page you see after signing in. Click the logo at the top left to come back to it from anywhere.</p>
      <HelpImage name="dashboard" caption="The dashboard, with sample data." alt="Dashboard with three summary cards, recent activity and current access" :width="1920" :height="1275" />
      <h3>Summary cards</h3>
      <ul>
        <li><strong>Active properties</strong>: how many properties aren’t archived, and how many were added this month.</li>
        <li><strong>Open jobs</strong>: jobs across your properties that are still waiting on scheduling or a technician. Jobs that are Serviced, Reviewed, Ready to Bill, Invoiced, Complete, Canceled or Archived don’t count. Declined jobs do, because they need reassigning.</li>
        <li><strong>Completed this week</strong>: jobs finished so far this week (archived jobs aren’t included).</li>
      </ul>
      <h3>Shortcuts</h3>
      <ul>
        <li><strong>Open scheduler</strong> takes you to this week’s schedule.</li>
        <li><strong>Getting started</strong> opens the setup checklist on the Help page.</li>
        <li>The <strong>Tenant</strong> box shows the workspace you’re signed in to.</li>
      </ul>
    </template>

    <template #activity>
      <p><strong>Recent activity</strong> lists the latest changes to your work orders, newest first. Each row shows what happened, who did it, the property and unit, and how long ago.</p>
      <ul>
        <li><i class="pi pi-plus text-xs text-[#5962d8] dark:text-[#979de7]" /> work orders created and jobs added</li>
        <li><i class="pi pi-check text-xs text-[#148b75] dark:text-[#75ebd5]" /> job and work order status changes</li>
        <li><i class="pi pi-user-plus text-xs text-[#5962d8] dark:text-[#979de7]" /> jobs assigned to someone</li>
        <li><i class="pi pi-calendar text-xs text-[#bb7914] dark:text-[#e9a132]" /> jobs scheduled or unscheduled</li>
        <li><i class="pi pi-comment text-xs text-[#bb7914] dark:text-[#e9a132]" /> notes and <i class="pi pi-paperclip text-xs text-[#bb7914] dark:text-[#e9a132]" /> attachments added</li>
      </ul>
      <p>Click a row to open that work order on the <strong>Jobs</strong> page. Hover over the time to see the exact date and time.</p>
    </template>

    <template #access>
      <p><strong>Current access</strong> shows who you’re signed in as: your email, the workspace, and your <strong>roles</strong> in it. Your roles decide which pages and buttons you see. For example, only Admins and Dispatchers see <strong>Settings</strong>.</p>
      <p>If you’re missing access you need, ask an Admin in your workspace to change your roles on the <strong>Users</strong> page.</p>
    </template>

    <template #header>
      <p>The bar at the top of every page has:</p>
      <ul>
        <li><strong>Menu links</strong>: Scheduler, Properties, Jobs, Reports (Admins, Dispatchers and Property Managers), Users and Settings (Admins and Dispatchers). On a small screen they show as icons.</li>
        <li><strong>Workspace switcher</strong>: shown only if you have a role in more than one workspace. Pick another one to switch; the page reloads in that workspace.</li>
        <li><i class="pi pi-bell text-xs" /> <strong>Inbox</strong> (Admins and Dispatchers): what technicians do in the field, such as replies, declined jobs and extras added. You can also send and answer messages there.</li>
        <li><i class="pi pi-question-circle text-xs" /> <strong>Help</strong>: these guides.</li>
        <li><i class="pi pi-comments text-xs" /> <strong>Text messages</strong>: your own text message settings (see the Settings guide).</li>
        <li><strong>Sign out</strong>.</li>
      </ul>
    </template>
  </GuideLayout>
</template>
