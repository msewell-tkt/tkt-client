<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import AppHeader from '../components/AppHeader.vue'
import SettingsMenu from '../components/SettingsMenu.vue'
import { propertyService } from '../services/PropertyService'
import { quickBooksService, type QuickBooksApp, type QuickBooksEnvironment, type QuickBooksInvoice, type QuickBooksItem, type QuickBooksStatus } from '../services/QuickBooksService'
import { formatTimestamp, money } from '../utils/workOrderFormat'

const route = useRoute()
const router = useRouter()

const status = ref<QuickBooksStatus | null>(null)
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const items = ref<QuickBooksItem[]>([])
const itemsLoading = ref(false)
const itemId = ref<string | null>(null)
const disconnectDialogOpen = ref(false)

const app = ref<QuickBooksApp | null>(null)
const clientId = ref('')
const clientSecret = ref('')
const environment = ref<QuickBooksEnvironment>('production')
const removeKeysDialogOpen = ref(false)
const environmentOptions = [{ label: 'Production', value: 'production' }, { label: 'Sandbox', value: 'sandbox' }]

const invoices = ref<QuickBooksInvoice[]>([])
const invoicesLoading = ref(true)
const invoicesError = ref('')
const propertyNames = ref(new Map<string, string>())
/** The invoice awaiting confirmation to be forgotten. */
const forgetting = ref<QuickBooksInvoice | null>(null)

const message = (reason: unknown) => (reason instanceof Error ? reason.message : 'Something went wrong.')

async function loadItems() {
  if (!status.value?.available || !status.value.connected) return
  itemsLoading.value = true
  try {
    items.value = await quickBooksService.items()
  } catch (reason) {
    error.value = message(reason)
  } finally {
    itemsLoading.value = false
  }
}

function showApp(next: QuickBooksApp) {
  app.value = next
  clientId.value = next.clientId ?? ''
  clientSecret.value = ''
  environment.value = next.environment ?? 'production'
}

/** Saves or removes the keys, then reloads the connection, which a change of app ends. */
async function changeKeys(action: () => Promise<QuickBooksApp>, done: string) {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    showApp(await action())
    status.value = await quickBooksService.status()
    itemId.value = status.value.itemId
    notice.value = done
    void loadItems()
  } catch (reason) {
    error.value = message(reason)
  } finally {
    removeKeysDialogOpen.value = false
    busy.value = false
  }
}

const saveKeys = () => changeKeys(() => quickBooksService.saveApp(clientId.value.trim(), clientSecret.value.trim(), environment.value), 'App keys saved.')
const removeKeys = () => changeKeys(() => quickBooksService.removeApp(), 'App keys removed.')

async function loadInvoices() {
  invoicesError.value = ''
  try {
    invoices.value = await quickBooksService.invoices()
  } catch (reason) {
    invoicesError.value = message(reason)
  } finally {
    invoicesLoading.value = false
  }
}

async function forget() {
  const invoice = forgetting.value
  if (!invoice) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await quickBooksService.forgetInvoice(invoice.id)
    notice.value = 'Invoice forgotten.'
  } catch (reason) {
    error.value = message(reason)
  }
  await loadInvoices()
  forgetting.value = null
  busy.value = false
}

/** Intuit returns here with `code`, `state` and `realmId`, or with `error` when access was not given. */
async function finishConnecting() {
  const text = (value: unknown) => (typeof value === 'string' ? value : '')
  const { code, state, realmId, error: refused } = route.query
  if (!code && !refused) return
  // the code works once, so it must not stay in the address to be sent again on a reload
  await router.replace({ query: {} })
  if (refused) {
    error.value = 'QuickBooks was not connected.'
    return
  }
  try {
    await quickBooksService.connect(text(code), text(state), text(realmId))
    notice.value = 'QuickBooks connected.'
  } catch (reason) {
    error.value = message(reason)
  }
}

onMounted(async () => {
  void loadInvoices()
  // the list still works without names
  void propertyService.list().then((view) => { propertyNames.value = new Map(view.properties.map((property) => [property.id ?? '', property.name])) }).catch(() => {})
  try {
    await finishConnecting()
    status.value = await quickBooksService.status()
    itemId.value = status.value.itemId
    showApp(await quickBooksService.app())
    void loadItems()
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
})

async function connect() {
  busy.value = true
  error.value = ''
  try {
    window.location.assign(await quickBooksService.authorizationUrl())
  } catch (reason) {
    error.value = message(reason)
    busy.value = false
  }
}

async function disconnect() {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await quickBooksService.disconnect()
    status.value = await quickBooksService.status()
    items.value = []
    itemId.value = null
    notice.value = 'QuickBooks disconnected.'
  } catch (reason) {
    error.value = message(reason)
  } finally {
    disconnectDialogOpen.value = false
    busy.value = false
  }
}

