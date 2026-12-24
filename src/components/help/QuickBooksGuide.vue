<script setup lang="ts">
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'overview', title: 'How it works', icon: 'pi-info-circle' },
  { id: 'settings', title: 'Settings', icon: 'pi-cog' },
  { id: 'sending', title: 'Sending jobs', icon: 'pi-send' },
  { id: 'invoices', title: 'Sent invoices and fixes', icon: 'pi-receipt' },
]
</script>

<template>
  <GuideLayout eyebrow="QuickBooks" :sections="sections" to="/settings/quickbooks" action="Open QuickBooks settings">
    <template #overview>
      <p>Turnkey Tracker can turn <strong>Ready to Bill</strong> jobs into invoices in your <strong>QuickBooks Online</strong> company.</p>
      <ul>
        <li>One invoice is made for each <strong>property</strong>, with a line for each job and each of its extras, at list price. Lines show the work order, job, unit and PO.</li>
        <li>The property is the QuickBooks <strong>customer</strong>. A customer with the same name is used; otherwise one is created with the property’s address.</li>
        <li>Jobs on a created invoice change to <strong>Invoiced</strong>.</li>
        <li>No tax is set and payments aren’t read back, so handle both in QuickBooks.</li>
      </ul>
      <p><strong>Admins</strong> set up the connection. <strong>Admins and Dispatchers</strong> send jobs.</p>
    </template>

    <template #settings>
      <p>Admins open <strong>Settings</strong>, then <strong>QuickBooks</strong>.</p>
      <HelpImage name="quickbooks" caption="The QuickBooks page in Settings, connected to a sample company." alt="QuickBooks settings with the connection at the top and app keys below" :width="1920" :height="1275" />
      <h3>App keys</h3>
      <p>These come from an app at developer.intuit.com. If the page says Turnkey Tracker’s own app is used, you can skip them.</p>
      <ol>
        <li>Add the <strong>redirect URI</strong> shown on the page to your Intuit app.</li>
        <li>Enter the <strong>Client ID</strong> and <strong>Client secret</strong>, and choose <strong>Production</strong> or <strong>Sandbox</strong> to match them. Sandbox is Intuit’s test company.</li>
        <li>Click <strong>Save keys</strong>.</li>
      </ol>
      <p>The secret is never shown again; leave it blank to keep it. Changing the client ID or environment, or removing the keys, disconnects QuickBooks.</p>
      <h3>Connecting</h3>
      <ol>
        <li>Click <strong>Connect to QuickBooks</strong> and approve access at Intuit. You’re brought back to the page.</li>
        <li>Choose the <strong>Product or service</strong> that every invoice line is booked to. Nothing can be sent until you do.</li>
      </ol>
      <p>If the connection expires, click <strong>Reconnect</strong>. <strong>Disconnect</strong> stops sending; invoices already in QuickBooks stay there.</p>
    </template>

    <template #sending>
      <ol>
        <li>Open <strong>Reports</strong>, then <strong>Ready to Bill</strong>.</li>
        <li>Tick the jobs to bill, up to 200 at a time.</li>
        <li>Click <strong>Send to QuickBooks</strong>, check the total and company, then click <strong>Send</strong>.</li>
      </ol>
      <p>The numbers of the new invoices are shown. Jobs that couldn’t be sent are listed with the reason. The button appears only once QuickBooks is connected.</p>
      <HelpImage name="report-ready" caption="Tick the jobs, then click Send to QuickBooks." alt="Ready to Bill report with two jobs ticked and the Send to QuickBooks button" :width="1920" :height="1275" />
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>If QuickBooks doesn’t answer, send the same jobs again. This finishes the first attempt without creating a second invoice.</p></div>
    </template>

    <template #invoices>
      <p><strong>Sent invoices</strong>, on the QuickBooks settings page, lists the latest 100 with their property, jobs, date and total. <strong>Not confirmed by QuickBooks</strong> means it never answered: send those jobs again.</p>
      <h3>Billing a voided invoice again</h3>
      <ol>
        <li>Void or delete the invoice in QuickBooks.</li>
        <li>Click <strong>Forget</strong> beside it under Sent invoices, noting its jobs.</li>
        <li>Change those jobs back to <strong>Ready to Bill</strong>, then send them again.</li>
      </ol>
      <p>Forgetting changes nothing in QuickBooks, so skipping the first step bills the jobs twice.</p>
    </template>
  </GuideLayout>
</template>
