import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY'
export type Weekday = 'SUNDAY' | 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY'

export const WEEKDAYS: Weekday[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

/** How and when a visit repeats. Calendar days are `YYYY-MM-DD`, `time` is `HH:mm` in the tenant's zone. */
export interface VisitPattern {
  frequency: Frequency
  /** Every N days, weeks or months. */
  interval: number
  weekdays: Weekday[]
  /** Monthly by date; 31 means the last day of shorter months. */
  dayOfMonth: number | null
  /** Monthly by weekday: 1 to 4, or -1 for the last. */
  weekOfMonth: number | null
  time: string
  startDate: string
  endDate: string | null
  /** How many days ahead the work order is created. */
  leadDays: number
}

export interface RecurringVisit extends VisitPattern {
  id: string
  property: { id: string; name: string | null }
  serviceItem: { id: string; name: string | null }
  unit: string | null
  assignedTo: { id: string; firstName: string | null; lastName: string | null } | null
  note: string | null
  purchaseOrder: string | null
  active: boolean
  /** The next dates that don't have a work order yet. */
  upcoming: string[]
  /** Why the latest visit could not be created. */
  problem: string | null
}

export interface RecurringVisitBody extends VisitPattern {
  property: { id: string }
  serviceItem: { id: string }
  unit: string | null
  assignedTo: { id: string } | null
  note: string | null
  purchaseOrder: string | null
  active: boolean
}

/** One coming visit of a schedule. */
export interface VisitDate {
  /** The date the pattern gives, which identifies the visit. */
  date: string
  /** Where it is now; absent for a work order returned to the unscheduled queue or deleted. */
  scheduledDate?: string | null
  time?: string | null
  state: 'PLANNED' | 'CREATED' | 'SKIPPED' | 'DELETED'
  workOrderId?: string | null
  /** The job's status, once there is one. */
  status?: string | null
  /** Whether it can be skipped or moved (or, when skipped, restored). */
  changeable: boolean
}

/** The API leaves null values and empty lists out. */
function revive(visit: RecurringVisit): RecurringVisit {
  return {
    ...visit,
    weekdays: visit.weekdays ?? [],
    upcoming: visit.upcoming ?? [],
    dayOfMonth: visit.dayOfMonth ?? null,
    weekOfMonth: visit.weekOfMonth ?? null,
    endDate: visit.endDate ?? null,
    unit: visit.unit ?? null,
    assignedTo: visit.assignedTo ?? null,
    note: visit.note ?? null,
    purchaseOrder: visit.purchaseOrder ?? null,
    problem: visit.problem ?? null,
  }
}

/** Recurring visits (`/api/recurring-visits`), for Admins, Super Admins and Dispatchers. */
class RecurringVisitService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  async list(): Promise<RecurringVisit[]> {
    const payload = await this.data<RecurringVisit[] | null>(await this.get('/recurring-visits'), 'Couldn’t load recurring visits.')
    return Array.isArray(payload) ? payload.map(revive) : []
  }

  /** Creates the visit, or saves it when `id` is given. Work orders already due are created at once. */
  async save(body: RecurringVisitBody, id?: string): Promise<RecurringVisit> {
    const response = id ? await this.put(`/recurring-visits/${id}`, body) : await this.post('/recurring-visits', body)
    return revive(await this.data<RecurringVisit>(response, 'Unable to save the recurring visit.'))
  }

  async dates(id: string): Promise<VisitDate[]> {
    const payload = await this.data<VisitDate[] | null>(await this.get(`/recurring-visits/${id}/dates`), 'Couldn’t load upcoming visits.')
    return Array.isArray(payload) ? payload : []
  }

  /** Calls off one visit (a created job becomes Canceled), or takes that back. */
  async setSkipped(id: string, date: string, skipped: boolean): Promise<void> {
    await this.act(`/recurring-visits/${id}/dates/${date}/${skipped ? 'skip' : 'restore'}`, undefined, skipped ? 'Unable to skip the visit.' : 'Unable to restore the visit.')
  }

  /** Puts one visit on another day or time; the pattern stays. */
  async move(id: string, date: string, to: { date: string; time: string }): Promise<void> {
    await this.act(`/recurring-visits/${id}/dates/${date}/move`, to, 'Unable to move the visit.')
  }

  private async act(path: string, body: unknown, fallback: string): Promise<void> {
    const response = await this.post(path, body)
    if (!response.ok) throw new Error(await this.errorMessage(response, fallback))
  }

  /** Stops the schedule; its work orders stay. */
  async remove(id: string): Promise<void> {
    const response = await this.delete(`/recurring-visits/${id}`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to delete the recurring visit.'))
  }
}

export const recurringVisitService = new RecurringVisitService(auth)
