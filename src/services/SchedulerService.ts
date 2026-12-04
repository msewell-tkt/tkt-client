import { startOfDay, tenantTimeZone } from '../utils/timeZone'
import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'
import type { RoleEnum } from '../constants/roles'

/** Shapes returned by tkt-core `GET /scheduler/weekly` (only the fields the client reads). */
/** A tenant user type (e.g. Painter), whose names are the values of the weekly endpoint's `userType` filter. */
export interface UserType {
  id: string
  name: string
}

export interface ScheduleProperty {
  id: string
  name: string
}

export interface ScheduleWorkOrder {
  id: string
  num: string | null
  unit: string | null
  status: string | null
  property: ScheduleProperty | null
}

export interface ScheduleServiceItem {
  id: string
  name: string | null
}

export interface ScheduleJob {
  id: string
  num: string | null
  /** ISO instant. */
  scheduled: string | null
  status: string | null
  priority: number
  purchaseOrder: string | null
  dispatched: boolean
  alert: boolean
  techUpdated: boolean
  workOrder: ScheduleWorkOrder | null
  serviceItem: ScheduleServiceItem | null
}

/** A note on a team member's row of the scheduler for a day or a run of days (`SchedulerEvent` in tkt-core). */
export interface ScheduleEvent {
  id: string
  userId: string
  name: string
  /** First day, as a calendar date (`2026-11-25`), no time zone. */
  startDate: string
  /** Last day, inclusive; equal to `startDate` for a one-day note. */
  endDate: string
  createdBy: string | null
}

/** What `POST` and `PUT /scheduler/events` take. Leave out `endDate` for a one-day note. */
export interface ScheduleEventBody {
  userId: string
  name: string
  startDate: string
  endDate?: string | null
}

export interface ScheduleUser {
  id: string
  email: string | null
  firstName: string | null
  lastName: string | null
  image: string | null
  /** Row background color on the scheduler, as `#rrggbb`. */
  color?: string | null
  roles: RoleEnum[] | null
  workOrderJobs: ScheduleJob[] | null
  /** Notes touching the week; every day they cover is in `startDate`–`endDate`. */
  schedulerEvents: ScheduleEvent[] | null
}

export interface JobMove {
  /** Team member the job is assigned to; null leaves it unassigned. */
  assignedTo: string | null
  /** New scheduled time. The API uses its local calendar day (in `tz`) to find the day's jobs. */
  scheduled: Date
  /** 0-based position within that day; omitted means last. */
  priority?: number
}

/** `PUT /scheduler/jobs/{jobId}` response (`ScheduleMoveResult` in tkt-core). */
export interface JobMoveResult {
  jobId: string
  assignedTo: string | null
  /** Epoch milliseconds. */
  scheduled: number
  priority: number
  /** A job that changes day or assignee is no longer dispatched. */
  dispatched: boolean
  /** New priority of every job in the target day, including this one. */
  dayOrder: Array<{ jobId: string; priority: number }>
}

/** Someone with unfinished jobs on a day; `dispatched` of their `jobs` were already sent to them. */
export interface DispatchTechnician {
  id: string
  firstName: string | null
  lastName: string | null
  email: string | null
  jobs: number
  dispatched: number
}

export interface DispatchDay {
  /** `YYYY-MM-DD`. */
  day: string
  technicians: DispatchTechnician[]
  /** False while schedule emails aren't set up on the server. */
  emailReady: boolean
}

export interface DispatchResult {
  day: string
  sent: { userId: string; name: string | null; email: string; jobs: number }[]
  notSent: { userId: string; name: string | null; reason: string }[]
  /** Jobs marked dispatched across everyone the email went to. */
  dispatchedJobs: number
}

