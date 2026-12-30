<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import ColorPicker from 'primevue/colorpicker'
import AppHeader from '../components/AppHeader.vue'
import { hasAdminRole, INVITE_ROLES, MOBILE_ROLES, type RoleEnum } from '../constants/roles'
import { userColor, userInitials, userName, userRoleNames, userStatus, ROW_COLORS, suggestRowColor, type User, type UserStatus } from '../services/User'
import { invitationService, type InvitationResult, type InvitationStatus } from '../services/InvitationService'
import { userService } from '../services/UserService'
import { billingService } from '../services/BillingService'
import { formatTimestamp } from '../utils/workOrderFormat'
import { persistedRef } from '../utils/persistedRef'
import { isAdmin } from '../session'

const router = useRouter()
/** Inviting is for Admins and Super Admins; a Dispatcher only looks people up. */
const canInvite = ref(false)
isAdmin().then((admin) => { canInvite.value = admin })
const users = ref<User[]>([])
/** The tenant's primary user (billing contact), shown as a tag in the list. */
const primaryUserId = ref<string | null>(null)
const archivedUsers = ref<User[]>([])
const loading = ref(true)
const loadError = ref('')
const search = ref('')
const roleFilter = persistedRef('users-role', 'All roles')
const statusFilter = persistedRef<'All statuses' | UserStatus>('users-status', 'All statuses')
const statuses: Array<'All statuses' | UserStatus> = ['All statuses', 'Active', 'Invited', 'Inactive', 'Archived']
const showingArchived = computed(() => statusFilter.value === 'Archived')
/** The users the list works from. The API returns archived users separately; "All statuses" shows both. */
const shown = computed(() => {
  if (showingArchived.value) return archivedUsers.value
  return statusFilter.value === 'All statuses' ? [...users.value, ...archivedUsers.value] : users.value
})
/** Super Admin is a platform account, not one of the workspace's roles, so the filter leaves it out. */
const roles = ['All roles', ...INVITE_ROLES]
if (!roles.includes(roleFilter.value)) roleFilter.value = 'All roles'

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    ;[users.value, archivedUsers.value] = await Promise.all([userService.list(), userService.list(true)])
    // The tag is a nicety: the list still works when the primary user can't be loaded.
    await loadInviteCount()
    primaryUserId.value = (await billingService.primaryUser().catch(() => null))?.id ?? null
  } catch (reason) {
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load users.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

const filteredUsers = computed(() => {
  // Each word is matched on its own, so "Last First" and "Last, First" find the user too.
  const words = search.value.toLowerCase().split(/[\s,]+/).filter(Boolean)
  return shown.value.filter((user) => {
    const text = `${userName(user)} ${user.email ?? ''} ${user.phone ?? ''} ${user.mobile ?? ''} ${userRoleNames(user).join(' ')}`.toLowerCase()
    const matchesTerm = words.every((word) => text.includes(word))
    const matchesRole = roleFilter.value === 'All roles' || userRoleNames(user).includes(roleFilter.value)
    const matchesStatus = statusFilter.value === 'All statuses' || showingArchived.value || userStatus(user) === statusFilter.value
    return matchesTerm && matchesRole && matchesStatus
  })
})

const activeCount = computed(() => users.value.filter((user) => userStatus(user) === 'Active').length)
/** Invitations sent and not yet accepted or expired (the server counts them; they are not users until accepted). */
const inviteCount = ref(0)
async function loadInviteCount() {
  inviteCount.value = await invitationService.pendingCount().catch(() => inviteCount.value)
}
const adminCount = computed(() => users.value.filter((user) => hasAdminRole(userRoleNames(user))).length)

const inviteOpen = ref(false)
const inviteText = ref('')
const inviteRole = ref<RoleEnum | null>(null)
/** The scheduler row color the invited users start with (`#rrggbb`); a dispatcher or admin can change it later. */
const inviteColor = ref(ROW_COLORS[0])
const inviteColorHex = computed({
  get: () => inviteColor.value.replace('#', ''),
  set: (hex: string) => { inviteColor.value = `#${String(hex).replace('#', '').toLowerCase()}` },
})
const inviting = ref(false)
const inviteError = ref('')
const inviteResults = ref<InvitationResult[]>([])
const inviteLabels: Record<InvitationStatus, string> = { INVITED: 'Invited', ALREADY_MEMBER: 'Already a member', INVALID_EMAIL: 'Invalid email', SEND_FAILED: 'Couldn’t send' }
const inviteEmails = computed(() => inviteText.value.split(/[\s,;]+/).filter(Boolean))

function openInvite() {
  inviteText.value = ''
  inviteRole.value = null
  inviteColor.value = suggestRowColor(users.value)
  inviteError.value = ''
  inviteResults.value = []
  inviteOpen.value = true
}

async function sendInvites() {
  if (inviting.value || !inviteEmails.value.length || !inviteRole.value) return
  inviting.value = true
  inviteError.value = ''
  try {
    inviteResults.value = await invitationService.invite(inviteEmails.value, inviteRole.value, inviteColor.value)
    void loadInviteCount()
    // Leave only the addresses that still need attention, so they can be corrected and sent again.
    inviteText.value = inviteResults.value.filter((item) => item.status === 'INVALID_EMAIL' || item.status === 'SEND_FAILED').map((item) => item.email).join('\n')
  } catch (reason) {
    inviteError.value = reason instanceof Error ? reason.message : 'Unable to send the invitations.'
  } finally {
    inviting.value = false
  }
}

function inviteSeverity(status: InvitationStatus) {
  return status === 'INVITED' ? 'success' : status === 'ALREADY_MEMBER' ? 'secondary' : 'danger'
}

function statusSeverity(status: UserStatus) {
  return status === 'Active' ? 'success' : status === 'Invited' ? 'warn' : 'secondary'
}
</script>

<template>
  <div class="min-h-screen bg-[#f5f7fb] dark:bg-[#0d1016]">
    <AppHeader />

    <main class="mx-auto w-[min(1320px,calc(100%-2rem))] py-[clamp(1.5rem,4vw,3rem)] max-[560px]:w-[calc(100%-1.25rem)]">
      <section class="mb-7 flex items-end justify-between gap-6">
        <div>
          <p class="mb-[.45rem] text-xs font-extrabold tracking-[.12em] text-[#5b63d3] dark:text-[#979ce3] uppercase">Team management</p>
          <h1 class="m-0 text-[clamp(2rem,4vw,3rem)] leading-none tracking-[-.05em]">Users</h1>
          <p class="mt-3 mb-0 text-[#717b8f] dark:text-[#8c94a5] max-[580px]:hidden">Manage your team, roles, and property access.</p>
        </div>
        <Button v-if="canInvite" label="Invite users" icon="pi pi-user-plus" @click="openInvite" />
      </section>

      <Message v-if="loadError" severity="error" :closable="false" class="mb-5">{{ loadError }} <Button label="Try again" text size="small" @click="load" /></Message>
      <div v-else-if="loading" class="grid place-items-center py-16"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" aria-label="Loading users" /></div>

      <template v-else>
      <section class="mb-5 grid grid-cols-3 gap-3 max-[680px]:grid-cols-1">
        <div v-for="stat in [{ icon: 'pi-users', value: activeCount, label: 'Active users', color: 'bg-[#eceeff] dark:bg-[#070a1e] text-[#5962d8] dark:text-[#979de7]' }, { icon: 'pi-envelope', value: inviteCount, label: 'Pending invites', color: 'bg-[#fff2d8] dark:bg-[#2c210b] text-[#b87814] dark:text-[#e9a030]' }, { icon: 'pi-shield', value: adminCount, label: 'Managers & admins', color: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#138c74] dark:text-[#74ecd4]' }].filter((item) => canInvite || item.label !== 'Pending invites')" :key="stat.label" class="flex items-center gap-4 rounded-2xl border border-[#e3e7ef] dark:border-[#252e41] bg-white dark:bg-[#161b26] px-5 py-4 shadow-[0_8px_24px_rgba(30,41,75,.035)]">
          <span :class="['grid h-10 w-10 place-items-center rounded-xl', stat.color]"><i :class="['pi', stat.icon]" /></span>
          <div><strong class="block text-xl tracking-[-.03em]">{{ stat.value }}</strong><small class="text-[#7d8698] dark:text-[#818a9b]">{{ stat.label }}</small></div>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] shadow-[0_12px_35px_rgba(30,41,75,.045)]">
        <div class="flex items-center justify-between gap-3 border-b border-[#e8ebf1] dark:border-[#272f3f] px-5 py-4 max-[760px]:flex-col max-[760px]:items-stretch">
          <div class="relative w-full max-w-[430px] max-[760px]:max-w-none">
            <i class="pi pi-search absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[#8a93a5] dark:text-[#717c91]" />
            <InputText v-model="search" class="w-full !pl-10" placeholder="Search users…" />
          </div>
          <div class="flex gap-2 max-[520px]:grid max-[520px]:grid-cols-2">
            <Select v-model="roleFilter" :options="roles" class="min-w-44 max-[520px]:min-w-0" />
            <Select v-model="statusFilter" :options="statuses" class="min-w-40 max-[520px]:min-w-0" />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[820px] border-collapse text-left">
            <thead class="bg-[#fafbfc] dark:bg-[#0f1215] text-[.7rem] tracking-[.08em] text-[#7d8698] dark:text-[#818a9b] uppercase"><tr><th class="px-5 py-3.5">User</th><th class="px-4 py-3.5">Role</th><th class="px-4 py-3.5">Phone</th><th class="px-4 py-3.5">Status</th><th class="px-4 py-3.5">Last sign-in</th><th class="w-12 px-4 py-3.5" /></tr></thead>
            <tbody>
              <tr v-for="user in filteredUsers" :key="user.id" class="cursor-pointer border-t border-[#edf0f4] dark:border-[#27313f] transition-colors hover:bg-[#f8f9fd]" @click="router.push(`/users/${user.id}`)">
                <td class="px-5 py-4"><div class="flex items-center gap-3"><img v-if="user.image" :src="user.image" alt="" class="h-10 w-10 shrink-0 rounded-full object-cover"><span v-else class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold text-white" :style="{ background: userColor(user) }">{{ userInitials(user) }}</span><div><strong class="block text-sm">{{ userName(user) }}<Tag v-if="user.id === primaryUserId" value="Primary user" severity="info" class="ml-2 align-middle" /></strong><span class="mt-1 block text-xs text-[#7d8698] dark:text-[#818a9b]">{{ user.email }}</span></div></div></td>
                <td class="px-4 py-4"><strong class="text-sm font-semibold">{{ userRoleNames(user).join(', ') || '—' }}</strong></td>
                <td class="px-4 py-4 text-sm text-[#5f687b] dark:text-[#8890a3]">{{ user.phone || user.mobile || '—' }}</td>
                <td class="px-4 py-4"><Tag :value="userStatus(user)" :severity="statusSeverity(userStatus(user))" /></td>
                <td class="px-4 py-4 text-sm text-[#697386] dark:text-[#7e879a]">{{ user.lastLogin ? formatTimestamp(user.lastLogin) : 'Never' }}</td>
                <td class="px-4 py-4"><Button icon="pi pi-chevron-right" severity="secondary" text rounded aria-label="View user" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!filteredUsers.length" class="px-6 py-16 text-center"><span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#f0f2f7] dark:bg-[#111318] text-[#7e8799] dark:text-[#80899a]"><i class="pi pi-search" /></span><strong class="mt-4 block">No users found</strong><p class="mt-1 text-sm text-[#858ea0] dark:text-[#778195]">Try changing your search or filters.</p></div>
        <div class="border-t border-[#e8ebf1] dark:border-[#272f3f] px-5 py-3 text-xs text-[#858ea0] dark:text-[#778195]">Showing {{ filteredUsers.length }} of {{ shown.length }} {{ showingArchived ? 'archived users' : 'users' }}</div>
      </section>
      </template>

      <Dialog v-model:visible="inviteOpen" modal header="Invite users" :style="{ width: '34rem', maxWidth: 'calc(100vw - 2rem)' }">
        <p class="mt-0 mb-3 text-sm leading-6 text-[#667085] dark:text-[#7f889d]">Enter up to 50 email addresses, separated by commas, spaces or new lines. Each person gets a link to register for your workspace. Links expire after a week.</p>
        <Textarea v-model="inviteText" rows="5" class="w-full" placeholder="jane@example.com, sam@example.com" :disabled="inviting" auto-resize />
        <label class="mt-4 grid gap-1 text-sm font-semibold">Role
          <Select v-model="inviteRole" :options="INVITE_ROLES" placeholder="Choose a role" class="w-full" :disabled="inviting" />
          <span class="font-normal text-[#7d8698] dark:text-[#818a9b]">{{ inviteRole && MOBILE_ROLES.includes(inviteRole) ? 'They get a registration link and the mobile app download links.' : 'Given to everyone in this batch when they register.' }}</span>
        </label>
        <div class="mt-4 grid gap-2 text-sm font-semibold">Scheduler color
          <div class="flex flex-wrap items-center gap-2">
            <button v-for="color in ROW_COLORS" :key="color" type="button" :aria-label="`Use ${color}`" :disabled="inviting" class="h-7 w-7 cursor-pointer rounded-full border-2 border-solid p-0" :class="color === inviteColor ? 'border-[#4e58c4] dark:border-[#878ed7]' : 'border-[#e2e6ef] dark:border-[#242d42]'" :style="{ backgroundColor: color }" @click="inviteColor = color" />
            <ColorPicker v-model="inviteColorHex" format="hex" :disabled="inviting" aria-label="Custom scheduler color" />
          </div>
          <span class="font-normal text-[#7d8698] dark:text-[#818a9b]">Starting color of their row on the scheduler, given to everyone in this batch. It can be changed later from the user’s page.</span>
        </div>
        <Message v-if="inviteError" severity="error" :closable="false" class="mt-4">{{ inviteError }}</Message>
        <ul v-if="inviteResults.length" class="mt-4 mb-0 grid list-none gap-2 p-0">
          <li v-for="item in inviteResults" :key="item.email" class="flex items-center justify-between gap-3 text-sm"><span class="break-all">{{ item.email }}</span><Tag :value="inviteLabels[item.status]" :severity="inviteSeverity(item.status)" /></li>
        </ul>
        <template #footer>
          <Button :label="inviteResults.length ? 'Done' : 'Cancel'" severity="secondary" text :disabled="inviting" @click="inviteOpen = false" />
          <Button :label="inviteEmails.length > 1 ? `Send ${inviteEmails.length} invitations` : 'Send invitation'" icon="pi pi-send" :loading="inviting" :disabled="!inviteEmails.length || !inviteRole" @click="sendInvites" />
        </template>
      </Dialog>
    </main>
  </div>
</template>
