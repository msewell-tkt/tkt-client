<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import AppHeader from '../components/AppHeader.vue'
import SettingsMenu from '../components/SettingsMenu.vue'
import { userService, type UserType } from '../services/UserService'

const types = ref<UserType[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const name = ref('')
/** The row being dragged, and the list as it was before the drag. */
const dragged = ref<string | null>(null)
let before: UserType[] = []

const canAdd = computed(() => !!name.value.trim())

async function load() {
  types.value = await userService.userTypes()
}

/** Runs a change, then reloads so the list shows the server's order. */
async function change(action: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Something went wrong.'
  }
  try {
    await load()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load user types.'
  } finally {
    busy.value = false
  }
}

function add() {
  if (!canAdd.value) return
  void change(async () => {
    // a new type goes last
    await userService.createUserType(name.value.trim(), Math.max(-1, ...types.value.map((type) => type.order)) + 1)
    name.value = ''
  })
}

/** Moves a type to another row; the others shift to make room. */
function move(id: string, to: number) {
  const from = types.value.findIndex((type) => type.id === id)
  if (from < 0 || to < 0 || to >= types.value.length || from === to) return
  const next = [...types.value]
  next.splice(to, 0, ...next.splice(from, 1))
  types.value = next
}

function saveOrder() {
  void change(() => userService.reorderUserTypes(types.value.map((type) => type.id)))
}

function dragStart(type: UserType, event: DragEvent) {
  dragged.value = type.id
  before = types.value
  // Firefox does not start a drag without data
  event.dataTransfer?.setData('text/plain', type.name)
}

/** Fires on the dragged row however the drag ends; a drop outside the list (or Escape) puts the rows back. */
function dragEnd(event: DragEvent) {
  if (!dragged.value) return
  dragged.value = null
  if (event.dataTransfer?.dropEffect === 'none') types.value = before
  else if (types.value.some((type, index) => type.id !== before[index]?.id)) saveOrder()
}

function step(type: UserType, by: number) {
  if (busy.value) return
  const to = types.value.findIndex((item) => item.id === type.id) + by
  if (to < 0 || to >= types.value.length) return
  move(type.id, to)
  saveOrder()
}

function remove(type: UserType) {
  if (!window.confirm(`Delete the user type “${type.name}”? Its users stay, but are no longer in this type.`)) return
  void change(() => userService.deleteUserType(type.id))
}

onMounted(async () => {
  try {
    await load()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Couldn’t load user types.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#f7f8fc] dark:bg-[#0d0f17]">
    <AppHeader />
    <main class="mx-auto w-full max-w-[760px] px-4 py-8">
      <h1 class="mt-0 mb-4 text-[1.9rem] tracking-[-.04em]">Settings</h1>
      <SettingsMenu />

      <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">User Types</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
          When the scheduler shows all types, team members are grouped by user type in the order below, and listed alphabetically within each type. Drag a row to move it.
        </p>
        <Message v-if="error" severity="error" :closable="false" class="mb-4">{{ error }}</Message>
        <div v-if="loading" class="grid place-items-center p-8"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
        <template v-else>
          <p v-if="!types.length" class="text-sm text-[#8a93a5] dark:text-[#717c91]">No user types yet.</p>
          <ul v-else class="m-0 list-none p-0">
            <li
              v-for="(type, index) in types"
              :key="type.id"
              :draggable="!busy"
              :class="['flex items-center gap-3 border-b border-[#e4e7ee] dark:border-[#272e3f] py-2', busy ? '' : 'cursor-grab', dragged === type.id ? 'opacity-40' : '']"
              @dragstart="dragStart(type, $event)"
              @dragenter.prevent="dragged && move(dragged, index)"
              @dragover="dragged && $event.preventDefault()"
              @drop.prevent
              @dragend="dragEnd"
            >
              <i class="pi pi-bars text-[#8a93a5] dark:text-[#717c91]" aria-hidden="true" />
              <span class="mr-auto min-w-0 break-words">{{ type.name }}</span>
              <Button type="button" icon="pi pi-arrow-up" severity="secondary" text rounded :disabled="busy || index === 0" :aria-label="`Move ${type.name} up`" @click="step(type, -1)" />
              <Button type="button" icon="pi pi-arrow-down" severity="secondary" text rounded :disabled="busy || index === types.length - 1" :aria-label="`Move ${type.name} down`" @click="step(type, 1)" />
              <Button type="button" icon="pi pi-trash" severity="danger" text rounded :disabled="busy" :aria-label="`Delete ${type.name}`" @click="remove(type)" />
            </li>
          </ul>

          <form class="mt-5 flex flex-wrap items-end gap-3" @submit.prevent="add">
            <label class="grid flex-1 gap-2 text-sm font-bold text-[#323b50] dark:text-[#aeb7cc]">Name<InputText v-model="name" maxlength="45" fluid /></label>
            <Button type="submit" label="Add" icon="pi pi-plus" :disabled="!canAdd" :loading="busy" />
          </form>
        </template>
      </section>
    </main>
  </div>
</template>
