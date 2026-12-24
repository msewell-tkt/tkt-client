<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'overview', title: 'The reports page', icon: 'pi-chart-bar' },
  { id: 'aging', title: 'Open jobs aging', icon: 'pi-hourglass' },
  { id: 'ready', title: 'Ready to Bill', icon: 'pi-dollar' },
]
</script>

<template>
  <GuideLayout eyebrow="Reports" :sections="sections" to="/reports" action="Open reports">
    <template #overview>
      <p>The <strong>Reports</strong> page has one tab per report. Each report has a <strong>property</strong> filter, which the page remembers, and a <i class="pi pi-refresh text-xs" /> <strong>refresh</strong> button. Clicking a job in a report opens its work order, as on the Jobs page.</p>
      <ul>
        <li><strong>Admins and Dispatchers</strong> see every report.</li>
        <li><strong>Property Managers</strong> see <strong>Open jobs aging</strong> for the properties they’re linked to. Ready to Bill shows cost and margin, so it’s for the office only.</li>
      </ul>
      <p>The address of each tab (for example <code>/reports?report=ready</code>) opens that report directly, so you can bookmark it.</p>
    </template>

    <template #aging>
      <p><strong>Open jobs aging</strong> shows which open jobs have been sitting in their status the longest, so nothing gets stuck. Open means New, Assigned, Confirmed, Hold, Declined or Go Back, the same jobs the dashboard counts.</p>
      <HelpImage name="report-aging" caption="Open jobs by status and by how long they’ve been in it." alt="Open jobs aging report with summary cards and a table of statuses by age" :width="1920" :height="1275" />
      <ul>
        <li><strong>Summary</strong>: open jobs, how many have been in their status more than 7 days, how many are unassigned or unscheduled, and the oldest.</li>
        <li><strong>Table</strong>: one row per status, with how many jobs have been in it 0–2, 3–7, 8–14 or 15+ days, colored from fresh to old. <strong>Avg</strong> is the average days in that status, which shows where work tends to stall.</li>
        <li><strong>Click any number</strong> to list those jobs below the table, longest in status first. Click it again, or <strong>Show all</strong>, to list every open job.</li>
      </ul>
      <p>Days count from when the job <strong>entered</strong> its current status. Moving it in the scheduler, adding notes or other edits don’t restart the count; only a change of status does.</p>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Check the <strong>Hold</strong> and <strong>Declined</strong> rows in the 8+ day columns regularly. Those jobs are waiting on the office, not the technician.</p></div>
    </template>

    <template #ready>
      <p><strong>Ready to Bill</strong> lists every job marked Ready to Bill, grouped by property, so whoever does invoicing has one queue to work from.</p>
      <HelpImage name="report-ready" caption="Ready to Bill with one property’s jobs ticked." alt="Ready to Bill report with totals and buttons to export, send to QuickBooks or mark invoiced" :width="1920" :height="1275" />
      <ul>
        <li><strong>Summary</strong>: jobs ready, the amount to bill, cost, margin, and how long the oldest job has been waiting.</li>
        <li><strong>Bill</strong> for each job is its list price plus the list prices of its extras; <strong>Cost</strong> is worked out the same way. Each property shows its own subtotal.</li>
        <li><strong>Waiting</strong> is how many days since the job became Ready to Bill. Jobs waiting more than 7 days are shown in orange.</li>
      </ul>
      <p>If an Admin has connected QuickBooks Online, tick the jobs, click <strong>Send to QuickBooks</strong> and confirm. One invoice is made per property and the jobs change to Invoiced. Any that couldn’t be sent are listed with the reason.</p>
      <p>To invoice another way:</p>
      <ol>
        <li>Tick the jobs you’re billing, or tick a property’s box to select all of its jobs.</li>
        <li>Click <strong>Export selected</strong> to download them as a spreadsheet (CSV) for your invoicing system. With nothing ticked, <strong>Export all</strong> downloads every job in the report.</li>
        <li>Once the invoices go out, click <strong>Mark Invoiced</strong> and confirm. Those jobs change to Invoiced and leave the report.</li>
      </ol>
    </template>
  </GuideLayout>
</template>
