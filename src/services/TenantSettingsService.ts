import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

/** The signed-in user's tenant (`GET /tenant/settings`). `timeZone` is an IANA name such as `America/New_York`. */
export interface TenantSettings {
  id: string
  name: string
  timeZone: string
  /** Languages besides English that service items are named in. */
  languages: string[]
  supportedLanguages: string[]
}

class TenantSettingsService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async load(): Promise<TenantSettings> {
    return this.settings(await this.get('/tenant/settings'), 'Couldn’t load the settings.')
  }

  /** Admin only. */
  async saveTimeZone(timeZone: string): Promise<TenantSettings> {
    return this.settings(await this.put('/tenant/settings', { timeZone }), 'Unable to save the time zone.')
  }

  /** Admin only. */
  async saveLanguages(languages: string[]): Promise<TenantSettings> {
    return this.settings(await this.put('/tenant/settings', { languages }), 'Unable to save the languages.')
  }

  private async settings(response: Response, fallback: string): Promise<TenantSettings> {
    const settings = await this.data<TenantSettings>(response, fallback)
    // the server leaves out an empty list
    return { ...settings, languages: settings.languages ?? [], supportedLanguages: settings.supportedLanguages ?? [] }
  }
}

export { TenantSettingsService }
export const tenantSettingsService = new TenantSettingsService(auth)
