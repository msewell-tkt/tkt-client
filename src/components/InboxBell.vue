<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import Select from 'primevue/select'
import MessagesPanel from './MessagesPanel.vue'
import { inboxService, type InboxItem } from '../services/InboxService'
import { messageService, type Conversation } from '../services/MessageService'
import { requestOrder } from '../services/inboxNavigation'
import { userName, type User } from '../services/User'
import { formatAge } from '../utils/workOrderFormat'

/** How often the badge is refreshed while the page is in view. */
const POLL_MS = 30_000

const route = useRoute()
const router = useRouter()
const open = ref(false)
const unread = ref(0)
const items = ref<InboxItem[]>([])
const conversations = ref<Conversation[]>([])
const tab = ref<'messages' | 'updates'>('messages')
/** Replies are shown as conversations, so the updates are the job events. */
const updates = computed(() => items.value.filter((item) => item.type !== 'message.reply'))
const unreadUpdates = computed(() => updates.value.filter((item) => item.unread).length)
const loading = ref(false)
const error = ref('')
let timer: number | undefined

/** What the panel shows: the list, a new message, or the conversation being replied to. */
const view = ref<'list' | 'new' | 'thread'>('list')
const recipients = ref<{ id: string; name: string }[]>([])
const loadingRecipients = ref(false)
const recipientError = ref('')
const recipientId = ref<string | null>(null)
const recipientName = ref('')
const recipient = computed(() =>
  view.value === 'new' ? recipients.value.find((person) => person.id === recipientId.value) : { id: recipientId.value!, name: recipientName.value },
)

async function compose() {
  view.value = 'new'
  recipientId.value = null
  recipientError.value = ''
  loadingRecipients.value = true
  try {
    recipients.value = (await messageService.recipients()).map((user: User) => ({ id: user.id, name: userName(user) || 'Unnamed user' }))
  } catch (reason) {
    recipientError.value = reason instanceof Error ? reason.message : 'Couldn’t load the people to write to.'
  } finally {
    loadingRecipients.value = false
  }
}

const label = computed(() => (unread.value > 0 ? `Inbox, ${unread.value} unread` : 'Inbox'))

const ICONS: Record<string, string> = {
  'job.declined': 'pi-times-circle',
  'job.extra': 'pi-plus-circle',
}
const TITLES: Record<string, string> = {
  'job.declined': 'Job declined',
  'job.extra': 'Extra added',
}

async function refreshCount() {
  try {
    unread.value = await inboxService.unread()
  } catch {
    // Keep the last count; the next poll tries again.
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    // The most the API gives, so that many replies don't push the job events out.
    const [events, threads, count] = await Promise.all([inboxService.items(100), messageService.conversations(), inboxService.unread()])
    items.value = events
    conversations.value = threads
    unread.value = count
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load the inbox.'
  } finally {
    loading.value = false
  }
}

function poll() {
  if (document.visibilityState !== 'visible') return
  if (open.value) void load()
  else void refreshCount()
}

onMounted(() => {
  void refreshCount()
  timer = window.setInterval(poll, POLL_MS)
  document.addEventListener('visibilitychange', poll)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', poll)
})

/** Whether the job events have been on screen since the panel was opened. */
let sawUpdates = false
watch([open, view, tab, loading], () => {
  if (open.value && view.value === 'list' && tab.value === 'updates' && !loading.value && !error.value) sawUpdates = true
})

/** Job events are read once seen. Conversations are marked only when opened (see MessagesPanel). */
async function markUpdatesRead() {
  if (!sawUpdates) return
  sawUpdates = false
  try {
    await inboxService.markRead()
    items.value = items.value.map((item) => ({ ...item, unread: false }))
    await refreshCount()
  } catch {
    // Stays unread; it will be offered again.
  }
}

watch(open, async (isOpen) => {
  if (!isOpen) {
    await markUpdatesRead()
    return
  }
  view.value = 'list'
  await load()
})

// Back from a conversation: show what has been read and written since.
watch(view, (now) => {
  if (open.value && now === 'list') void load()
})

function openConversation(row: Conversation) {
  recipientId.value = row.userId
  recipientName.value = userName({ id: row.userId, firstName: row.firstName ?? null, lastName: row.lastName ?? null }) || 'Unnamed user'
  view.value = 'thread'
}

/** The latest message in one line, saying when it was the office's. */
function preview(row: Conversation) {
  return (row.authorId === row.userId ? '' : 'Office: ') + row.data
}

/** A job event shows its work order. */
function go(item: InboxItem) {
  if (!item.workOrderId) return
  // Leaving for another page replaces this panel without closing it.
  void markUpdatesRead()
  if (route.name === 'scheduler' || route.name === 'jobs') requestOrder(item.workOrderId)
  else void router.push({ name: 'jobs', query: { order: item.workOrderId } })
}

const canOpen = (item: InboxItem) => Boolean(item.workOrderId)

/** A message copied from a job note shows that note in its work order. */
function openNote(target: { workOrderId: string; jobId: string | null; noteId: string }) {
  const focus = { jobId: target.jobId, noteId: target.noteId }
  if (route.name === 'scheduler' || route.name === 'jobs') requestOrder(target.workOrderId, focus)
  else void router.push({ name: 'jobs', query: { order: target.workOrderId, job: target.jobId ?? undefined, note: target.noteId } })
}
</script>

