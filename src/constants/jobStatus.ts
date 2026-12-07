/** Work order job statuses. A new job starts as {@link StatusEnum.NEW}. Keep in sync with tkt-core. */
export enum StatusEnum {
  NEW = 'New',
  ASSIGNED = 'Assigned',
  CONFIRMED = 'Confirmed',
  HOLD = 'Hold',
  DECLINED = 'Declined',
  GO_BACK = 'Go Back',
  SERVICED = 'Serviced',
  REVIEWED = 'Reviewed',
  READY_TO_BILL = 'Ready to Bill',
  INVOICED = 'Invoiced',
  COMPLETE = 'Complete',
  CANCELED = 'Canceled',
  /** Set by the nightly job on jobs untouched for 90 days, except work not yet invoiced. */
  ARCHIVED = 'Archived',
}

/** Status given to newly created jobs. */
export const INITIAL_STATUS = StatusEnum.NEW

/**
 * Statuses where the job is no longer waiting on scheduling or its technician; such jobs don't count as open.
 * Declined is not closed: the dispatcher reassigns a declined job. Keep in sync with tkt-core.
 */
export const CLOSED_STATUSES: string[] = [StatusEnum.SERVICED,StatusEnum.REVIEWED, StatusEnum.READY_TO_BILL, StatusEnum.INVOICED, StatusEnum.COMPLETE, StatusEnum.CANCELED, StatusEnum.ARCHIVED]

/** True for a closed status; a missing or unknown status counts as open. */
export const isClosedStatus = (status: string | null | undefined) => CLOSED_STATUSES.includes(status ?? '')

/** All statuses, in workflow order (for selects). */
export const JOB_STATUSES: StatusEnum[] = Object.values(StatusEnum)

/** Background colour of a job in each status. */
const STATUS_BACKGROUNDS: Partial<Record<string, string>> = {
  [StatusEnum.NEW]: '#fbc5b1',
  [StatusEnum.ASSIGNED]: '#e6e25b',
  [StatusEnum.CONFIRMED]: '#4dd091',
  [StatusEnum.HOLD]: '#f7022b',
  [StatusEnum.DECLINED]: '#f1e904',
  [StatusEnum.GO_BACK]: '#f56d47',
  [StatusEnum.SERVICED]: '#9be9f3',
  [StatusEnum.REVIEWED]: '#0080ba',
  [StatusEnum.READY_TO_BILL]: '#fbc1d5',
  [StatusEnum.INVOICED]: '#d0d2d2',
  [StatusEnum.CANCELED]: '#2f1414',
  [StatusEnum.COMPLETE]: '#c9b6f2',
  [StatusEnum.ARCHIVED]: '#5f6673',
}

/** Backgrounds dark enough to need white text. */
const DARK_STATUSES: string[] = [StatusEnum.HOLD, StatusEnum.REVIEWED, StatusEnum.CANCELED, StatusEnum.ARCHIVED]

/**
 * Darker shades of the background colours too light to read as text on white, each at least 4.5:1 contrast. They keep
 * their hue, except where two statuses would come out alike (Assigned and Declined, New and Go Back).
 */
const STATUS_TEXT_COLORS: Partial<Record<string, string>> = {
  [StatusEnum.NEW]: '#b85a36',
  [StatusEnum.ASSIGNED]: '#76730f',
  [StatusEnum.CONFIRMED]: '#238556',
  [StatusEnum.DECLINED]: '#8f6a00',
  [StatusEnum.GO_BACK]: '#d8380b',
  [StatusEnum.SERVICED]: '#118190',
  [StatusEnum.READY_TO_BILL]: '#c23d6c',
  [StatusEnum.INVOICED]: '#717676',
  [StatusEnum.COMPLETE]: '#7f56d6',
}

/** Text colour of a status, or a muted grey for a missing or unknown one (and for filter options like "All statuses"). */
export const jobStatusColor = (status: string | null | undefined) =>
  STATUS_TEXT_COLORS[status ?? ''] ?? STATUS_BACKGROUNDS[status ?? ''] ?? '#727b8d'

/** Inline style of a status written in its colour: how a status is shown everywhere outside the scheduler's job cards. */
export const jobStatusTextStyle = (status: string | null | undefined) => ({ color: jobStatusColor(status) })

/** Inline style of a job shown in its status colour. A missing or unknown status gets a plain grey. */
export const jobStatusStyle = (status: string | null | undefined) => ({
  backgroundColor: STATUS_BACKGROUNDS[status ?? ''] ?? '#f1f2f5',
  color: DARK_STATUSES.includes(status ?? '') ? '#ffffff' : '#1e293b',
})