class SchedulerService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  /**
   * Technicians with their jobs for the 7 calendar days starting at `weekStart` (`YYYY-MM-DD`). Days run from
   * midnight to midnight in the tenant's time zone, which the API knows. With `userTypes`, only the users in any
   * of them, and their jobs, are included.
   */
  async weekly(weekStart: string, userTypes: string[] = []): Promise<ScheduleUser[]> {
    // startDate and tz are what a server without tenant time zones still requires; a current one ignores them.
    const params = new URLSearchParams({
      startDay: weekStart,
      startDate: String(startOfDay(weekStart).getTime()),
      tz: tenantTimeZone.value,
    })
    userTypes.forEach((userType) => params.append('userType', userType))
    const payload = await this.data<ScheduleUser[] | null>(
      await this.get(`/scheduler/weekly?${params}`),
      'Couldn’t load the schedule.',
    )
    return Array.isArray(payload) ? payload : []
  }

  /** User types of the tenant, sorted by name (`GET /api/user-types`). */
  async userTypes(): Promise<UserType[]> {
    const payload = await this.data<UserType[] | null>(await this.get('/user-types'), 'Couldn’t load user types.')
    return Array.isArray(payload) ? payload : []
  }

  /** Moves a job to another day, team member or position. Requires the Admin or Super Admin role. */
  async moveJob(jobId: string, move: JobMove): Promise<JobMoveResult> {
    return this.data<JobMoveResult>(
      await this.put(`/scheduler/jobs/${jobId}`, {
        assignedTo: move.assignedTo,
        scheduled: move.scheduled.getTime(),
        priority: move.priority,
        tz: tenantTimeZone.value,
      }),
      'Unable to move the job.',
    )
  }

  /** Returns a job to the unscheduled queue: clears its date and team member and sets it back to New (`POST /scheduler/jobs/{jobId}/unschedule`). Requires the Admin, Super Admin or Dispatcher role. */
  async unscheduleJob(jobId: string): Promise<void> {
    const response = await this.post(`/scheduler/jobs/${jobId}/unschedule`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to unschedule the job.'))
  }

  /**
   * New jobs missing a date or a technician (`GET /scheduler/unscheduled`), for the unscheduled queue. Jobs in any other status are never in it.
   * Alerted jobs come first, then oldest first; the API returns at most `limit` (default 200, max 1000).
   */
  async unscheduled(limit?: number): Promise<ScheduleJob[]> {
    const query = limit ? `?limit=${limit}` : ''
    const payload = await this.data<ScheduleJob[] | null>(
      await this.get(`/scheduler/unscheduled${query}`),
      'Couldn’t load unscheduled jobs.',
    )
    return Array.isArray(payload) ? payload : []
  }

  /** Adds a note to a team member's day or run of days (`POST /scheduler/events`). Requires the Admin or Super Admin role. */
  async createEvent(body: ScheduleEventBody): Promise<ScheduleEvent> {
    return this.data<ScheduleEvent>(await this.post('/scheduler/events', body), 'Unable to add the note.')
  }

  /** Replaces a note's team member, text and days (`PUT /scheduler/events/{id}`). Requires the Admin or Super Admin role. */
  async updateEvent(id: string, body: ScheduleEventBody): Promise<ScheduleEvent> {
    return this.data<ScheduleEvent>(await this.put(`/scheduler/events/${id}`, body), 'Unable to save the note.')
  }

  /** Deletes a note (`DELETE /scheduler/events/{id}`). Requires the Admin or Super Admin role. */
  async deleteEvent(id: string): Promise<void> {
    const response = await this.delete(`/scheduler/events/${id}`)
    if (!response.ok) throw new Error(await this.errorMessage(response, 'Unable to delete the note.'))
  }

  /**
   * Everyone with unfinished jobs on `day` (`YYYY-MM-DD` in the tenant's time zone; default today), by name
   * (`GET /api/dispatch`). `emailReady` is false while schedule emails aren't set up. Office roles only.
   */
  async dispatchDay(day?: string): Promise<DispatchDay> {
    const payload = await this.data<Partial<DispatchDay> | null>(
      await this.get(`/dispatch${day ? `?day=${encodeURIComponent(day)}` : ''}`),
      'Couldn’t load who is working that day.',
    )
    // The API leaves out empty lists.
    return {
      day: payload?.day ?? day ?? '',
      technicians: Array.isArray(payload?.technicians)
        ? payload.technicians.map((tech) => ({ ...tech, jobs: tech.jobs ?? 0, dispatched: tech.dispatched ?? 0 }))
        : [],
      emailReady: payload?.emailReady ?? false,
    }
  }

  /**
   * Emails each team member their unfinished jobs on `day` and marks those jobs dispatched (`POST /api/dispatch`).
   * Anyone who couldn't be sent to comes back in `notSent` with the reason; the others still go.
   */
  async sendSchedule(day: string, userIds: string[]): Promise<DispatchResult> {
    const payload = await this.data<Partial<DispatchResult> | null>(
      await this.post('/dispatch', { day, userIds }),
      'Unable to send the schedule.',
    )
    return {
      day: payload?.day ?? day,
      sent: Array.isArray(payload?.sent) ? payload.sent : [],
      notSent: Array.isArray(payload?.notSent) ? payload.notSent : [],
      dispatchedJobs: payload?.dispatchedJobs ?? 0,
    }
  }
}

export { SchedulerService }
export const schedulerService = new SchedulerService(auth)
