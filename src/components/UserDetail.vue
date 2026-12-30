<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import ColorPicker from 'primevue/colorpicker'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import MultiSelect from 'primevue/multiselect'
import ProgressSpinner from 'primevue/progressspinner'
import Tag from 'primevue/tag'
import ToggleSwitch from 'primevue/toggleswitch'
import { hasDispatcherRole, ROLES, RoleEnum } from '../constants/roles'
import { canBePrimaryUser, userColor, userInitials, userName, userRoleNames, userStatus, type User, type UserStatus } from '../services/User'
import { propertyService } from '../services/PropertyService'
import { billingService } from '../services/BillingService'
import { dashboardService } from '../services/DashboardService'
import { tenantService, type TenantSummary } from '../services/TenantService'
import { userService, type AccountChanges, type UserProperty, type UserRecord, type UserType } from '../services/UserService'
import { fromWallDate, toWallDate } from '../utils/timeZone'
import { formatTimestamp } from '../utils/workOrderFormat'
import UserRecordDialog from './UserRecordDialog.vue'

/** One user of the workspace and everything an admin can change about them; a Dispatcher can only change the account. Give it a `key` to switch users. */
const props = defineProps<{ userId: string }>()
/** `removed`: taken out of the workspace. `back`: leaving the "not found" message. */
const emit = defineEmits<{ removed: []; back: [] }>()

const user = ref<User | null>(null)
const allProperties = ref<UserProperty[]>([])
const linked = ref<UserProperty[]>([])
const allUserTypes = ref<UserType[]>([])
const userTypes = ref<UserType[]>([])
const allTenants = ref<TenantSummary[]>([])
const userTenants = ref<TenantSummary[]>([])
const currentTenantId = ref('')
const currentUserId = ref('')
/** The tenant's primary user, its billing contact. */
const primaryUserId = ref<string | null>(null)
const isSuperAdmin = ref(false)
/** Admin or Super Admin. */
const isAdmin = ref(false)
/** Dispatcher, Admin or Super Admin. */
const canEditAccount = ref(false)
const loading = ref(true)
const loadError = ref('')
const actionError = ref('')
const busy = ref(false)
const removeOpen = ref(false)

onMounted(async () => {
  try {
    const matches = (item: User) => item.id === props.userId
    const session = await dashboardService.load()
    isSuperAdmin.value = session.roles.includes(RoleEnum.SUPER_ADMIN)
    isAdmin.value = isSuperAdmin.value || session.roles.includes(RoleEnum.ADMIN)
    canEditAccount.value = hasDispatcherRole(session.roles)
    currentTenantId.value = session.tid
    currentUserId.value = session.id
    const found = (await userService.list()).find(matches) ?? (await userService.list(true)).find(matches) ?? null
    user.value = found
    if (!found) return
    const [properties, view, types, mine] = await Promise.all([userService.properties(found.id), propertyService.list(), userService.userTypes(), userService.userTypesOf(found.id)])
    linked.value = properties
    allUserTypes.value = types
    userTypes.value = mine
    await refreshPrimary()
    if (isSuperAdmin.value) [allTenants.value, userTenants.value] = await Promise.all([tenantService.list(), userService.tenantsOf(found.id)])
    allProperties.value = view.properties.flatMap((item) => (item.id && !item.archived ? [{ id: item.id, name: item.name }] : []))
  } catch (reason) {
    loadError.value = reason instanceof Error ? reason.message : 'Couldn’t load the user.'
  } finally {
    loading.value = false
  }
})

/** Reloads who the primary user is: the API passes it on when its user is archived or loses the Admin role. */
async function refreshPrimary() {
  primaryUserId.value = (await billingService.primaryUser().catch(() => null))?.id ?? null
}

/** An admin or dispatcher opts the user out of text messages when they ask; opting in is only for the user. */
async function optOutOfTextMessages() {
  const current = user.value
  if (!current || busy.value) return
  await change(async () => {
    const saved = await userService.updateAccount(current.id, { smsTransactional: false })
    current.smsTransactional = saved.smsTransactional ?? false
    current.smsConsentAt = saved.smsConsentAt ?? null
  }, 'Unable to opt the user out.')
}

