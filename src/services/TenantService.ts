import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'
import type { InvitationResult } from './InvitationService'
import type { PrimaryUser } from './BillingService'
import type { User } from './User'

/** The basic details of a workspace. */
export interface TenantSummary {
  id: string
  name: string
  /** The logo's storage URL, new with every upload; null when the tenant has none. */
  logo?: string | null
}

/** The biggest logo the API accepts, and the types it accepts. */
export const MAX_LOGO_BYTES = 512 * 1024
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

/** A tenant as the Super Admin pages see it (`GET /tenants`). */
export interface TenantDetail extends TenantSummary {
  archived: boolean
  created: string | null
  userCount: number
  /** The tenant's billing contact (an Admin of it); null when it has none. */
  primaryUserId?: string | null
  /** IANA time zone such as `America/New_York`; all of the tenant's times are shown in it. */
  timeZone?: string
  stripeCustomerId?: string | null
  stripeSubscriptionId?: string | null
  /** When the trial-ending reminder check was settled; null until then. */
  trialReminderAt?: string | null
  /** Never billed (grandfathered pricing). */
  billingExempt?: boolean
}

/** What `update` can change. An empty string clears an optional field. */
export interface TenantChanges {
  name?: string
  archived?: boolean
  timeZone?: string
  primaryUserId?: string
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  /** The logo's storage URL. */
  image?: string
  trialReminderAt?: string
  billingExempt?: boolean
}

class TenantService extends BaseApiService {
  constructor(authentication?: ApiAuthentication) {
    super(authentication)
  }

  /** The active tenants, or only the archived ones (`GET /tenants`). Super Admin only. */
  async list(archived = false): Promise<TenantDetail[]> {
    const payload = await this.data<TenantDetail[] | null>(await this.get(archived ? '/tenants?archived=true' : '/tenants'), 'Couldn’t load workspaces.')
    return Array.isArray(payload) ? payload : []
  }

  /** One tenant (`GET /tenants/{id}`). Super Admin only. */
  async detail(tenantId: string): Promise<TenantDetail> {
    return this.data<TenantDetail>(await this.get(`/tenants/${tenantId}`), 'Couldn’t load the workspace.')
  }

  /**
   * Where the tenant's logo image is served (anonymous, so it also works on the login page). `version` (the logo's
   * `logo`) makes the browser fetch a new image right after an upload instead of reusing the old one.
   */
  logoUrl(tenantId: string, version?: string | null): string {
    return this.url(`/public/tenants/${tenantId}/logo${version ? `?v=${encodeURIComponent(version)}` : ''}`)
  }

  /** Sets the tenant's logo (`POST /tenants/{id}/logo`, multipart). Super Admin only. */
  async uploadLogo(tenantId: string, file: File): Promise<TenantDetail> {
    const form = new FormData()
    form.append('file', file)
    return this.data<TenantDetail>(await this.post(`/tenants/${tenantId}/logo`, form), 'Unable to upload the logo.')
  }

  async removeLogo(tenantId: string): Promise<TenantDetail> {
    return this.data<TenantDetail>(await this.delete(`/tenants/${tenantId}/logo`), 'Unable to remove the logo.')
  }

  /** Changes any of the tenant's fields but its ID and timestamps (`POST /tenants/{id}`). Super Admin only. */
  async update(tenantId: string, changes: TenantChanges): Promise<TenantDetail> {
    return this.data<TenantDetail>(await this.post(`/tenants/${tenantId}`, changes), 'Unable to save the workspace.')
  }

  /** Makes an active Admin of the tenant its primary user (`POST /tenants/{id}/primary-user`). Super Admin only. */
  async setPrimaryUser(tenantId: string, userId: string): Promise<PrimaryUser> {
    return this.data<PrimaryUser>(await this.post(`/tenants/${tenantId}/primary-user`, { userId }), 'Unable to set the primary user.')
  }

  /** The tenant's users with their roles there (`GET /tenants/{id}/users`). Super Admin only. */
  async users(tenantId: string): Promise<User[]> {
    const payload = await this.data<User[] | null>(await this.get(`/tenants/${tenantId}/users`), 'Couldn’t load the workspace’s users.')
    return Array.isArray(payload) ? payload : []
  }

  /** Emails each address a registration link for the tenant (`POST /tenants/{id}/invitations`), with the role they get on registering. Super Admin only. */
  async invite(tenantId: string, emails: string[], role?: string): Promise<InvitationResult[]> {
    const payload = await this.data<InvitationResult[] | null>(await this.post(`/tenants/${tenantId}/invitations`, { emails, role }), 'Unable to send the invitations.')
    return Array.isArray(payload) ? payload : []
  }
}

export { TenantService }
export const tenantService = new TenantService(auth)
