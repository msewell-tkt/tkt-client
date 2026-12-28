/** What a user may do in a tenant. The values are the texts the API sends and takes. Keep in sync with tkt-core. */
export enum RoleEnum {
  ADMIN = 'Admin',
  SUPER_ADMIN = 'Super Admin',
  QA = 'QA',
  DISPATCHER = 'Dispatcher',
  PROPERTY_MANAGER = 'Property Manager',
  TECHNICIAN = 'Technician',
}

/** All roles, in display order (for selects). */
export const ROLES: RoleEnum[] = Object.values(RoleEnum)

/** Roles an invitation can carry (the server refuses Super Admin). */
export const INVITE_ROLES: RoleEnum[] = ROLES.filter((role) => role !== RoleEnum.SUPER_ADMIN)

/** Roles worked in the mobile app: the server emails their invitation with the mobile registration template. */
export const MOBILE_ROLES: readonly RoleEnum[] = [RoleEnum.PROPERTY_MANAGER, RoleEnum.QA, RoleEnum.TECHNICIAN]

/** True when the roles include Admin or Super Admin. */
export const hasAdminRole = (roles: readonly string[] | null | undefined) =>
  (roles ?? []).some((role) => role === RoleEnum.ADMIN || role === RoleEnum.SUPER_ADMIN)

/** True when the roles include Dispatcher, or Admin or Super Admin, who can do what a Dispatcher does. */
export const hasDispatcherRole = (roles: readonly string[] | null | undefined) =>
  hasAdminRole(roles) || (roles ?? []).includes(RoleEnum.DISPATCHER)

/** True for office and field staff. A Property Manager is not shown what the work costs (the API sends them none). */
export const seesCosts = (roles: readonly string[] | null | undefined) =>
  hasDispatcherRole(roles) || (roles ?? []).some((role) => role === RoleEnum.QA || role === RoleEnum.TECHNICIAN)