async function chooseItem(id: string) {
  busy.value = true
  error.value = ''
  notice.value = ''
  itemId.value = id
  try {
    status.value = await quickBooksService.chooseItem(id)
    notice.value = 'Product or service saved.'
  } catch (reason) {
    error.value = message(reason)
    itemId.value = status.value?.itemId ?? null
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#f7f8fc] dark:bg-[#0d0f17]">
    <AppHeader />
    <main class="mx-auto w-full max-w-[760px] px-4 py-8">
      <h1 class="m-0 text-[1.9rem] tracking-[-.04em]">Settings</h1>
      <p class="mt-3 mb-6 text-[#717b8f] dark:text-[#8c94a5]">Send Ready to Bill jobs to QuickBooks Online as invoices.</p>

      <SettingsMenu />

      <Message v-if="error" severity="error" :closable="false" class="mb-4">{{ error }}</Message>
      <Message v-if="notice" severity="success" :closable="false" class="mb-4">{{ notice }}</Message>

      <div v-if="loading" class="grid place-items-center p-12"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>

      <template v-else-if="status">
        <section class="rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
          <h2 class="mt-0 mb-1 text-base">QuickBooks Online</h2>
          <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
            <template v-if="status.connected">Connected to <strong>{{ status.companyName || 'your company' }}</strong>.</template>
            <template v-else-if="status.available">Not connected. You’ll be taken to Intuit to approve access, then brought back here.</template>
            <template v-else-if="app?.storageReady">Add your app keys below to connect.</template>
            <template v-else>QuickBooks isn’t set up on this server.</template>
          </p>
          <div class="flex justify-end gap-2">
            <Button v-if="status.connected" type="button" label="Disconnect" severity="secondary" outlined :disabled="busy" @click="disconnectDialogOpen = true" />
            <!-- an expired authorization is renewed by connecting again -->
            <Button v-if="status.available" type="button" :label="status.connected ? 'Reconnect' : 'Connect to QuickBooks'" icon="pi pi-link" :severity="status.connected ? 'secondary' : undefined" :loading="busy" @click="connect" />
          </div>
        </section>

        <section v-if="app?.storageReady" class="mt-6 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
          <h2 class="mt-0 mb-1 text-base">App keys</h2>
          <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">
            From your app at developer.intuit.com. <template v-if="app.serverKeys && !app.clientId">Optional: without them, Turnkey Tracker’s own app is used.</template>
            Add this redirect URI to your Intuit app: <code class="break-all">{{ app.redirectUri }}</code>
          </p>
          <form class="flex flex-col gap-3" @submit.prevent="saveKeys">
            <label class="text-sm font-bold" for="qb-client-id">Client ID</label>
            <InputText id="qb-client-id" v-model="clientId" autocomplete="off" />
            <label class="text-sm font-bold" for="qb-client-secret">Client secret</label>
            <InputText id="qb-client-secret" v-model="clientSecret" type="password" autocomplete="new-password" :placeholder="app.clientId ? 'Saved. Leave blank to keep it.' : ''" />
            <SelectButton v-model="environment" :options="environmentOptions" option-label="label" option-value="value" :allow-empty="false" aria-label="Environment" />
            <p v-if="status.connected" class="m-0 text-sm text-[#c2410c] dark:text-[#f26329]">Changing the client ID or environment disconnects QuickBooks.</p>
            <div class="flex justify-end gap-2">
              <Button v-if="app.clientId" type="button" label="Remove keys" severity="secondary" text :disabled="busy" @click="removeKeysDialogOpen = true" />
              <Button type="submit" label="Save keys" icon="pi pi-check" :disabled="!clientId.trim() || (!clientSecret.trim() && clientId.trim() !== app.clientId)" :loading="busy" />
            </div>
          </form>
        </section>

        <section v-if="status.available && status.connected" class="mt-6 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
          <h2 class="mt-0 mb-1 text-base">Product or service</h2>
          <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">Every invoice line is booked to this item. Choose one before sending jobs.</p>
          <Select :model-value="itemId" :options="items" option-label="name" option-value="id" filter :loading="itemsLoading" :disabled="busy || itemsLoading" placeholder="Choose a product or service" aria-label="Product or service" class="w-full" @update:model-value="chooseItem" />
        </section>
      </template>

      <section class="mt-6 rounded-2xl border border-[#e2e6ef] dark:border-[#242d42] bg-white dark:bg-[#161b26] p-6 shadow-[0_10px_30px_rgba(30,41,75,.04)]">
        <h2 class="mt-0 mb-1 text-base">Sent invoices</h2>
        <p class="mt-0 mb-4 text-sm leading-6 text-[#7c8597] dark:text-[#828b9c]">The latest 100. If you void or delete one in QuickBooks, forget it here so its jobs can be sent again.</p>
        <Message v-if="invoicesError" severity="error" :closable="false">{{ invoicesError }}</Message>
        <div v-else-if="invoicesLoading" class="grid place-items-center p-6"><ProgressSpinner style="width: 2rem; height: 2rem" /></div>
        <p v-else-if="!invoices.length" class="m-0 text-sm text-[#8a93a5] dark:text-[#717c91]">Nothing has been sent yet.</p>
        <ul v-else class="m-0 list-none p-0">
          <li v-for="invoice in invoices" :key="invoice.id" class="flex items-center gap-3 border-t border-[#edf0f4] dark:border-[#27313f] py-3">
            <span class="min-w-0 flex-1">
              <strong v-if="invoice.quickBooksId" class="block text-sm">Invoice {{ invoice.docNumber || invoice.quickBooksId }}</strong>
              <strong v-else class="block text-sm text-[#c2410c] dark:text-[#f26329]">Not confirmed by QuickBooks</strong>
              <small class="block truncate text-[#8a93a4] dark:text-[#727d91]">{{ propertyNames.get(invoice.propertyId ?? '') || 'Unknown property' }} · {{ formatTimestamp(invoice.created) }}</small>
              <small v-if="invoice.jobs.length" class="block text-[#8a93a4] dark:text-[#727d91]">{{ invoice.jobs.map((job) => `WO #${job.workOrderNum || '—'} job #${job.num || '—'}`).join(', ') }}</small>
            </span>
            <span class="text-sm font-bold tabular-nums">{{ money(invoice.total) }}</span>
            <Button type="button" label="Forget" size="small" severity="secondary" text :disabled="busy" @click="forgetting = invoice" />
          </li>
        </ul>
      </section>

      <Dialog :visible="!!forgetting" modal header="Forget invoice" class="w-[min(28rem,calc(100vw-2rem))]" :closable="!busy" :close-on-escape="!busy" @update:visible="forgetting = null">
        <p v-if="forgetting?.quickBooksId" class="mt-0 text-sm text-[#5f687b] dark:text-[#8890a3]">Void or delete this invoice in QuickBooks first, or sending its jobs again will bill them twice. The jobs stay Invoiced until you change them back to Ready to Bill.</p>
        <p v-else class="mt-0 text-sm text-[#5f687b] dark:text-[#8890a3]">This invoice may exist in QuickBooks. Check there, and delete it if so, or sending its jobs again will bill them twice. To finish sending it instead, cancel and send the same jobs from Ready to Bill.</p>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="busy" @click="forgetting = null" />
          <Button type="button" label="Forget" severity="danger" :loading="busy" @click="forget" />
        </div>
      </Dialog>

      <Dialog v-model:visible="removeKeysDialogOpen" modal header="Remove app keys" class="w-[min(28rem,calc(100vw-2rem))]">
        <p class="mt-0 text-sm text-[#5f687b] dark:text-[#8890a3]">This also disconnects QuickBooks.</p>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="busy" @click="removeKeysDialogOpen = false" />
          <Button type="button" label="Remove" severity="danger" :loading="busy" @click="removeKeys" />
        </div>
      </Dialog>

      <Dialog v-model:visible="disconnectDialogOpen" modal header="Disconnect QuickBooks" class="w-[min(28rem,calc(100vw-2rem))]">
        <p class="mt-0 text-sm text-[#5f687b] dark:text-[#8890a3]">Jobs can’t be sent to QuickBooks until you connect again. Invoices already there stay.</p>
        <div class="flex justify-end gap-2">
          <Button type="button" label="Cancel" severity="secondary" text :disabled="busy" @click="disconnectDialogOpen = false" />
          <Button type="button" label="Disconnect" severity="danger" :loading="busy" @click="disconnect" />
        </div>
      </Dialog>
    </main>
  </div>
</template>
