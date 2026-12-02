import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

/** The signed-in user's own profile (`ProfileView` in tkt-core), with the consent they have given. */
export interface Profile {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  phone: string | null
  image: string | null
  /** Null until the user has accepted the Terms of Service and Privacy Policy (they are asked at first login). */
  termsAcceptedAt: string | null
  smsTransactional: boolean
  smsConsentAt: string | null
}

class ProfileService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async load(): Promise<Profile> {
    return this.data<Profile>(await this.get('/profile'), 'Unable to load your profile.')
  }

  /** Saves the answer to the consent prompt (`PUT /profile/consent`); `phone` is needed to agree to text messages. */
  async saveConsent(consent: { termsAccepted: boolean; smsTransactional: boolean; phone?: string }): Promise<Profile> {
    return this.data<Profile>(await this.put('/profile/consent', consent), 'Unable to save your choices.')
  }
}

export { ProfileService }
export const profileService = new ProfileService(auth)
