import { BaseApiService } from './BaseApiService'

export interface TenantRegistration {
  tenantName: string
  firstName: string
  lastName: string
  email: string
  phone: string
  /** Agreed to transactional text messages; needs a phone number. */
  smsTransactional: boolean
  /** Accepted the Terms of Service and Privacy Policy (required). */
  termsAccepted: boolean
  /** IANA time zone of the new workspace, e.g. `America/New_York`. */
  timeZone: string
}

/** What the confirmation page shows before the person confirms (`GET /tenant-registrations/{token}`). */
export interface TenantRegistrationView {
  email: string
  tenantName: string
  existingUser: boolean
  expiresAt: string
  timeZone?: string
  /** True when a logo was uploaded with the registration; it is served at `logoUrl(token)`. */
  hasLogo?: boolean
}

/** The workspace created once the email is confirmed. A new user has been emailed a PIN; an existing one has not. */
export interface TenantRegistrationResult {
  tenantId: string
  tenantName: string
  email: string
  existingUser: boolean
}

const BAD_LINK = 'This link is invalid or has expired. Start again to get a new one.'

/** Self-service tenant sign-up. Every call is anonymous: the emailed token is the credential. */
class TenantRegistrationService extends BaseApiService {
  constructor() {
    super()
  }

  /** Emails the address a confirmation link (`POST /tenant-registrations`, multipart with an optional `logo` file). Nothing is created until it is confirmed. */
  async register(registration: TenantRegistration, logo?: File | null): Promise<void> {
    // Sent as multipart so the optional logo travels with the fields; the API keeps it until the email is confirmed.
    const form = new FormData()
    Object.entries(registration).forEach(([key, value]) => form.append(key, String(value)))
    if (logo) form.append('logo', logo)
    const response = await this.post('/public/tenant-registrations', form, { authenticated: false })
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to start your registration.'))
  }

  /** Where the logo uploaded with the registration is served (anonymous; the token is the credential). */
  logoUrl(token: string): string {
    return this.url(`/public/tenant-registrations/${encodeURIComponent(token)}/logo`)
  }

  async view(token: string): Promise<TenantRegistrationView> {
    const response = await this.get(`/public/tenant-registrations/${encodeURIComponent(token)}`, { authenticated: false })
    if (response.status === 404) throw new Error(BAD_LINK)
    return this.data<TenantRegistrationView>(response, 'Couldn’t load your registration.')
  }

  /** Creates the tenant and its first admin, and emails a new user their PIN. The token works once. */
  async verify(token: string): Promise<TenantRegistrationResult> {
    const response = await this.post(`/public/tenant-registrations/${encodeURIComponent(token)}/verify`, undefined, { authenticated: false })
    if (response.status === 404) throw new Error(BAD_LINK)
    return this.data<TenantRegistrationResult>(response, 'Unable to confirm your email.')
  }
}

export { TenantRegistrationService }
export const tenantRegistrationService = new TenantRegistrationService()
