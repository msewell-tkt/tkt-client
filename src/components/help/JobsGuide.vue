<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'list', title: 'The jobs list', icon: 'pi-list' },
  { id: 'find', title: 'Searching and filtering', icon: 'pi-search' },
  { id: 'sort', title: 'Sorting', icon: 'pi-sort-alt' },
  { id: 'open', title: 'Opening and creating work orders', icon: 'pi-file-edit' },
  { id: 'status', title: 'Changing status in bulk', icon: 'pi-sync' },
  { id: 'recurring', title: 'Recurring visits', icon: 'pi-replay' },
]
</script>

<template>
  <GuideLayout eyebrow="Jobs" :sections="sections" to="/jobs" action="Open jobs">
    <template #list>
      <p>The <strong>Jobs</strong> page lists every job in your workspace, scheduled or not. Use it to find a job quickly, check where things stand, or update many jobs at once. The scheduler shows only one week.</p>
      <HelpImage name="jobs" caption="The jobs list with three jobs ticked, ready for Change Status." alt="Jobs page with search, filters, sortable columns and three selected jobs" :width="1920" :height="1275" />
      <p>Each row shows:</p>
      <ul>
        <li><strong>Property</strong>, with the work order number (WO #) and job number underneath.</li>
        <li><strong>Scheduled</strong> date and <strong>Unit</strong>.</li>
        <li><strong>Status</strong>, in the status’s color.</li>
        <li><strong>Assigned to</strong>: the team member, or “Unassigned”.</li>
        <li><strong>Dispatched</strong>: whether the job has been sent to its team member. Technicians only see dispatched jobs in the mobile app.</li>
        <li><strong>Desc</strong>: the service item.</li>
        <li><strong>Last updated</strong>: how long ago the job changed. Hover over it for the exact time.</li>
      </ul>
      <p>The total number of matching jobs is shown at the top right. The list loads 50 at a time; click <strong>Load more</strong> at the bottom to see the next 50.</p>
    </template>

    <template #find>
      <ul>
        <li><strong>Search</strong>: type a job or work order number, unit, property, service or technician name. The list updates as you type.</li>
        <li><strong>Property</strong>: show only one property’s jobs.</li>
        <li><strong>Status</strong>: show only jobs in one status, such as Declined or Ready to Bill. Jobs left untouched for 90 days are under <strong>Archived</strong>, except work still waiting to be invoiced.</li>
      </ul>
      <p>Search and filters work together, and the page remembers them the next time you open it.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>To find everything waiting to be billed, choose <strong>Ready to Bill</strong> under Status, then tick all the jobs and change them to <strong>Invoiced</strong> once the invoices go out. <strong>Reports → Ready to Bill</strong> does the same with totals per property and a spreadsheet export.</p></div>
    </template>

    <template #sort>
      <p>Click any column heading to sort by it, and click it again to reverse the order. The arrow next to the heading shows the current order.</p>
      <ul>
        <li><strong>Last updated</strong>, <strong>Scheduled</strong> and <strong>Dispatched</strong> sort newest or “Yes” first.</li>
        <li>The other columns sort A to Z.</li>
      </ul>
      <p>On a narrow screen the headings are hidden; use the <strong>Sort by</strong> dropdown and the arrow button next to it instead. Your sort order is remembered.</p>
    </template>

    <template #open>
      <p>Click a row to open its <strong>work order</strong> in a panel on the right. You can change the property and unit details, add jobs, and edit each job’s status, schedule, assignee, prices, notes, additional items and attachments. These are the same as on the scheduler; see <strong>Using the scheduler → Job details and editing</strong>.</p>
      <p>Click <strong>New work order</strong> at the top of the page to create one. Jobs without a date and a team member go to the scheduler’s unscheduled queue.</p>
      <p>Links from <strong>Recent activity</strong> on the dashboard and from the inbox open the work order here.</p>
    </template>

    <template #status>
      <p>Admins and Dispatchers can change the status of many jobs at once:</p>
      <ol>
        <li>Tick the box at the start of each job. The box in the heading row ticks every job loaded so far.</li>
        <li>Click <strong>Change Status</strong> in the bar that appears above the list.</li>
        <li>Choose the new status and click <strong>Change Status</strong>.</li>
      </ol>
      <p>A message confirms how many jobs changed, and how many already had that status. Ticks are kept when you click <strong>Load more</strong>, but cleared when you change the search or filters. Click <strong>Clear</strong> to untick everything.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>The scheduler’s unscheduled queue shows only <strong>New</strong> jobs. Moving an unscheduled job to another status takes it out of the queue, so schedule it first.</p></div>
    </template>

    <template #recurring>
      <p>For work that comes round, such as maid or hotel service, Admins and Dispatchers can set up a <strong>recurring visit</strong> instead of creating each work order by hand.</p>
      <ol>
        <li>On the Jobs page, click <strong>Recurring visits</strong>, then <strong>New recurring visit</strong>, and choose the property, unit or room, job type and, if you like, a team member.</li>
        <li>Choose how it repeats: every day or every few days; on chosen weekdays every week or every few weeks; or monthly, on a date or on a weekday such as the second Tuesday.</li>
        <li>Set the time, the start date and, if it should stop, an end date.</li>
        <li>Click <strong>Save</strong>.</li>
      </ol>
      <p>Each visit becomes its own work order with one job, created 14 days ahead unless you choose otherwise. With a team member it lands on their day in the scheduler; without one it waits in the unscheduled queue. Dates before today are never filled in.</p>
      <ul>
        <li>To <strong>skip or move one visit</strong> (the client is away, say), click <strong>Upcoming</strong> on the schedule, then <strong>Skip</strong> or <strong>Move</strong>. Skipping a visit that already has a work order sets its job to Canceled; <strong>Restore</strong> brings it back. Moving a visit that isn’t created yet creates its work order right away. The rest of the schedule stays the same.</li>
        <li>To <strong>pause</strong> a schedule, switch it off. Work orders already created stay; delete any you don’t want.</li>
        <li>To <strong>tell the client the day before</strong> (see <strong>Day-before notices to properties</strong> in the Scheduler guide), open the property and switch on <strong>Communicate with property</strong> (it is off to begin with). Each afternoon its primary contact is emailed the next day’s jobs, with times, units and services. It works for any job, recurring or not. Changes made after the email has gone are not sent again, so let the client know yourself.</li>
        <li><strong>Editing</strong> a schedule doesn’t change work orders already created. The new pattern starts after the last of them.</li>
      </ul>
    </template>
  </GuideLayout>
</template>
