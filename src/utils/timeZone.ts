import { ref } from 'vue'

/**
 * The tenant's time zone. Every time in the app is shown, and every day starts, in it, whatever the browser's zone.
 * Instants travel as ISO strings or epoch milliseconds (UTC); calendar days travel as `YYYY-MM-DD`.
 * It starts as the browser's zone and is set from the session (`setTenantTimeZone`) before any page renders.
 */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const tenantTimeZone = ref(browserTimeZone())

export function setTenantTimeZone(zone: string | null | undefined) {
  if (zone && isValidTimeZone(zone)) tenantTimeZone.value = zone
}

export function isValidTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** The IANA zones the browser knows, for pickers; always includes `current`. */
export function timeZoneOptions(current?: string): string[] {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf
  const zones = new Set<string>(supported ? supported('timeZone') : [])
  if (zones.size === 0) {
    ;['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu', 'UTC'].forEach((zone) => zones.add(zone))
  }
  if (current) zones.add(current)
  return [...zones].sort()
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(zone: string, options: Intl.DateTimeFormatOptions) {
  const key = `${zone}|${JSON.stringify(options)}`
  let found = formatters.get(key)
  if (!found) {
    found = new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone })
    formatters.set(key, found)
  }
  return found
}

/** Formats an instant in the tenant's zone. */
export function formatInZone(value: Date | string | number, options: Intl.DateTimeFormatOptions, zone = tenantTimeZone.value) {
  return formatter(zone, options).format(new Date(value))
}

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  /** 0 = Sunday. */
  weekday: number
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** The wall-clock fields of an instant in a zone. */
export function zonedParts(value: Date | string | number, zone = tenantTimeZone.value): ZonedParts {
  const parts = formatter(zone, {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const field = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    year: Number(field('year')),
    month: Number(field('month')),
    day: Number(field('day')),
    hour: Number(field('hour')) % 24,
    minute: Number(field('minute')),
    weekday: WEEKDAYS.indexOf(field('weekday')),
  }
}

function offsetMs(ms: number, zone: string) {
  const minute = Math.floor(ms / 60_000) * 60_000
  const p = zonedParts(minute, zone)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - minute
}

/** The instant at which a zone's wall clock reads the given date and time (the later one in a repeated hour). */
export function zonedTime(year: number, month: number, day: number, hour = 0, minute = 0, zone = tenantTimeZone.value): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  let instant = wall - offsetMs(wall, zone)
  const corrected = wall - offsetMs(instant, zone)
  if (corrected !== instant) instant = corrected
  return new Date(instant)
}

const pad = (value: number) => String(value).padStart(2, '0')

/** `YYYY-MM-DD` of the calendar day an instant falls on in the zone. */
export function dayOf(value: Date | string | number, zone = tenantTimeZone.value): string {
  const p = zonedParts(value, zone)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

export function today(zone = tenantTimeZone.value) {
  return dayOf(new Date(), zone)
}

function parseDay(day: string): [number, number, number] {
  const [year, month, date] = day.split('-').map(Number)
  return [year, month, date]
}

export function addDays(day: string, amount: number): string {
  const [year, month, date] = parseDay(day)
  const result = new Date(Date.UTC(year, month - 1, date + amount))
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`
}

/** Whole days from `from` to `to`. */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parseDay(from)
  const [ty, tm, td] = parseDay(to)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000)
}

/** 0 = Sunday. */
export function weekdayOf(day: string): number {
  const [year, month, date] = parseDay(day)
  return new Date(Date.UTC(year, month - 1, date)).getUTCDay()
}

/** The Sunday on or before a calendar day. */
export function startOfWeekDay(day: string): string {
  return addDays(day, -weekdayOf(day))
}

/** Midnight, in the zone, at the start of a calendar day. */
export function startOfDay(day: string, zone = tenantTimeZone.value): Date {
  const [year, month, date] = parseDay(day)
  return zonedTime(year, month, date, 0, 0, zone)
}

/**
 * Date pickers work in the browser's zone. A "wall" date carries the tenant-zone clock reading in the browser's
 * local fields, so the picker shows the tenant's time; these two convert to and from the real instant.
 */
export function toWallDate(value: Date | null): Date | null {
  if (!value) return null
  const p = zonedParts(value)
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute)
}

export function fromWallDate(value: Date | null): Date | null {
  if (!value) return null
  return zonedTime(value.getFullYear(), value.getMonth() + 1, value.getDate(), value.getHours(), value.getMinutes())
}