<template>
  <div class="relative shrink-0">
    <Button type="button" severity="secondary" text rounded :aria-label="label" :aria-expanded="open" @click="open = !open">
      <i class="pi pi-bell text-lg" />
      <span
        v-if="unread > 0"
        class="absolute -top-0.5 -right-0.5 grid min-w-[1.15rem] place-items-center rounded-full bg-[#d52d38] dark:bg-[#ad4a51] px-1 text-[.65rem] leading-[1.15rem] font-bold text-white"
        aria-hidden="true"
      >{{ unread > 99 ? '99+' : unread }}</span>
    </Button>

    <!-- Not modal: the page behind stays usable, so the scheduler can be worked while the inbox is open. -->
    <Drawer v-model:visible="open" position="right" :modal="false" :dismissable="false" :block-scroll="false" header="Inbox" :style="{ width: '32rem', maxWidth: '100vw' }">
      <div class="mb-3">
        <div v-if="view === 'list'" class="flex items-center justify-between gap-2">
          <div class="flex gap-1">
            <Button type="button" label="Messages" size="small" severity="secondary" :text="tab !== 'messages'" :aria-pressed="tab === 'messages'" @click="tab = 'messages'" />
            <Button type="button" label="Field updates" size="small" severity="secondary" :text="tab !== 'updates'" :badge="unreadUpdates ? String(unreadUpdates) : undefined" :aria-pressed="tab === 'updates'" @click="tab = 'updates'" />
          </div>
          <Button type="button" label="New message" icon="pi pi-pencil" size="small" @click="compose" />
        </div>
        <Button v-else type="button" label="Back to inbox" icon="pi pi-arrow-left" severity="secondary" text size="small" @click="view = 'list'" />
      </div>

      <template v-if="view !== 'list'">
        <template v-if="view === 'new'">
          <p v-if="recipientError" class="m-0 text-sm text-[#c0352f] dark:text-[#d96863]" role="alert">{{ recipientError }}</p>
          <Select v-model="recipientId" :options="recipients" option-label="name" option-value="id" filter :loading="loadingRecipients" placeholder="To..." aria-label="Recipient" class="mb-4 w-full" />
        </template>
        <MessagesPanel v-if="recipient" :key="recipient.id" :user-id="recipient.id" :name="recipient.name" @read="refreshCount" @open-note="openNote" />
      </template>
      <p v-else-if="error" class="m-0 text-sm text-[#c0352f] dark:text-[#d96863]" role="alert">{{ error }}</p>
      <template v-else-if="tab === 'messages'">
        <p v-if="!conversations.length && !loading" class="m-0 text-sm text-[#7d8698] dark:text-[#818a9b]">No messages yet.</p>
        <ol v-else class="m-0 grid list-none gap-2 p-0">
          <li v-for="row in conversations" :key="row.userId">
            <button
              type="button"
              class="block w-full cursor-pointer rounded-xl border px-3 py-3 text-left text-inherit"
              :class="row.unread ? 'border-[#cfe0ff] dark:border-[#002466] bg-[#f1f6ff] dark:bg-[#070f1d]' : 'border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26]'"
              @click="openConversation(row)"
            >
              <span class="flex items-baseline justify-between gap-2">
                <span class="truncate text-sm font-bold">{{ [row.firstName, row.lastName].filter(Boolean).join(' ') || 'Unnamed user' }}<span v-if="row.unread" class="sr-only">, unread</span></span>
                <span class="shrink-0 text-xs text-[#8a93a5] dark:text-[#717c91]">{{ formatAge(row.created) }}</span>
              </span>
              <span class="mt-1 flex items-center gap-1 text-sm text-[#7d8698] dark:text-[#818a9b]">
                <i v-if="row.photo" class="pi pi-image shrink-0 text-xs" aria-label="Has a photo" />
                <span class="truncate">{{ preview(row) }}</span>
              </span>
            </button>
          </li>
        </ol>
      </template>
      <p v-else-if="!updates.length && !loading" class="m-0 text-sm text-[#7d8698] dark:text-[#818a9b]">Nothing from the field yet. Declined jobs and extras added by technicians show up here.</p>
      <ol v-else class="m-0 grid list-none gap-2 p-0">
        <li v-for="item in updates" :key="item.id">
          <component
            :is="canOpen(item) ? 'button' : 'div'"
            :type="canOpen(item) ? 'button' : undefined"
            class="grid w-full grid-cols-[auto_1fr] gap-3 rounded-xl border px-3 py-3 text-left text-inherit"
            :class="[item.unread ? 'border-[#cfe0ff] dark:border-[#002466] bg-[#f1f6ff] dark:bg-[#070f1d]' : 'border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26]', canOpen(item) ? 'cursor-pointer hover:bg-[#fafbff]' : '']"
            @click="canOpen(item) && go(item)"
          >
            <i :class="['pi mt-1', ICONS[item.type] ?? 'pi-info-circle', item.type === 'job.declined' ? 'text-[#d52d38] dark:text-[#e26d74]' : 'text-[#5962d8] dark:text-[#979de7]']" />
            <span class="min-w-0">
              <span class="flex items-baseline justify-between gap-2">
                <span class="text-xs font-bold tracking-[.04em] text-[#8a93a5] dark:text-[#717c91] uppercase">{{ TITLES[item.type] ?? 'Update' }}</span>
                <span class="shrink-0 text-xs text-[#8a93a5] dark:text-[#717c91]">{{ formatAge(item.created) }}</span>
              </span>
              <span class="mt-1 block text-sm break-words text-[#1e2a44] dark:text-[#b7c4df]">{{ item.summary }}</span>
              <span v-if="item.propertyName" class="mt-1 block text-xs text-[#7d8698] dark:text-[#818a9b]">{{ item.propertyName }}<template v-if="item.unit"> · Unit {{ item.unit }}</template></span>
            </span>
          </component>
        </li>
      </ol>
    </Drawer>
  </div>
</template>