/** Runs a change, shows its error, and leaves the page as it was when it fails. */
async function change(action: () => Promise<void>, fallback: string) {
  if (busy.value) return
  busy.value = true
  actionError.value = ''
  try {
    await action()
  } catch (reason) {
    actionError.value = reason instanceof Error ? reason.message : fallback
  } finally {
    busy.value = false
  }
}

const userRoles = computed({
  get: () => user.value?.roles ?? [],
  set: (roles: RoleEnum[]) => {
    const current = user.value
    if (!current) return
    const have = new Set(current.roles ?? [])
    const added = roles.filter((role) => !have.has(role))
    const removed = [...have].filter((role) => !roles.includes(role))
    void change(async () => {
      for (const role of added) await userService.addRole(current.id, role)
      for (const role of removed) await userService.removeRole(current.id, role)
      current.roles = ROLES.filter((role) => roles.includes(role))
      await refreshPrimary()
    }, 'Unable to change the roles.')
  },
})

/** Only a Super Admin can hand out the Super Admin role; Admins hand out the rest. */
const roleOptions = computed(() => ROLES.map((role) => ({ name: role, locked: role === RoleEnum.SUPER_ADMIN && !isSuperAdmin.value })))

/** The scheduler row color; the picker works in `rrggbb`, the API stores `#rrggbb`. */
const rowColor = computed({
  get: () => user.value?.color?.replace('#', '') || 'ffffff',
  set: (hex: string) => void saveColor(`#${String(hex).replace('#', '').toLowerCase()}`),
})

async function saveColor(color: string | null) {
  const current = user.value
  if (!current || busy.value || color === (current.color ?? null)) return
  await change(async () => {
    const saved = await userService.update({ ...current, color })
    current.color = saved.color ?? color
  }, 'Unable to change the color.')
}

const tenantIds = computed({
  get: () => userTenants.value.map((item) => item.id),
  set: (ids: string[]) => {
    const current = user.value
    if (!current) return
    const have = new Set(userTenants.value.map((item) => item.id))
    const added = ids.filter((id) => !have.has(id))
    const removed = [...have].filter((id) => !ids.includes(id))
    void change(async () => {
      for (const id of added) await userService.associateWithTenant(current.id, id)
      for (const id of removed) await userService.dissociateFromTenant(current.id, id)
      userTenants.value = allTenants.value.filter((item) => ids.includes(item.id))
    }, 'Unable to change the workspaces.')
  },
})

const tenantOptions = computed(() => allTenants.value.map((item) => ({ ...item, locked: item.id === currentTenantId.value })))

const propertyIds = computed({
  get: () => linked.value.map((item) => item.id),
  set: (ids: string[]) => {
    const current = user.value
    if (!current) return
    const have = new Set(linked.value.map((item) => item.id))
    const added = ids.filter((id) => !have.has(id))
    const removed = [...have].filter((id) => !ids.includes(id))
    void change(async () => {
      for (const id of added) await userService.addToProperty(current.id, id)
      for (const id of removed) await userService.removeFromProperty(current.id, id)
      linked.value = allProperties.value.filter((item) => ids.includes(item.id))
    }, 'Unable to change the properties.')
  },
})

const userTypeIds = computed({
  get: () => userTypes.value.map((item) => item.id),
  set: (ids: string[]) => {
    const current = user.value
    if (!current) return
    const have = new Set(userTypes.value.map((item) => item.id))
    const added = ids.filter((id) => !have.has(id))
    const removed = [...have].filter((id) => !ids.includes(id))
    void change(async () => {
      for (const id of added) await userService.addToUserType(current.id, id)
      for (const id of removed) await userService.removeFromUserType(current.id, id)
      userTypes.value = allUserTypes.value.filter((item) => ids.includes(item.id))
    }, 'Unable to change the user types.')
  },
})

async function makePrimary() {
  const current = user.value
  if (!current) return
  await change(async () => {
    primaryUserId.value = (await billingService.setPrimaryUser(current.id)).id
  }, 'Unable to set the primary user.')
}

const isPrimary = computed(() => Boolean(user.value) && user.value?.id === primaryUserId.value)

async function removeUser() {
  const current = user.value
  if (!current) return
  await change(async () => {
    await userService.removeFromTenant(current.id)
    removeOpen.value = false
    emit('removed')
  }, 'Unable to remove the user.')
  removeOpen.value = false
}

