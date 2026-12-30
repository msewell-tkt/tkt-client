<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Textarea from 'primevue/textarea'
import PhotoImage from './PhotoImage.vue'
import { messageService, PAGE_SIZE, type Message as ChatMessage } from '../services/MessageService'
import { formatInZone } from '../utils/timeZone'

/** The conversation with one technician or QA user: what office staff wrote, their answers, photos both ways. */
const props = defineProps<{ userId: string; name: string }>()
/** `read`: the conversation has been marked as read. `openNote`: the dispatcher asked to see the job note a message was copied from. */
const emit = defineEmits<{ read: []; openNote: [target: { workOrderId: string; jobId: string | null; noteId: string }] }>()
let seenId = ''

/** What is on screen has been read, unless the page is in the background. */
async function markSeen() {
  const newest = messages.value[messages.value.length - 1]?.id
  if (!newest || newest === seenId || document.visibilityState !== 'visible') return
  try {
    await messageService.seen(props.userId, newest)
    seenId = newest
    emit('read')
  } catch {
    // Stays unread; the next refresh tries again.
  }
}

const messages = ref<ChatMessage[]>([])
const loading = ref(true)
const sending = ref(false)
const error = ref('')
const draft = ref('')
/** Ticked to start with, and again after each send. */
const addToJobNotes = ref(true)
const images = ref<File[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const list = ref<HTMLOListElement | null>(null)
/** True while the conversation may go back further than what is shown. */
const hasOlder = ref(false)
const loadingOlder = ref(false)

/** The job a reply will also be noted on: that of the most recent job note among the latest messages (as tkt-core decides it). */
const replyJob = computed(() => {
  const latest = messages.value.slice(-PAGE_SIZE).reverse().find((message) => message.noteId && message.jobId)
  return latest ? latest.jobNum ?? '' : null
})

function formatTime(value: number | string) {
  return formatInZone(value, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function authorName(message: ChatMessage) {
  return message.author ? [message.author.firstName, message.author.lastName].filter(Boolean).join(' ') : ''
}

/** True for what the user themselves wrote, shown on the other side. */
const fromUser = (message: ChatMessage) => message.author?.id === props.userId

/**
 * Takes in the latest page. Older messages already loaded stay when the page joins on to them; when so much has
 * arrived that it doesn't, they are dropped rather than leave a hole in the conversation.
 */
function showLatest(page: ChatMessage[]) {
  const join = messages.value.findIndex((message) => message.id === page[0]?.id)
  if (join >= 0) {
    messages.value = [...messages.value.slice(0, join), ...page]
  } else {
    messages.value = page
    hasOlder.value = page.length >= PAGE_SIZE
  }
}

async function scrollToNewest() {
  await nextTick()
  if (list.value) list.value.scrollTop = list.value.scrollHeight
}

async function load() {
  try {
    showLatest(await messageService.thread(props.userId))
    void markSeen()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load the messages.'
  } finally {
    loading.value = false
    await scrollToNewest()
  }
}

async function loadOlder() {
  const oldest = messages.value[0]?.id
  if (!oldest || loadingOlder.value) return
  loadingOlder.value = true
  error.value = ''
  try {
    const page = await messageService.thread(props.userId, oldest)
    // The list was replaced meanwhile, so this page no longer joins on to it.
    if (messages.value[0]?.id !== oldest) return
    // Keep what was being read where it is: the distance from the end doesn't change.
    const fromEnd = list.value ? list.value.scrollHeight - list.value.scrollTop : 0
    const older = page.filter((message) => !messages.value.some((shown) => shown.id === message.id))
    messages.value = [...older, ...messages.value]
    hasOlder.value = older.length > 0 && page.length >= PAGE_SIZE
    await nextTick()
    if (list.value) list.value.scrollTop = list.value.scrollHeight - fromEnd
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load older messages.'
  } finally {
    loadingOlder.value = false
  }
}

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  images.value = [...images.value, ...Array.from(input.files ?? [])]
  input.value = ''
}

async function send() {
  if (sending.value) return
  if (!draft.value.trim()) {
    error.value = 'Type a message first.'
    return
  }
  sending.value = true
  error.value = ''
  try {
    await messageService.send(props.userId, draft.value, images.value, addToJobNotes.value)
    draft.value = ''
    images.value = []
    addToJobNotes.value = true
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t send the message.'
  } finally {
    sending.value = false
    try {
      showLatest(await messageService.thread(props.userId))
      await scrollToNewest()
    } catch {
      // keep what is on screen; the error above, if any, is already shown
    }
  }
}

/** Picks up answers while the conversation is open, without moving someone who has scrolled back. */
async function refresh() {
  if (document.visibilityState !== 'visible' || loading.value || sending.value) return
  const el = list.value
  const atEnd = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40
  try {
    showLatest(await messageService.thread(props.userId))
    if (atEnd) await scrollToNewest()
    await markSeen()
  } catch {
    // Keep what is on screen; the next poll tries again.
  }
}

let timer: number | undefined
onMounted(() => {
  void load()
  timer = window.setInterval(refresh, 30_000)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <section>
    <div class="mb-4">
      <h2 class="m-0 text-lg tracking-[-.02em]">{{ name }}</h2>
    </div>

    <div v-if="loading" class="grid place-items-center py-8"><ProgressSpinner stroke-width="4" class="!h-8 !w-8" aria-label="Loading messages" /></div>
    <div v-else class="grid gap-3">
      <p v-if="!messages.length" class="m-0 text-sm text-[#7d8698] dark:text-[#818a9b]">No messages yet.</p>
      <ol v-else ref="list" class="m-0 grid max-h-96 list-none gap-2 overflow-y-auto p-0 [overflow-anchor:none]">
        <li v-if="hasOlder" class="flex justify-center">
          <Button type="button" label="Load older messages" severity="secondary" text size="small" :loading="loadingOlder" :disabled="loadingOlder" @click="loadOlder" />
        </li>
        <li v-for="message in messages" :key="message.id" class="flex" :class="fromUser(message) ? 'justify-start' : 'justify-end'">
          <div class="max-w-[85%] rounded-2xl border px-3 py-2 text-sm" :class="fromUser(message) ? 'border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26]' : 'border-[#cfe0ff] dark:border-[#002466] bg-[#e8f0ff] dark:bg-[#081121]'">
            <p v-if="fromUser(message)" class="m-0 mb-1 text-xs font-bold text-[#0759d9] dark:text-[#3481f8]">{{ authorName(message) }}</p>
            <p v-if="message.jobId" class="m-0 mb-1 text-xs font-bold text-[#0759d9] dark:text-[#3481f8]">Job {{ message.jobNum }}</p>
            <button v-if="message.noteId && message.workOrderId" type="button" class="m-0 mb-1 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs font-bold text-[#0759d9] dark:text-[#3481f8] hover:underline" @click="emit('openNote', { workOrderId: message.workOrderId, jobId: message.jobId ?? null, noteId: message.noteId })"><i class="pi pi-comment text-xs" />View job note</button>
            <p v-else-if="message.noteId" class="m-0 mb-1 text-xs text-[#8a93a5] dark:text-[#717c91]">Copied from a job note</p>
            <p class="m-0 break-words whitespace-pre-wrap">{{ message.english ?? message.data }}</p>
            <p v-if="message.english && message.english !== message.data" lang="es" class="m-0 mt-1 break-words whitespace-pre-wrap text-[#7c8597] dark:text-[#828b9c]"><span class="font-bold">En español:</span> {{ message.data }}</p>
            <p v-else-if="message.spanish && message.spanish !== message.data" lang="es" class="m-0 mt-1 break-words whitespace-pre-wrap text-[#7c8597] dark:text-[#828b9c]"><span class="font-bold">En español:</span> {{ message.spanish }}</p>
            <a v-for="photo in message.attachments" :key="photo.id" :href="photo.data" target="_blank" rel="noopener">
              <PhotoImage :src="photo.data" alt="Message photo" fit="contain" class="mt-2 h-48 w-64 max-w-full rounded-lg" />
            </a>
            <p class="m-0 mt-1 text-[11px] text-[#8a93a5] dark:text-[#717c91]">{{ formatTime(message.created) }}<span v-if="message.read && !fromUser(message)"> · <i class="pi pi-check text-[10px]" aria-hidden="true" /> Read</span></p>
          </div>
        </li>
      </ol>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <form class="grid gap-3" @submit.prevent="send">
        <Textarea v-model="draft" rows="3" auto-resize maxlength="4000" placeholder="Write a message..." :disabled="sending" aria-label="Message" />
        <label v-if="replyJob !== null" class="flex items-center gap-2 text-sm"><Checkbox v-model="addToJobNotes" binary :disabled="sending" />Add to the notes of job {{ replyJob }}</label>
        <div v-if="images.length" class="flex flex-wrap gap-2">
          <span v-for="(file, index) in images" :key="index" class="inline-flex items-center gap-2 rounded-full bg-[#eef1f6] dark:bg-[#12151a] px-3 py-1 text-xs">
            {{ file.name }}
            <button type="button" class="cursor-pointer border-0 bg-transparent p-0" :aria-label="`Remove ${file.name}`" @click="images.splice(index, 1)"><i class="pi pi-times" /></button>
          </span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple class="hidden" @change="pick" />
          <Button type="button" label="Add photos" icon="pi pi-image" severity="secondary" outlined :disabled="sending" @click="fileInput?.click()" />
          <Button type="submit" label="Send" icon="pi pi-send" :loading="sending" :disabled="sending" />
        </div>
      </form>
    </div>
  </section>
</template>
