import type { BottomNavItem, QuickActionItem } from '@/types';

export const ADMIN_PROFILE = {
  name: 'Admin',
  role: 'Agency Admin',
  initials: 'AD',
  greeting: 'Good Afternoon, Admin',
} as const;

export const QUICK_ACTIONS: readonly QuickActionItem[] = [
  {
    id: 'approve-requests',
    title: 'Approve Customer Requests',
    subtitle: 'Review pending requests',
    icon: 'userCheck',
  },
  {
    id: 'add-customer',
    title: 'Add Customer',
    subtitle: 'New subscriber entry',
    icon: 'userPlus',
  },
  {
    id: 'assign-delivery-boy',
    title: 'Assign Delivery Boy',
    subtitle: 'Update area routes',
    icon: 'route',
  },
  {
    id: 'generate-monthly-bill',
    title: 'Generate Monthly Bill',
    subtitle: 'Review rolling dues & rate',
    icon: 'fileText',
  },
  {
    id: 'record-payment',
    title: 'Record Payment',
    subtitle: 'Cash or UPI entry',
    icon: 'creditCard',
  },
  {
    id: 'view-reports',
    title: 'View Reports',
    subtitle: 'Sales & route summary',
    icon: 'barChart',
  },
];

export const BOTTOM_NAV_ITEMS: readonly BottomNavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { key: 'customers', label: 'Customers', icon: 'users' },
  { key: 'delivery', label: 'Delivery', icon: 'truck' },
  { key: 'payments', label: 'Payments', icon: 'creditCard' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];
