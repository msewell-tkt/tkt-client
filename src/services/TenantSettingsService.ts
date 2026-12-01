import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

/** The signed-in user's tenant (`GET /tenant/settings`). `timeZone` is an IANA name such as `America/New_York`. */
export interface TenantSettings {
  id: string
  name: string
  timeZone: string
}

class TenantSettingsService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async load(): Promise<TenantSettings> {
    return this.data<TenantSettings>(await this.get('/tenant/settings'), 'Couldn’t load the settings.')
  }

  /** Admin only. */
  async saveTimeZone(timeZone: string): Promise<TenantSettings> {
    return this.data<TenantSettings>(await this.put('/tenant/settings', { timeZone }), 'Unable to save the time zone.')
  }
}

export { TenantSettingsService }
export const tenantSettingsService = new TenantSettingsService(auth)
