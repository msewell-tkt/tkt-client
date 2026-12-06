import { isClosedStatus } from '../constants/jobStatus'
import type { WorkOrder } from '../services/WorkOrderService'
import { formatInZone } from './timeZone'

export const jobCount = (order: Pick<WorkOrder, 'jobs' | 'jobCount'>) => order.jobCount ?? order.jobs.length

export const openJobCount = (order: Pick<WorkOrder, 'jobs' | 'openJobCount'>) => order.openJobCount ?? order.jobs.filter((job) => !isClosedStatus(job.status)).length

/** `YYYY-MM-DD` dates are shown as calendar dates (no shift); ISO instants and `Date`s in the tenant's time zone. */
export function formatDate(value: string | Date | null) {
  if (!value) return 'Not scheduled'
  const calendarDate = typeof value === 'string' && value.length <= 10
  const date = calendarDate ? new Date(`${value}T00:00:00Z`) : new Date(value)
  return formatInZone(date, { month: 'short', day: 'numeric', year: 'numeric' }, calendarDate ? 'UTC' : undefined)
}

export function formatTimestamp(value: string | null) {
  if (!value) return '—'
  return formatInZone(value, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/** How long ago an ISO instant was, briefly (`12 min`, `3 hr`, `2 days`); older than a week shows the date. */
export function formatAge(value: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr`
  const days = Math.floor(hours / 24)
  if (days < 7) return days === 1 ? '1 day' : `${days} days`
  return formatDate(new Date(value))
}

export function money(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value || 0)
}

export function statusClass(status: string) {
  return ({
    New: 'bg-[#eef0ff] dark:bg-[#070a1d] text-[#5962d8] dark:text-[#979de7]',
    Open: 'bg-[#e8f4ff] dark:bg-[#081521] text-[#2876ae] dark:text-[#4d9dd6]',
    Assigned: 'bg-[#e8f4ff] dark:bg-[#081521] text-[#2876ae] dark:text-[#4d9dd6]',
    Confirmed: 'bg-[#e8f4ff] dark:bg-[#081521] text-[#2876ae] dark:text-[#4d9dd6]',
    Hold: 'bg-[#fff2d8] dark:bg-[#2c210b] text-[#a76708] dark:text-[#f7b85a]',
    'Go Back': 'bg-[#fff2d8] dark:bg-[#2c210b] text-[#a76708] dark:text-[#f7b85a]',
    Serviced: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    Reviewed: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    'Ready to Bill': 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    Invoiced: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    Scheduled: 'bg-[#e8f4ff] dark:bg-[#081521] text-[#2876ae] dark:text-[#4d9dd6]',
    'In progress': 'bg-[#fff2d8] dark:bg-[#2c210b] text-[#a76708] dark:text-[#f7b85a]',
    Completed: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    Complete: 'bg-[#e2f7f1] dark:bg-[#12241f] text-[#13836e] dark:text-[#7cecd7]',
    Canceled: 'bg-[#fdecec] dark:bg-[#1d0a0a] text-[#b33a3a] dark:text-[#cf6b6b]',
  } as Record<string, string>)[status] ?? 'bg-[#f1f2f5] dark:bg-[#131417] text-[#727b8d] dark:text-[#8e95a4]'
}
