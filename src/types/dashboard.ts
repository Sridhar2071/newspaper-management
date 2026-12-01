export type DashboardTabKey =
  | 'dashboard'
  | 'customers'
  | 'delivery'
  | 'payments'
  | 'settings';

export type IconName =
  | 'users'
  | 'wallet'
  | 'clock'
  | 'truck'
  | 'userCheck'
  | 'userPlus'
  | 'route'
  | 'fileText'
  | 'creditCard'
  | 'barChart'
  | 'dashboard'
  | 'settings'
  | 'user'
  | 'chevronRight'
  | 'search'
  | 'arrowLeft'
  | 'plus'
  | 'edit'
  | 'phone'
  | 'mapPin'
  | 'calendar'
  | 'check'
  | 'x';

export type StatTone = 'primary' | 'success' | 'warning' | 'info';

export interface StatCardItem {
  id: string;
  label: string;
  value: string;
  subtitle: string;
  trend: string;
  icon: IconName;
  tone: StatTone;
}

export type ActivityCategory = 'registration' | 'payment' | 'delivery';

export interface ActivityItem {
  id: string;
  category: ActivityCategory;
  title: string;
  description: string;
  timestamp: string;
  badgeText: string;
}

export interface QuickActionItem {
  id: string;
  title: string;
  subtitle: string;
  icon: IconName;
  badgeCount?: number;
}

export interface BottomNavItem {
  key: DashboardTabKey;
  label: string;
  icon: IconName;
}
