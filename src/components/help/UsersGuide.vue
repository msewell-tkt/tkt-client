<script setup lang="ts">
import Tag from 'primevue/tag'
import GuideLayout from './GuideLayout.vue'
import HelpImage from './HelpImage.vue'
import type { GuideSection } from './guide'

const sections: GuideSection[] = [
  { id: 'list', title: 'The users list', icon: 'pi-users' },
  { id: 'invite', title: 'Inviting users', icon: 'pi-user-plus' },
  { id: 'profile', title: 'A user’s page', icon: 'pi-id-card' },
  { id: 'access', title: 'Roles, properties and user types', icon: 'pi-shield' },
  { id: 'messages', title: 'Messages', icon: 'pi-comments' },
  { id: 'primary', title: 'Primary user', icon: 'pi-star' },
  { id: 'remove', title: 'Archiving and removing', icon: 'pi-user-minus' },
]
</script>

<template>
  <GuideLayout eyebrow="Users" :sections="sections" to="/users" action="Open users">
    <template #list>
      <p>The <strong>Users</strong> page lists everyone in your workspace. The cards at the top count <strong>Active users</strong>, <strong>Pending invites</strong> (sent but not yet accepted) and <strong>Managers &amp; admins</strong>.</p>
      <HelpImage name="users" caption="The Users page." alt="Users page with counts, search, filters and a list of team members" :width="1920" :height="1275" />
      <p>Each row shows the person’s name and email, roles, phone, status and last sign-in. The workspace’s billing contact is tagged <Tag value="Primary user" severity="info" />.</p>
      <h3>Statuses</h3>
      <ul>
        <li><Tag value="Active" severity="success" />: can sign in.</li>
        <li><Tag value="Invited" severity="warn" />: hasn’t signed in yet.</li>
        <li><Tag value="Inactive" severity="secondary" />: has signed in before but the account isn’t active now.</li>
        <li><Tag value="Archived" severity="secondary" />: can’t sign in to this workspace. Archived users show under <strong>All statuses</strong>; choose <strong>Archived</strong> in the status filter to see only them.</li>
      </ul>
      <h3>Finding someone</h3>
      <p>Search by name, email, phone or role, or use the <strong>role</strong> and <strong>status</strong> dropdowns. The page remembers your search and filters. Click a row to open that user’s page.</p>
    </template>

    <template #invite>
      <p>Click <strong>Invite users</strong>, enter up to 50 email addresses, choose a <strong>Role</strong> and a <strong>Scheduler color</strong>, and click <strong>Send invitation</strong>. Everyone in one batch gets the same role and color.</p>
      <HelpImage name="invite" caption="The Invite users window." alt="Invite users window with a box for email addresses, a role list and scheduler colors" :width="816" :height="921" narrow />
      <p>Technicians, QA and Property Managers also get links to download the mobile app. Admins and Dispatchers get a web registration link only. Admins, Dispatchers, Technicians and QA count against your license’s per-seat total; Property Manager users are free.</p>
      <p>For the full walkthrough, including what the invited person sees, see <strong>Getting started</strong> steps 4 and 5.</p>
    </template>

    <template #profile>
      <p>A user’s page has everything about them in one place. Admins can change it; changes save as soon as you make them. Dispatchers can view it and change only the <strong>Account</strong> details.</p>
      <HelpImage name="user-page" caption="The top of a user’s page." alt="A technician’s page with profile information and account details" :width="1920" :height="783" />
      <ul>
        <li><strong>Profile information</strong>: name, email, phone, mobile and address. Click <strong>Edit</strong> to change them.</li>
        <li><strong>Scheduler color</strong>: the background of their row on the scheduler. Pick a color or click <strong>Clear</strong> for none.</li>
        <li><strong>Account</strong>: last sign-in, whether their phone app is on Android or iPhone, when they joined, when they accepted the terms, whether they’ve opted in to text messages, and their user ID (useful for support). Click <strong>Edit</strong> to change the last sign-in or to opt them out of text messages.</li>
      </ul>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>On the scheduler, Admins and Dispatchers can click a team member’s name to open this same page in a side panel.</p></div>
    </template>

    <template #access>
      <ul>
        <li><strong>Roles</strong>: what the user can do. A user can have several.</li>
        <li><strong>Properties</strong>: shown for Property Managers only. Link each one to the properties they manage; give the role first to see this section.</li>
        <li><strong>User types</strong>: the scheduling groups the user belongs to, such as “Painters”. The scheduler’s type filter uses them.</li>
      </ul>
      <p>See <strong>Getting started → Set up your users</strong> for what each role is for.</p>
    </template>

    <template #messages>
      <p>Messages live in the inbox: the <i class="pi pi-bell text-xs" /> bell in the top bar. Admins and Dispatchers can use it.</p>
      <ol>
        <li>Click <strong>New message</strong> and choose who it’s <strong>to</strong>.</li>
        <li>Type your message and add photos if needed. A very large photo is made smaller before it’s sent.</li>
        <li>Click <strong>Send</strong>.</li>
      </ol>
      <p>A technician can also copy a job note to you when they save it. That message shows <strong>View job note</strong>, which opens the work order on that job’s Notes tab with the note highlighted.</p>
      <p>The inbox’s <strong>Messages</strong> tab lists every conversation with its latest message, newest first. Click one to read it and reply. Click <strong>Load older messages</strong> to see further back.</p>
      <HelpImage name="inbox-conversation" caption="A conversation in the inbox, with read and translated messages." alt="Inbox conversation showing each message in English with Spanish beneath, and Read on messages from the office" :width="768" :height="1410" narrow />
      <p>A message from the office shows <strong>Read</strong> once the person has opened their messages in the phone app, or has seen it in the job’s notes there.</p>
      <p>A message typed on a phone set to Spanish shows in English with the Spanish underneath, usually within a minute. Office messages are translated into Spanish too, when the workspace has Spanish on or the person’s phone is set to Spanish.</p>
      <p>To write about a job, open the job’s notes, type the note, tick <strong>Copy to Messages</strong> and choose who gets it. The assigned technician is picked for you.</p>
      <p>When a conversation includes a recent job note, from you or from them, a ticked box above <strong>Send</strong> names that job, and your reply is added to its notes too. Untick it for messages about something else.</p>
      <h3>Text message opt-in</h3>
      <p>People only get text messages if they opted in. Their choice shows under <strong>Account → Text messages</strong>. If someone asks to stop, click <strong>Opt out</strong> there. Only the person can opt themselves back in, from the <i class="pi pi-comments text-xs" /> button in the top bar.</p>
    </template>

    <template #primary>
      <p>The <strong>primary user</strong> is the workspace’s billing contact; billing notices go to their email. It must be an active Admin.</p>
      <p>To change it, open another Admin’s page and click <strong>Make primary user</strong>. If the primary user is archived or loses the Admin role, the role passes to another Admin automatically.</p>
    </template>

    <template #remove>
      <p>At the bottom of a user’s page there are two ways to take away someone’s access:</p>
      <ul>
        <li><strong>Archive user</strong>: they can no longer sign in to this workspace (any other workspace they belong to is unaffected), but their roles and property links are kept. Choose <strong>Archived</strong> in the status filter to find them, then click <strong>Restore user</strong> to bring them back as they were.</li>
        <li><strong>Remove from workspace</strong>: they lose access to this workspace, along with their roles and property links here. Their account and job history are kept, and they can still use any other workspaces they belong to. To bring them back, invite them again.</li>
      </ul>
      <div class="help-tip"><i class="pi pi-lightbulb" /><p>Use <strong>Archive</strong> for someone who might come back, such as a seasonal technician. Use <strong>Remove</strong> for someone who has left for good.</p></div>
    </template>
  </GuideLayout>
</template>
