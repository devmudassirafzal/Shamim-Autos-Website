import type { OrderStatus } from './order-status';

// The nine order statuses folded into five stages, for the dashboard donut and the order filters.
// Colours were checked for colour-blind separation and contrast on the admin's dark surface.

export const STAGES = [
  { key: 'waiting', label: 'Waiting', statuses: ['PENDING', 'PAYMENT_VERIFIED'], colour: '#338ced' },
  { key: 'preparing', label: 'Preparing', statuses: ['CONFIRMED', 'PACKED'], colour: '#e76624' },
  { key: 'on-the-way', label: 'On the way', statuses: ['SHIPPED', 'READY_FOR_PICKUP'], colour: '#00a888' },
  { key: 'delivered', label: 'Delivered', statuses: ['DELIVERED'], colour: '#d28e05' },
  { key: 'closed', label: 'Cancelled or returned', statuses: ['CANCELLED', 'RETURNED'], colour: '#e24d8b' },
] as const satisfies readonly {
  key: string;
  label: string;
  statuses: readonly OrderStatus[];
  colour: string;
}[];

export type StageKey = (typeof STAGES)[number]['key'];

export const stageOf = (status: OrderStatus) =>
  STAGES.find((stage) => (stage.statuses as readonly string[]).includes(status))!;
