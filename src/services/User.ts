import type { RoleEnum } from '../constants/roles'

/** A user as the API returns it (`User` in tkt-core). */
export interface User {
  id: string
  firstName: string | null
  lastName: string | null
  /** The fields below come with `GET /api/users`; other endpoints send users with just a name or id. */
  email?: string | null
  phone?: string | null
  mobile?: string | null
  image?: string | null
  /** Background color of the user's row on the scheduler, as `#rrggbb`; null for none. */
  color?: string | null
  address?: string | null
  address2?: string | null
  city?: string | null
  state?: string | null
  postal?: string | null
  /** When the user accepted the Terms of Service and Privacy Policy; null for users who haven't been asked yet. */
  termsAcceptedAt?: string | null
  /** Whether the user agreed to transactional text messages (job and schedule alerts). */
  smsTransactional?: boolean
  /** When the text message choice was last made, by the user or by an admin opting them out. */
  smsConsentAt?: string | null
  /** False until the user has signed in with their PIN (an invited user). */
  valid?: boolean
  archived?: boolean
  /** ISO instants. */
  lastLogin?: string | null
  /** The mobile app the user last synced with; null until a phone has synced. */
  mobilePlatform?: 'ios' | 'android' | null
  created?: string | null
  /** The user's roles in the tenant. */
  roles?: RoleEnum[] | null
}

export type UserStatus = 'Active' | 'Invited' | 'Inactive' | 'Archived'

/** Archived when archived; otherwise Active when `valid`, else Invited until the user has first signed in, or Inactive after. */
export const userStatus = (user: User): UserStatus => (user.archived ? 'Archived' : user.valid ? 'Active' : user.lastLogin ? 'Inactive' : 'Invited')

export const userInitials = (user: User) => [user.firstName, user.lastName].map((part) => part?.[0] ?? '').join('').toUpperCase() || '?'

const AVATAR_COLORS = ['#5962d8', '#0f9279', '#b87417', '#a04f80', '#34789b', '#7656a8', '#687386']

/** A steady avatar color for the user, picked from their id. */
export const userColor = (user: User) => AVATAR_COLORS[[...user.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_COLORS.length]

export const userRoleNames = (user: User): string[] => user.roles ?? []

/** Whether the user can be a tenant's primary user: an active Admin of it (the API enforces this). */
export const canBePrimaryUser = (user: User) => !user.archived && (user.roles ?? []).includes('Admin' as RoleEnum)

/** The user's full name, or an empty string when there is no user or no name. */
export function userName(user: User | null | undefined) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ')
}

/** Light row colors for the scheduler, offered as a new user's starting color. */
export const ROW_COLORS = ['#dbe4ff', '#d3f9d8', '#fff3bf', '#ffe3e3', '#e5dbff', '#c5f6fa', '#ffe8cc', '#fcc2d7', '#d8f5a2', '#e9ecef']

/** The first row color no user has yet, or the least used one when all are taken. */
export function suggestRowColor(users: readonly User[]): string {
  const counts = new Map(ROW_COLORS.map((color) => [color, 0]))
  for (const user of users) {
    const color = user.color?.toLowerCase()
    if (color && counts.has(color)) counts.set(color, counts.get(color)! + 1)
  }
  return ROW_COLORS.reduce((best, color) => (counts.get(color)! < counts.get(best)! ? color : best), ROW_COLORS[0])
}
