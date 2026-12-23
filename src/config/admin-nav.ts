import type { Area } from '@/lib/admin-roles';

export type AdminIcon =
  | 'dashboard'
  | 'orders'
  | 'payments'
  | 'bookings'
  | 'products'
  | 'import'
  | 'categories'
  | 'brands'
  | 'vehicles'
  | 'inventory'
  | 'reviews'
  | 'activity'
  | 'security'
  | 'demo';

/** Remembers whether the sidebar is folded to icons. */
export const NAV_COOKIE = 'sa-admin-nav';

export type AdminLink = { href: string; label: string; icon: AdminIcon; area: Area };

/** The admin sidebar. Each link shows only to roles that may use its area. */
export const ADMIN_NAV: { title: string; links: AdminLink[] }[] = [
  {
    title: 'Daily work',
    links: [
      { href: '/admin', label: 'Dashboard', icon: 'dashboard', area: 'dashboard' },
      { href: '/admin/orders', label: 'Orders', icon: 'orders', area: 'orders' },
      { href: '/admin/payments', label: 'Payment checks', icon: 'payments', area: 'orders' },
      { href: '/admin/bookings', label: 'Bookings', icon: 'bookings', area: 'bookings' },
    ],
  },
  {
    title: 'Catalogue',
    links: [
      { href: '/admin/products', label: 'Products', icon: 'products', area: 'catalogue' },
      { href: '/admin/products/import', label: 'Import and export', icon: 'import', area: 'catalogue' },
      { href: '/admin/categories', label: 'Categories', icon: 'categories', area: 'catalogue' },
      { href: '/admin/brands', label: 'Brands', icon: 'brands', area: 'catalogue' },
      { href: '/admin/vehicles', label: 'Vehicles', icon: 'vehicles', area: 'catalogue' },
      { href: '/admin/inventory', label: 'Inventory', icon: 'inventory', area: 'catalogue' },
      { href: '/admin/reviews', label: 'Reviews', icon: 'reviews', area: 'catalogue' },
    ],
  },
  {
    title: 'Owner',
    links: [
      { href: '/admin/activity', label: 'Activity log', icon: 'activity', area: 'activity' },
      { href: '/admin/security', label: 'Sign-in security', icon: 'security', area: 'settings' },
      { href: '/admin/demo-data', label: 'Demo data', icon: 'demo', area: 'demo' },
    ],
  },
];
