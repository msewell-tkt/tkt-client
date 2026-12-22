import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

/** A service item name of the tenant and what it is called in other languages, by language code. */
export interface ItemName {
  name: string
  translations: Record<string, string>
  /** False when "Auto translation" is switched off for the name. */
  autoTranslate: boolean
}

export interface ItemNames {
  /** The tenant's languages besides English (Settings). */
  languages: string[]
  items: ItemName[]
}

export interface NamePreview {
  /** The language the text was written in. */
  language: string
  /** The text by language code, English (`en`) included. */
  texts: Record<string, string>
}

class ItemNameService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async itemNames(): Promise<ItemNames> {
    const payload = await this.data<Partial<ItemNames> | null>(await this.get('/service-item-names'), 'Couldn’t load service item names.')
    // the server leaves out what is empty
    return {
      languages: payload?.languages ?? [],
      items: (payload?.items ?? []).map((item) => ({ name: item.name, translations: item.translations ?? {}, autoTranslate: item.autoTranslate !== false })),
    }
  }

  /** Translates a name, or a note, being typed; nothing is saved. Null when translation is not set up. */
  async preview(text: string, note = false): Promise<NamePreview | null> {
    const response = await this.post('/service-item-names/preview', { text, note })
    if (response.status === 204) return null
    return this.data<NamePreview>(response, 'Couldn’t translate right now.')
  }

  /** A blank `text` removes the name in that language. */
  async save(name: string, language: string, text: string): Promise<void> {
    const response = await this.put('/service-item-names', { name, language, text })
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to save the name.'))
  }
}

export const itemNameService = new ItemNameService(auth)
