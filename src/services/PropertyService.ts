import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

/** A property contact. The API stores contacts as users (`User` in tkt-core). */
export interface Contact {
  id: string | null
  email: string
  firstName: string
  lastName: string
  phone: string
}

export interface ServiceItem {
  id: string | null
  name: string
  cost: number | null
  list: number | null
  extra: boolean
  /** Sent only: false keeps the name as typed. */
  autoTranslate?: boolean
}

/** The property already has a service item with that name. */
export class DuplicateServiceItemError extends Error {}

/** A property resource: a picture kept with the property, such as a paint color. */
export interface PropertyResource {
  id: string | null
  resource: string
  /** What it is, such as a room and its paint color. */
  name?: string | null
  /** The name in other languages, by language code, once translated. */
  nameTranslations?: Record<string, string> | null
}

export interface Property {
  id: string | null
  name: string
  description: string
  /** The "Auto translation" choice for the notes (`description`). */
  autoTranslateDescription?: boolean
  /** The notes in another language, by language code. */
  descriptionTranslations?: Record<string, string>
  address1: string
  address2: string
  city: string
  state: string
  postalCode: string
  phone: string
  requiresApproval: boolean
  securityCode: string
  primaryContact: Contact | null
  image: string
  archived: boolean
  /** The "Communicate with property" switch: whether the property is told about its work (the day-before notice). */
  notifyDayBefore: boolean
}

export interface PropertyView {
  properties: Property[]
  activeProperties: number
  propertyContacts: number
}

function photo(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

class PropertyService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async list(): Promise<PropertyView> {
    const payload = await this.data<Partial<PropertyView> | null>(
      await this.get('/properties'),
      'Couldn’t load properties.',
    )
    return {
      properties: Array.isArray(payload?.properties) ? payload.properties : [],
      activeProperties: payload?.activeProperties ?? 0,
      propertyContacts: payload?.propertyContacts ?? 0,
    }
  }

  /**
   * Creates the property when `id` is null, otherwise updates it. When creating, `cloneServiceItemsFromPropertyId`
   * copies every service item of that property onto the new one (the server ignores it on an update).
   */
  async save(property: Property, cloneServiceItemsFromPropertyId?: string | null): Promise<Property> {
    const body = cloneServiceItemsFromPropertyId && !property.id ? { ...property, cloneServiceItemsFromPropertyId } : property
    return this.data<Property>(await this.post('/properties', body), 'Unable to save the property.')
  }

  async contacts(propertyId: string): Promise<Contact[]> {
    return this.fetchList(`/properties/${propertyId}/contacts`, 'Couldn’t load contacts.')
  }

  async saveContact(propertyId: string, contact: Contact): Promise<Contact> {
    return this.data<Contact>(
      await this.post(`/properties/${propertyId}/contacts`, contact),
      'Unable to save the contact.',
    )
  }

  /** The property's service items: what a job at the property can use. */
  async serviceItems(propertyId: string): Promise<ServiceItem[]> {
    return this.fetchList(`/properties/${propertyId}/service-items`, 'Couldn’t load service items.')
  }

  /** Creates or updates a service item. Throws {@link DuplicateServiceItemError} when the property has the name. */
  async saveServiceItem(propertyId: string, item: ServiceItem): Promise<ServiceItem> {
    const response = await this.post(`/properties/${propertyId}/service-items`, item)
    if (response.status === 409) throw new DuplicateServiceItemError(await this.errorMessage(response, 'This service item already exists for this property.'))
    return this.data<ServiceItem>(response, 'Unable to save the service item.')
  }

  async resources(propertyId: string): Promise<PropertyResource[]> {
    return this.fetchList(`/properties/${propertyId}/resources`, 'Couldn’t load resources.')
  }

  /** Sets the property's image, replacing any current one; answers with the property. */
  async uploadImage(propertyId: string, file: File): Promise<Property> {
    return this.data<Property>(await this.post(`/properties/${propertyId}/image`, photo(file)), 'Unable to upload the image.')
  }

  async removeImage(propertyId: string): Promise<Property> {
    return this.data<Property>(await this.delete(`/properties/${propertyId}/image`), 'Unable to remove the image.')
  }

  async uploadResource(propertyId: string, file: File): Promise<PropertyResource> {
    return this.data<PropertyResource>(await this.post(`/properties/${propertyId}/resources`, photo(file)), 'Unable to upload the image.')
  }

  /** Saves a resource's name; an empty one removes it. */
  async saveResource(propertyId: string, resource: PropertyResource): Promise<PropertyResource> {
    return this.data<PropertyResource>(await this.post(`/properties/${propertyId}/resources`, resource), 'Unable to save the name.')
  }

  async deleteResource(propertyId: string, resourceId: string): Promise<void> {
    const response = await this.delete(`/properties/${propertyId}/resources/${resourceId}`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to delete the image.'))
  }

  private async fetchList<T>(path: string, fallback: string): Promise<T[]> {
    const payload = await this.data<T[] | null>(await this.get(path), fallback)
    return Array.isArray(payload) ? payload : []
  }
}

export { PropertyService }
export const propertyService = new PropertyService(auth)
