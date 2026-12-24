// What changed between two versions of a record, for the activity log. Pure, so it is tested without a database.

type Plain = Record<string, unknown>;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Only the fields that differ, as { before, after }. Null when nothing changed. */
export function changedFields(before: Plain, after: Plain): { before: Plain; after: Plain } | null {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => !same(before[key], after[key]),
  );
  if (!keys.length) return null;
  return {
    before: Object.fromEntries(keys.map((key) => [key, before[key] ?? null])),
    after: Object.fromEntries(keys.map((key) => [key, after[key] ?? null])),
  };
}

/** Words for the log, for example "Updated product". */
export const ACTION_LABEL: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  restore: 'Restored',
  duplicate: 'Duplicated',
  import: 'Imported',
  export: 'Exported',
  publish: 'Published',
  unpublish: 'Unpublished',
  stock: 'Changed stock of',
  approve: 'Approved',
  reject: 'Rejected',
  hide: 'Hid',
  reply: 'Replied to',
  'sign-in': 'Signed in to',
  'remove-demo': 'Removed',
  'enable-2fa': 'Turned on two-step sign-in for',
  'disable-2fa': 'Turned off two-step sign-in for',
};

export const ENTITY_LABEL: Record<string, string> = {
  product: 'product',
  products: 'products',
  category: 'category',
  brand: 'brand',
  vehicle: 'vehicle',
  review: 'review',
  payment: 'payment for',
  stock: 'stock',
  admin: 'admin',
  demo: 'demo data',
  account: 'account',
  'blog-post': 'blog post',
  booking: 'booking',
  'closed-day': 'closed day',
  content: 'page',
  coupon: 'coupon',
  customer: 'customer',
  faq: 'question',
  lookbook: 'lookbook item',
  'opening-hours': 'opening hours',
  order: 'order',
  'payment-account': 'payment account',
  promo: 'promo banner',
  quote: 'quote request',
  service: 'service',
  'service-job': 'job type',
  'service-package': 'service package',
  settings: 'settings',
  'shipping-rate': 'delivery rate',
  'shipping-zone': 'delivery zone',
  staff: 'staff member',
  testimonial: 'testimonial',
};