const accountOpen = ref(false)
const accountLastLogin = ref<Date | null>(null)
const accountOptedIn = ref(false)
/** What the picker was opened with: it drops seconds, so compare with this to tell whether the time was changed. */
let openedLastLogin: number | undefined

/** A Super Admin edits the whole record; Dispatchers and Admins get the few account fields they may change. */
function openAccount() {
  const current = user.value
  if (!current) return
  if (isSuperAdmin.value) {
    recordOpen.value = true
    return
  }
  accountLastLogin.value = toWallDate(current.lastLogin ? new Date(current.lastLogin) : null)
  openedLastLogin = accountLastLogin.value?.getTime()
  accountOptedIn.value = Boolean(current.smsTransactional)
  actionError.value = ''
  accountOpen.value = true
}

async function saveAccount() {
  const current = user.value
  if (!current) return
  const changes: AccountChanges = {}
  if (accountLastLogin.value?.getTime() !== openedLastLogin) changes.lastLogin = fromWallDate(accountLastLogin.value)?.toISOString() ?? ''
  if (current.smsTransactional && !accountOptedIn.value) changes.smsTransactional = false
  if (!Object.keys(changes).length) {
    accountOpen.value = false
    return
  }
  await change(async () => {
    const saved = await userService.updateAccount(current.id, changes)
    Object.assign(current, { lastLogin: saved.lastLogin ?? null, smsTransactional: saved.smsTransactional ?? false, smsConsentAt: saved.smsConsentAt ?? null })
    accountOpen.value = false
  }, 'Unable to save the account.')
}

const PROFILE_FIELDS = ['firstName', 'lastName', 'phone', 'address', 'address2', 'city', 'state', 'postal'] as const
type ProfileForm = Record<(typeof PROFILE_FIELDS)[number], string>

const editOpen = ref(false)
const active = ref(false)
const archiveOpen = ref(false)
const form = ref<ProfileForm>({ firstName: '', lastName: '', phone: '', address: '', address2: '', city: '', state: '', postal: '' })

const recordOpen = ref(false)

/** The record has `null`s left out, so start from empty values to drop what was cleared. */
async function recordSaved(record: UserRecord) {
  const current = user.value
  if (!current) return
  const empty = { phone: null, address: null, address2: null, city: null, state: null, postal: null, color: null, image: null, lastLogin: null, termsAcceptedAt: null, smsConsentAt: null }
  Object.assign(current, empty, record)
  recordOpen.value = false
  await refreshPrimary()
}

function openEdit() {
  const current = user.value
  if (!current) return
  if (isSuperAdmin.value) {
    recordOpen.value = true
    return
  }
  form.value = Object.fromEntries(PROFILE_FIELDS.map((field) => [field, current[field] ?? ''])) as ProfileForm
  active.value = Boolean(current.valid)
  actionError.value = ''
  editOpen.value = true
}

async function saveProfile() {
  const current = user.value
  if (!current) return
  await change(async () => {
    const edits = Object.fromEntries(PROFILE_FIELDS.map((field) => [field, form.value[field].trim() || null]))
    const saved = await userService.update({ ...current, ...edits, valid: active.value })
    Object.assign(current, { ...edits, valid: active.value, ...saved, roles: current.roles })
    editOpen.value = false
  }, 'Unable to save the user.')
}

async function setArchived(archived: boolean) {
  const current = user.value
  if (!current) return
  await change(async () => {
    const saved = archived ? await userService.archive(current.id) : await userService.unarchive(current.id)
    Object.assign(current, { archived: saved.archived ?? archived })
    archiveOpen.value = false
    await refreshPrimary()
  }, archived ? 'Unable to archive the user.' : 'Unable to restore the user.')
  archiveOpen.value = false
}

const status = computed(() => (user.value ? userStatus(user.value) : 'Active'))
const addressLines = computed(() => {
  const item = user.value
  if (!item) return []
  const cityLine = [[item.city, item.state].filter(Boolean).join(', '), item.postal].filter(Boolean).join(' ')
  return [item.address, item.address2, cityLine].filter((line): line is string => Boolean(line))
})

function statusSeverity(value: UserStatus) {
  return value === 'Active' ? 'success' : value === 'Invited' ? 'warn' : 'secondary'
}
</script>

