import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

export interface QuickBooksStatus {
  /** False when the server has no QuickBooks keys. */
  available: boolean
  connected: boolean
  companyName: string | null
  /** The product or service invoice lines are booked to; required before sending. */
  itemId: string | null
}

export type QuickBooksEnvironment = 'sandbox' | 'production'

/** The tenant's own Intuit app keys. The secret is never sent back. */
export interface QuickBooksApp {
  /** False when the server can't store keys. */
  storageReady: boolean
  /** True when the server has keys that tenants without their own use. */
  serverKeys: boolean
  clientId: string | null
  environment: QuickBooksEnvironment | null
  /** What the tenant's Intuit app must list as a redirect URI. */
  redirectUri: string
}

export interface QuickBooksItem {
  id: string
  name: string
}

export interface QuickBooksSendResult {
  invoices: { id: string; quickBooksId: string; docNumber: string | null; jobIds: string[] }[]
  failures: { jobIds: string[]; message: string }[]
}

export interface QuickBooksInvoice {
  id: string
  propertyId: string | null
  /** Null when QuickBooks never answered, so the invoice may or may not exist there. */
  quickBooksId: string | null
  docNumber: string | null
  total: number
  created: string
  jobs: { id: string; workOrderNum: string | null; num: string | null }[]
}

/** Most jobs one send takes. */
export const QUICKBOOKS_MAX_JOBS = 200

/** The tenant's QuickBooks Online connection (`/quickbooks` in tkt-core). */
class QuickBooksService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  /** Office roles. */
  async status(): Promise<QuickBooksStatus> {
    return this.toStatus(await this.get('/quickbooks'), 'Couldn’t load the QuickBooks connection.')
  }

  async app(): Promise<QuickBooksApp> {
    return this.toApp(await this.get('/quickbooks/app'), 'Couldn’t load the QuickBooks app keys.')
  }

  /** A blank `clientSecret` keeps the saved one. */
  async saveApp(clientId: string, clientSecret: string, environment: QuickBooksEnvironment): Promise<QuickBooksApp> {
    return this.toApp(await this.put('/quickbooks/app', { clientId, clientSecret, environment }), 'Unable to save the app keys.')
  }

  async removeApp(): Promise<QuickBooksApp> {
    return this.toApp(await this.delete('/quickbooks/app'), 'Unable to remove the app keys.')
  }

  private async toApp(response: Response, fallback: string): Promise<QuickBooksApp> {
    const payload = await this.data<QuickBooksApp>(response, fallback)
    return { ...payload, clientId: payload.clientId ?? null, environment: payload.environment ?? null }
  }

  /** Intuit's consent page, to send the browser to. */
  async authorizationUrl(): Promise<string> {
    const payload = await this.data<{ url: string }>(await this.post('/quickbooks/authorization'), 'Unable to connect to QuickBooks.')
    return payload.url
  }

  /** Finishes connecting with what Intuit returned. */
  async connect(code: string, state: string, realmId: string): Promise<QuickBooksStatus> {
    return this.toStatus(await this.post('/quickbooks/connection', { code, state, realmId }), 'Unable to connect to QuickBooks.')
  }

  async disconnect(): Promise<void> {
    const response = await this.delete('/quickbooks/connection')
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to disconnect QuickBooks.'))
  }

  async items(): Promise<QuickBooksItem[]> {
    const payload = await this.data<QuickBooksItem[] | null>(await this.get('/quickbooks/items'), 'Couldn’t load the QuickBooks products and services.')
    return Array.isArray(payload) ? payload : []
  }

  async chooseItem(itemId: string): Promise<QuickBooksStatus> {
    return this.toStatus(await this.put('/quickbooks/settings', { itemId }), 'Unable to save the product or service.')
  }

  /** Invoices up to {@link QUICKBOOKS_MAX_JOBS} Ready to Bill jobs, one invoice per property. Office roles. */
  async send(jobIds: string[]): Promise<QuickBooksSendResult> {
    const payload = await this.data<Partial<QuickBooksSendResult> | null>(await this.post('/quickbooks/invoices', { jobIds }), 'Unable to send the jobs to QuickBooks.')
    // The API leaves out nulls and empty lists.
    return {
      invoices: (payload?.invoices ?? []).map((invoice) => ({ ...invoice, docNumber: invoice.docNumber ?? null, jobIds: invoice.jobIds ?? [] })),
      failures: (payload?.failures ?? []).map((failure) => ({ ...failure, jobIds: failure.jobIds ?? [] })),
    }
  }

  /** The latest 100 invoices sent, newest first. */
  async invoices(): Promise<QuickBooksInvoice[]> {
    const payload = await this.data<QuickBooksInvoice[] | null>(await this.get('/quickbooks/invoices'), 'Couldn’t load the sent invoices.')
    return (Array.isArray(payload) ? payload : []).map((invoice) => ({
      ...invoice,
      propertyId: invoice.propertyId ?? null,
      quickBooksId: invoice.quickBooksId ?? null,
      docNumber: invoice.docNumber ?? null,
      jobs: invoice.jobs ?? [],
    }))
  }

  /** Drops the record of an invoice so its jobs can be sent again; nothing changes in QuickBooks. */
  async forgetInvoice(id: string): Promise<void> {
    const response = await this.delete(`/quickbooks/invoices/${encodeURIComponent(id)}`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to forget the invoice.'))
  }

  private async toStatus(response: Response, fallback: string): Promise<QuickBooksStatus> {
    const payload = await this.data<Partial<QuickBooksStatus> | null>(response, fallback)
    return {
      available: payload?.available ?? false,
      connected: payload?.connected ?? false,
      companyName: payload?.companyName ?? null,
      itemId: payload?.itemId ?? null,
    }
  }
}

export { QuickBooksService }
export const quickBooksService = new QuickBooksService(auth)
