import { BaseApiService, type ApiAuthentication } from './BaseApiService'
import { auth } from '../auth'
import type { User } from './User'
import { reviveJob, type JobListItem, type WorkOrderProperty } from './WorkOrderService'

/** An age range of the aging report. The server owns the edges, so every view of the report agrees. */
export interface AgingBucket {
  key: string
  label: string
  minDays: number
  /** Null for the open-ended last bucket. */
  maxDays: number | null
}

/** Counts across all open jobs (for the property asked for), whatever the list is filtered to. */
export interface AgingSummary {
  open: number
  /** Jobs in their status longer than {@link OpenJobsAgingReport.staleDays}. */
  stale: number
  unassigned: number
  unscheduled: number
  /** Null when there are no open jobs. */
  oldestDaysInStatus: number | null
}

/** One open status's row of the status × age table. */
export interface AgingRow {
  /** The status label (`Go Back`), as in `StatusEnum`. */
  status: string
  /** Bucket key → number of jobs; every bucket is present. */
  counts: Record<string, number>
  total: number
  avgDaysInStatus: number | null
}

/** An open job as the job list sends it, plus how long it has been in its current status. */
export interface AgingJob extends JobListItem {
  /** ISO instant the job entered its current status (its creation when the history has no record of that). */
  inStatusSince: string
  /** Whole days from `inStatusSince` to the report's `asOf`. */
  daysInStatus: number
  /** Key of the bucket `daysInStatus` falls in. */
  bucket: string
  /** Who gave the job its current status, when the history records it. */
  statusBy: User | null
}

export interface OpenJobsAgingReport {
  /** ISO instant the ages were measured at. */
  asOf: string
  buckets: AgingBucket[]
  staleDays: number
  summary: AgingSummary
  /** Every open status in workflow order, including those with no jobs. */
  matrix: AgingRow[]
  /** One page of the jobs matching `status` and `bucket`, longest in status first. */
  jobs: AgingJob[]
  /** Matches for the list across all pages. */
  total: number
}

export interface OpenJobsAgingQuery {
  /** Limits the whole report to one property. */
  propertyId?: string
  /** Filters the job list only; the summary and table always cover every open status. */
  status?: string
  /** A bucket key; filters the job list only. */
  bucket?: string
  /** Page size (API default 50, max 200). */
  limit?: number
  offset?: number
}

/** A Ready to Bill job as the job list sends it, plus when it became ready and what to bill for it. */
export interface ReadyJob extends JobListItem {
  /** ISO instant the job became Ready to Bill (its creation when the history has no record of that). */
  readySince: string
  /** Whole days from `readySince` to the report's `asOf`. */
  daysReady: number
  /** How many extras the job has. */
  extraCount: number
  extrasList: number
  extrasCost: number
  /** The job's list price plus its extras': what to bill. */
  totalList: number
  /** The job's cost plus its extras'. */
  totalCost: number
}

/** One property's Ready to Bill jobs, waiting longest first. */
export interface ReadyProperty {
  property: WorkOrderProperty
  jobCount: number
  /** Sum of the jobs' `totalList`. */
  list: number
  /** Sum of the jobs' `totalCost`. */
  cost: number
  oldestDaysReady: number
  jobs: ReadyJob[]
}

export interface ReadyToBillReport {
  /** ISO instant the report was made. */
  asOf: string
  totals: { jobs: number; list: number; cost: number; oldestDaysReady: number | null }
  /** Properties with Ready to Bill jobs, in name order. */
  properties: ReadyProperty[]
}

class ReportService extends BaseApiService {
  constructor(authentication: ApiAuthentication) {
    super(authentication)
  }

  /** Open jobs by status and time in status (`GET /api/reports/open-jobs-aging`). */
  async openJobsAging(query: OpenJobsAgingQuery = {}): Promise<OpenJobsAgingReport> {
    const params = new URLSearchParams()
    if (query.propertyId) params.set('propertyId', query.propertyId)
    if (query.status) params.set('status', query.status)
    if (query.bucket) params.set('bucket', query.bucket)
    if (query.limit) params.set('limit', String(query.limit))
    if (query.offset) params.set('offset', String(query.offset))
    const qs = params.toString()
    const payload = await this.data<Partial<OpenJobsAgingReport> | null>(
      await this.get(`/reports/open-jobs-aging${qs ? `?${qs}` : ''}`),
      'Couldn’t load the aging report.',
    )
    // The API leaves out nulls and empty lists, so every optional field is filled back in here.
    const jobs: AgingJob[] = Array.isArray(payload?.jobs)
      ? payload.jobs.map((job) => ({
          ...job,
          ...reviveJob(job),
          workOrder: job.workOrder ?? null,
          updated: job.updated ?? null,
          statusBy: job.statusBy ?? null,
        }))
      : []
    const buckets = Array.isArray(payload?.buckets) ? payload.buckets.map((bucket) => ({ ...bucket, maxDays: bucket.maxDays ?? null })) : []
    const summary = payload?.summary
    return {
      asOf: payload?.asOf ?? new Date().toISOString(),
      buckets,
      staleDays: payload?.staleDays ?? 7,
      summary: {
        open: summary?.open ?? 0,
        stale: summary?.stale ?? 0,
        unassigned: summary?.unassigned ?? 0,
        unscheduled: summary?.unscheduled ?? 0,
        oldestDaysInStatus: summary?.oldestDaysInStatus ?? null,
      },
      matrix: Array.isArray(payload?.matrix)
        ? payload.matrix.map((row) => ({
            status: row.status,
            counts: Object.fromEntries(buckets.map((bucket) => [bucket.key, row.counts?.[bucket.key] ?? 0])),
            total: row.total ?? 0,
            avgDaysInStatus: row.avgDaysInStatus ?? null,
          }))
        : [],
      jobs,
      total: payload?.total ?? jobs.length,
    }
  }
  /** Every Ready to Bill job, grouped by property, with what to bill (`GET /api/reports/ready-to-bill`). Office roles only. */
  async readyToBill(propertyId?: string): Promise<ReadyToBillReport> {
    const qs = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : ''
    const payload = await this.data<Partial<ReadyToBillReport> | null>(
      await this.get(`/reports/ready-to-bill${qs}`),
      'Couldn’t load the Ready to Bill report.',
    )
    // The API leaves out nulls and empty lists, so every optional field is filled back in here.
    const properties: ReadyProperty[] = Array.isArray(payload?.properties)
      ? payload.properties.map((group) => ({
          property: group.property,
          jobCount: group.jobCount ?? 0,
          list: group.list ?? 0,
          cost: group.cost ?? 0,
          oldestDaysReady: group.oldestDaysReady ?? 0,
          jobs: Array.isArray(group.jobs)
            ? group.jobs.map((job) => ({
                ...job,
                ...reviveJob(job),
                workOrder: job.workOrder ?? null,
                updated: job.updated ?? null,
                extraCount: job.extraCount ?? 0,
                extrasList: job.extrasList ?? 0,
                extrasCost: job.extrasCost ?? 0,
                totalList: job.totalList ?? 0,
                totalCost: job.totalCost ?? 0,
              }))
            : [],
        }))
      : []
    const totals = payload?.totals
    return {
      asOf: payload?.asOf ?? new Date().toISOString(),
      totals: {
        jobs: totals?.jobs ?? 0,
        list: totals?.list ?? 0,
        cost: totals?.cost ?? 0,
        oldestDaysReady: totals?.oldestDaysReady ?? null,
      },
      properties,
    }
  }
}

export { ReportService }
export const reportService = new ReportService(auth)