<template>
  <div>
    <div v-if="loading" class="grid place-items-center py-16"><ProgressSpinner stroke-width="4" class="!h-10 !w-10" aria-label="Loading user" /></div>
    <Message v-else-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>
    <div v-else-if="!user" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-12 text-center"><i class="pi pi-user text-4xl text-[#a1a8b5] dark:text-[#606a7b]" /><h1>User not found</h1><p class="text-[#717b8f] dark:text-[#8c94a5]">This user may have been removed.</p><Button label="Back" @click="emit('back')" /></div>

    <template v-else>
      <section class="mb-6 flex items-center gap-4">
        <span class="grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold text-white shadow-[0_8px_20px_rgba(30,41,75,.15)]" :style="{ background: userColor(user) }">{{ userInitials(user) }}</span>
        <div><div class="flex items-center gap-2"><h1 class="m-0 text-[clamp(1.7rem,4vw,2.5rem)] tracking-[-.04em]">{{ userName(user) }}</h1><Tag :value="status" :severity="statusSeverity(status)" /><Tag v-if="isPrimary" value="Primary user" severity="info" /></div><p class="mt-1 mb-0 text-sm text-[#717b8f] dark:text-[#8c94a5]">{{ user.email }}</p></div>
      </section>

      <div class="grid grid-cols-[minmax(0,1.65fr)_minmax(280px,.8fr)] items-start gap-5 max-[850px]:grid-cols-1">
        <div class="grid gap-5">
          <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-5 flex items-start justify-between gap-3"><div><h2 class="m-0 text-lg tracking-[-.02em]">Profile information</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">Contact details on file.</p></div><Button v-if="isAdmin" label="Edit" icon="pi pi-pencil" severity="secondary" outlined size="small" :disabled="busy" @click="openEdit" /></div>
            <dl class="m-0 grid grid-cols-2 gap-5 text-sm max-[560px]:grid-cols-1">
              <div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">First name</dt><dd class="m-0 font-semibold">{{ user.firstName || '—' }}</dd></div>
              <div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Last name</dt><dd class="m-0 font-semibold">{{ user.lastName || '—' }}</dd></div>
              <div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Email address</dt><dd class="m-0 font-semibold break-all">{{ user.email || '—' }}</dd></div>
              <div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Phone</dt><dd class="m-0 font-semibold">{{ user.phone || '—' }}</dd></div>
              <div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Address</dt><dd class="m-0 font-semibold"><template v-if="addressLines.length"><span v-for="line in addressLines" :key="line" class="block">{{ line }}</span></template><template v-else>—</template></dd></div>
            </dl>
          </section>

          <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-4"><h2 class="m-0 text-lg tracking-[-.02em]">Roles</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">What this user can do in your workspace. Super Admin gives access to every workspace.</p></div>
            <MultiSelect v-model="userRoles" :options="roleOptions" option-label="name" option-value="name" option-disabled="locked" display="chip" placeholder="No roles assigned" class="w-full" :disabled="busy || !isAdmin" />
          </section>

          <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-4"><h2 class="m-0 text-lg tracking-[-.02em]">Scheduler color</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">Background color of this user’s row on the scheduler.</p></div>
            <div class="flex items-center gap-3">
              <ColorPicker v-model="rowColor" format="hex" :disabled="busy || !isAdmin" input-id="user-color" aria-label="Scheduler row color" />
              <span class="rounded-md border border-[#e2e6ef] dark:border-[#242d42] px-3 py-1 text-sm font-semibold" :style="user.color ? { backgroundColor: user.color } : undefined">{{ user.color ?? 'No color' }}</span>
              <Button v-if="user.color && isAdmin" label="Clear" severity="secondary" text size="small" :disabled="busy" @click="saveColor(null)" />
            </div>
          </section>

          <section v-if="isSuperAdmin" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-4"><h2 class="m-0 text-lg tracking-[-.02em]">Workspaces</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">The workspaces this user belongs to. A Super Admin can sign in to any workspace without belonging to it. Use “Remove from workspace” to leave this one. Roles in another workspace are set from within it.</p></div>
            <MultiSelect v-model="tenantIds" :options="tenantOptions" option-label="name" option-value="id" option-disabled="locked" display="chip" filter placeholder="No workspaces" class="w-full" :disabled="busy" />
          </section>

          <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-4"><h2 class="m-0 text-lg tracking-[-.02em]">User types</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">The scheduling groups this user belongs to.</p></div>
            <MultiSelect v-model="userTypeIds" :options="allUserTypes" option-label="name" option-value="id" display="chip" placeholder="No user types" class="w-full" :disabled="busy || !isAdmin" />
          </section>

          <section v-if="user.roles?.includes(RoleEnum.PROPERTY_MANAGER)" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <div class="mb-4"><h2 class="m-0 text-lg tracking-[-.02em]">Properties</h2><p class="mt-1 mb-0 text-sm text-[#7d8698] dark:text-[#818a9b]">The properties this Property Manager is linked to.</p></div>
            <MultiSelect v-model="propertyIds" :options="allProperties" option-label="name" option-value="id" display="chip" filter placeholder="No properties" class="w-full" :disabled="busy || !isAdmin" />
          </section>

          <Message v-if="actionError" severity="error" :closable="false">{{ actionError }}</Message>
        </div>

        <aside class="grid gap-5">
          <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-5 shadow-[0_10px_30px_rgba(30,41,75,.04)]"><div class="mb-4 flex items-center justify-between gap-3"><h2 class="m-0 text-base">Account</h2><Button v-if="canEditAccount" label="Edit" icon="pi pi-pencil" severity="secondary" outlined size="small" aria-label="Edit account" :disabled="busy" @click="openAccount" /></div><dl class="m-0 grid gap-4 text-sm"><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Last sign-in</dt><dd class="m-0 font-semibold">{{ user.lastLogin ? formatTimestamp(user.lastLogin) : 'Never' }}</dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Mobile app</dt><dd class="m-0 font-semibold">{{ user.mobilePlatform === 'ios' ? 'iPhone / iPad' : user.mobilePlatform === 'android' ? 'Android' : 'Not synced yet' }}</dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Member since</dt><dd class="m-0 font-semibold">{{ formatTimestamp(user.created ?? null) }}</dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Terms accepted</dt><dd class="m-0 font-semibold">{{ user.termsAcceptedAt ? formatTimestamp(user.termsAcceptedAt) : 'Not yet' }}</dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Text messages</dt><dd class="m-0 flex flex-wrap items-center gap-2 font-semibold"><Tag :value="user.smsTransactional ? 'Opted in' : 'Not opted in'" :severity="user.smsTransactional ? 'success' : 'secondary'" /><Button v-if="user.smsTransactional" label="Opt out" severity="danger" text size="small" :disabled="busy" @click="optOutOfTextMessages" /></dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">Text message consent</dt><dd class="m-0 font-semibold">{{ user.smsConsentAt ? formatTimestamp(user.smsConsentAt) : 'Never asked' }}</dd></div><div><dt class="mb-1 text-xs font-bold tracking-[.06em] text-[#8a93a5] dark:text-[#717c91] uppercase">User ID</dt><dd class="m-0 font-mono text-xs break-all text-[#5962d8] dark:text-[#979de7]">{{ user.id }}</dd></div></dl></section>
          <section v-if="isAdmin" class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-5 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
            <h2 class="mt-0 mb-1 text-base">Primary user</h2>
            <p class="mt-0 mb-4 text-sm leading-6 text-[#7d8698] dark:text-[#818a9b]">The workspace’s billing contact. Billing notices go to this user’s email.</p>
            <p v-if="isPrimary" class="m-0 flex items-center gap-2 text-sm font-semibold text-[#138c74] dark:text-[#74ecd4]"><i class="pi pi-check-circle" /> This is the primary user.</p>
            <template v-else>
              <Button label="Make primary user" icon="pi pi-star" severity="secondary" outlined :loading="busy" :disabled="busy || !canBePrimaryUser(user)" @click="makePrimary" />
              <p v-if="!canBePrimaryUser(user)" class="mt-3 mb-0 text-xs text-[#7d8698] dark:text-[#818a9b]">Only an active Admin can be the primary user.</p>
            </template>
          </section>
          <template v-if="isAdmin">
          <Button v-if="!user.archived" label="Archive user" icon="pi pi-inbox" severity="secondary" outlined :disabled="busy" @click="archiveOpen = true" />
          <Button v-else label="Restore user" icon="pi pi-replay" severity="secondary" outlined :loading="busy" @click="setArchived(false)" />
          <Button label="Remove from workspace" icon="pi pi-user-minus" severity="danger" outlined :disabled="busy" @click="removeOpen = true" />
          </template>
        </aside>
      </div>
    </template>

    <Dialog v-model:visible="editOpen" modal header="Edit profile" :style="{ width: '36rem', maxWidth: 'calc(100vw - 2rem)' }">
      <form class="grid grid-cols-2 gap-4 max-[560px]:grid-cols-1" @submit.prevent="saveProfile">
        <label class="grid gap-1 text-sm font-semibold">First name<InputText v-model="form.firstName" autocomplete="off" /></label>
        <label class="grid gap-1 text-sm font-semibold">Last name<InputText v-model="form.lastName" autocomplete="off" /></label>
        <label class="grid gap-1 text-sm font-semibold">Phone<InputText v-model="form.phone" type="tel" autocomplete="off" /></label>
        <label class="col-span-full grid gap-1 text-sm font-semibold">Address<InputText v-model="form.address" autocomplete="off" /></label>
        <label class="col-span-full grid gap-1 text-sm font-semibold">Address line 2<InputText v-model="form.address2" autocomplete="off" /></label>
        <label class="grid gap-1 text-sm font-semibold">City<InputText v-model="form.city" autocomplete="off" /></label>
        <div class="grid grid-cols-2 gap-4">
          <label class="grid gap-1 text-sm font-semibold">State<InputText v-model="form.state" autocomplete="off" /></label>
          <label class="grid gap-1 text-sm font-semibold">Postal<InputText v-model="form.postal" autocomplete="off" /></label>
        </div>
        <label class="col-span-full flex items-center gap-2 text-sm font-semibold"><ToggleSwitch v-model="active" input-id="user-active" />Active<span class="font-normal text-[#7d8698] dark:text-[#818a9b]">Off marks the user inactive, or invited if they have never signed in.</span></label>
        <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
      </form>
      <Message v-if="actionError" severity="error" :closable="false" class="mt-4">{{ actionError }}</Message>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="busy" @click="editOpen = false" /><Button label="Save" :loading="busy" @click="saveProfile" /></template>
    </Dialog>

    <Dialog v-model:visible="accountOpen" modal header="Edit account" :style="{ width: '28rem', maxWidth: 'calc(100vw - 2rem)' }">
      <form class="grid gap-4" @submit.prevent="saveAccount">
        <label class="grid gap-1 text-sm font-semibold">Last sign-in<DatePicker v-model="accountLastLogin" show-time hour-format="12" show-button-bar /></label>
        <label class="flex items-center gap-2 text-sm font-semibold"><Checkbox v-model="accountOptedIn" binary :disabled="!user?.smsTransactional" />Opted in to text messages</label>
        <p class="m-0 text-xs text-[#7d8698] dark:text-[#818a9b]">Clear the box to opt them out. Only the user can opt in.</p>
        <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
      </form>
      <Message v-if="actionError" severity="error" :closable="false" class="mt-4">{{ actionError }}</Message>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="busy" @click="accountOpen = false" /><Button label="Save" :loading="busy" @click="saveAccount" /></template>
    </Dialog>

    <UserRecordDialog v-if="recordOpen && user" :user-id="user.id" :is-self="user.id === currentUserId" @saved="recordSaved" @close="recordOpen = false" />

    <Dialog v-model:visible="archiveOpen" modal header="Archive user?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]"><strong>{{ user ? userName(user) : '' }}</strong> will no longer be able to sign in to this workspace. Their roles and property links are kept, and you can restore them from the Archived filter on the users list.</p>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="busy" @click="archiveOpen = false" /><Button label="Archive user" :loading="busy" @click="setArchived(true)" /></template>
    </Dialog>

    <Dialog v-model:visible="removeOpen" modal header="Remove user?" :style="{ width: '28rem' }">
      <p class="mt-0 leading-6 text-[#667085] dark:text-[#7f889d]"><strong>{{ user ? userName(user) : '' }}</strong> will lose access to this workspace, along with their roles and property links here. Their account and history are kept.</p>
      <template #footer><Button label="Cancel" severity="secondary" text :disabled="busy" @click="removeOpen = false" /><Button label="Remove user" severity="danger" :loading="busy" @click="removeUser" /></template>
    </Dialog>
  </div>
</template>
