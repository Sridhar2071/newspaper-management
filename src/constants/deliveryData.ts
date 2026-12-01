import type { DeliveryRecord } from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';
import { shiftIsoDate } from '@/utils/deliveryUtils';

export function buildInitialDeliveryRecords(): DeliveryRecord[] {
  const today = getTodayIsoDate();
  const yesterday = shiftIsoDate(today, -1);
  const twoDaysAgo = shiftIsoDate(today, -2);

  return [
    {
      id: `del-${yesterday}-cust-1`,
      customerId: 'cust-1',
      deliveryBoyId: 'db-1',
      date: yesterday,
      status: 'delivered',
      updatedAt: `${yesterday}T07:15:00.000Z`,
    },
    {
      id: `del-${yesterday}-cust-2`,
      customerId: 'cust-2',
      deliveryBoyId: 'db-2',
      date: yesterday,
      status: 'delivered',
      updatedAt: `${yesterday}T07:20:00.000Z`,
    },
    {
      id: `del-${yesterday}-cust-3`,
      customerId: 'cust-3',
      deliveryBoyId: 'db-2',
      date: yesterday,
      status: 'missed',
      note: 'Gate locked during morning round',
      updatedAt: `${yesterday}T07:35:00.000Z`,
    },
    {
      id: `del-${yesterday}-cust-4`,
      customerId: 'cust-4',
      deliveryBoyId: 'db-1',
      date: yesterday,
      status: 'delivered',
      updatedAt: `${yesterday}T07:40:00.000Z`,
    },
    {
      id: `del-${twoDaysAgo}-cust-1`,
      customerId: 'cust-1',
      deliveryBoyId: 'db-1',
      date: twoDaysAgo,
      status: 'delivered',
      updatedAt: `${twoDaysAgo}T07:10:00.000Z`,
    },
    {
      id: `del-${twoDaysAgo}-cust-2`,
      customerId: 'cust-2',
      deliveryBoyId: 'db-2',
      date: twoDaysAgo,
      status: 'missed',
      note: 'Customer requested skip for outstation day',
      updatedAt: `${twoDaysAgo}T07:22:00.000Z`,
    },
    {
      id: `del-${twoDaysAgo}-cust-3`,
      customerId: 'cust-3',
      deliveryBoyId: 'db-2',
      date: twoDaysAgo,
      status: 'delivered',
      updatedAt: `${twoDaysAgo}T07:30:00.000Z`,
    },
    {
      id: `del-${twoDaysAgo}-cust-4`,
      customerId: 'cust-4',
      deliveryBoyId: 'db-1',
      date: twoDaysAgo,
      status: 'delivered',
      updatedAt: `${twoDaysAgo}T07:38:00.000Z`,
    },
  ];
}
