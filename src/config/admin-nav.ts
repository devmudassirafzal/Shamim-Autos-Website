import type { Area } from '@/lib/admin-roles';

export type AdminIcon =
  | 'dashboard'
  | 'orders'
  | 'payments'
  | 'bookings'
  | 'quotes'
  | 'customers'
  | 'coupons'
  | 'shipping'
  | 'payment-settings'
  | 'content'
  | 'reports'
  | 'staff'
  | 'settings'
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
      { href: '/admin/quotes', label: 'Quote requests', icon: 'quotes', area: 'bookings' },
      { href: '/admin/customers', label: 'Customers', icon: 'customers', area: 'customers' },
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
    title: 'Selling',
    links: [
      { href: '/admin/coupons', label: 'Coupons', icon: 'coupons', area: 'money' },
      { href: '/admin/shipping', label: 'Shipping', icon: 'shipping', area: 'money' },
      { href: '/admin/payment-settings', label: 'Payment settings', icon: 'payment-settings', area: 'money' },
      { href: '/admin/reports', label: 'Reports', icon: 'reports', area: 'money' },
    ],
  },
  {
    title: 'Website',
    links: [{ href: '/admin/content', label: 'Content', icon: 'content', area: 'content' }],
  },
  {
    title: 'Owner',
    links: [
      { href: '/admin/staff', label: 'Staff', icon: 'staff', area: 'settings' },
      { href: '/admin/settings', label: 'Settings', icon: 'settings', area: 'settings' },
      { href: '/admin/activity', label: 'Activity log', icon: 'activity', area: 'activity' },
      { href: '/admin/security', label: 'Sign-in security', icon: 'security', area: 'settings' },
      { href: '/admin/demo-data', label: 'Demo data', icon: 'demo', area: 'demo' },
    ],
  },
];
