// Who may do what in the admin. Pure, so the sidebar, the pages and the server actions share one table.

export type StaffRole = 'STAFF' | 'MANAGER' | 'OWNER';

const ALL: readonly StaffRole[] = ['OWNER', 'MANAGER', 'STAFF'];
const MANAGERS: readonly StaffRole[] = ['OWNER', 'MANAGER'];
const OWNER: readonly StaffRole[] = ['OWNER'];

/** Owner: everything. Manager: catalogue, orders, bookings, customers, content. Staff: orders and bookings. */
export const AREAS = {
  dashboard: ALL,
  orders: ALL,
  bookings: ALL,
  catalogue: MANAGERS,
  customers: MANAGERS,
  content: MANAGERS,
  /** Revenue figures and cost prices. */
  money: MANAGERS,
  activity: OWNER,
  settings: OWNER,
  demo: OWNER,
} as const satisfies Record<string, readonly StaffRole[]>;

export type Area = keyof typeof AREAS;

export const isStaffRole = (role: string | null | undefined): role is StaffRole =>
  role === 'STAFF' || role === 'MANAGER' || role === 'OWNER';

export const can = (role: string | null | undefined, area: Area) =>
  isStaffRole(role) && (AREAS[area] as readonly string[]).includes(role);

export const ROLE_LABEL: Record<StaffRole, string> = { OWNER: 'Owner', MANAGER: 'Manager', STAFF: 'Staff' };
