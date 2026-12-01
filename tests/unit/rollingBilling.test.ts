/// <reference types="jest" />

import type { Customer, PaymentRecord } from '@/types';
import {
  addMonthsPreservingAnchor,
  buildRollingPaymentItems,
  computeMonthlyPaymentSummary,
  getNextDueDate,
} from '@/utils/paymentUtils';
import { buildMonthlyCollectionReport } from '@/utils/reportUtils';

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Rohan Sharma',
    mobileNumber: '9876543210',
    houseNumber: 'A-101',
    streetName: 'MG Road',
    area: 'Green Park',
    joiningDate: '2026-12-15',
    subscriptionStartDate: '2026-12-15',
    deliveryBoyId: '22222222-2222-4222-8222-222222222222',
    status: 'active',
    newspapersCount: 1,
    monthlyBillAmount: 220,
    ...overrides,
  };
}

function makePaidRecord(
  overrides: Partial<PaymentRecord> = {},
): PaymentRecord {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    customerId: '11111111-1111-4111-8111-111111111111',
    billingYear: 2027,
    billingMonth: 1,
    billingKey: '2027-01',
    periodType: 'rolling',
    periodStartDate: '2026-12-15',
    periodEndDate: '2027-01-15',
    dueDate: '2027-01-15',
    amount: 220,
    status: 'paid',
    method: 'cash',
    paymentDate: '2027-01-16',
    recordedAt: '2027-01-16T09:00:00.000Z',
    ...overrides,
  };
}

describe('Rolling monthly subscription billing calculations', () => {
  test('December 1 -> January 1 rolling anniversary', () => {
    expect(addMonthsPreservingAnchor('2026-12-01', 1)).toBe('2027-01-01');
    expect(getNextDueDate('2026-12-01', '2026-12-20')).toBe('2027-01-01');
  });

  test('December 15 -> January 15 -> February 15 rolling cycle', () => {
    expect(addMonthsPreservingAnchor('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonthsPreservingAnchor('2026-12-15', 2)).toBe('2027-02-15');
    expect(getNextDueDate('2026-12-15', '2027-01-15')).toBe('2027-02-15');
  });

  test('January 31 clamps to February 28 and returns to March 31 in non-leap year', () => {
    expect(addMonthsPreservingAnchor('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsPreservingAnchor('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonthsPreservingAnchor('2026-01-31', 3)).toBe('2026-04-30');
  });

  test('Leap year: January 31 clamps to February 29 and returns to March 31', () => {
    expect(addMonthsPreservingAnchor('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsPreservingAnchor('2024-01-31', 2)).toBe('2024-03-31');
  });

  test('Incomplete billing period produces no pending payment', () => {
    const customer = makeCustomer({ subscriptionStartDate: '2026-12-15' });
    const items = buildRollingPaymentItems([customer], [], 220, '2027-01-14');
    const summary = computeMonthlyPaymentSummary(items, [], 1, 2027, 1);

    expect(items).toHaveLength(0);
    expect(summary.pendingCount).toBe(0);
    expect(summary.totalPendingAmount).toBe(0);
  });

  test('One completed period produces ₹220 pending', () => {
    const customer = makeCustomer({ subscriptionStartDate: '2026-12-15' });
    const items = buildRollingPaymentItems([customer], [], 220, '2027-01-15');
    const summary = computeMonthlyPaymentSummary(items, [], 1, 2027, 1);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      periodStartDate: '2026-12-15',
      periodEndDate: '2027-01-15',
      dueDate: '2027-01-15',
      status: 'pending',
      amount: 220,
    });
    expect(summary.pendingCount).toBe(1);
    expect(summary.totalPendingAmount).toBe(220);
  });

  test('Two completed unpaid periods produce ₹440 pending separately', () => {
    const customer = makeCustomer({ subscriptionStartDate: '2026-12-15' });
    const items = buildRollingPaymentItems([customer], [], 220, '2027-03-01');
    const summary = computeMonthlyPaymentSummary(items, [], 1, 2027, 3);

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      periodStartDate: '2026-12-15',
      periodEndDate: '2027-01-15',
      dueDate: '2027-01-15',
      status: 'pending',
      amount: 220,
    });
    expect(items[1]).toMatchObject({
      periodStartDate: '2027-01-15',
      periodEndDate: '2027-02-15',
      dueDate: '2027-02-15',
      status: 'pending',
      amount: 220,
    });
    expect(summary.pendingCount).toBe(2);
    expect(summary.totalPendingAmount).toBe(440);
  });

  test('Changing global rate does not alter existing payment amount snapshots', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-02-15T10:00:00.000Z'));
    try {
      const customer = makeCustomer({
        subscriptionStartDate: '2026-12-15',
        monthlyBillAmount: 250,
      });
      const paidFirstPeriod = makePaidRecord({ amount: 220 });

      const items = buildRollingPaymentItems(
        [customer],
        [paidFirstPeriod],
        250,
        '2027-02-15',
      );
      const report = buildMonthlyCollectionReport(
        [customer],
        [paidFirstPeriod],
        { monthlySubscriptionAmount: 250 },
        2027,
        1,
      );

      const paidItem = items.find((i) => i.periodEndDate === '2027-01-15');
      const pendingItem = items.find((i) => i.periodEndDate === '2027-02-15');

      expect(paidItem?.status).toBe('paid');
      expect(paidItem?.amount).toBe(220);
      expect(pendingItem?.status).toBe('pending');
      expect(pendingItem?.amount).toBe(250);
      expect(report.totalCollected).toBe(220);
      expect(report.pendingCustomersCount).toBe(1);
      expect(report.totalPendingAmount).toBe(250);
    } finally {
      jest.useRealTimers();
    }
  });

  test('Generator does not duplicate persisted rolling periods', () => {
    const customer = makeCustomer({ subscriptionStartDate: '2026-12-15' });
    const materializedPending = makePaidRecord({
      id: '44444444-4444-4444-8444-444444444444',
      status: 'pending',
      method: null,
      paymentDate: null,
      amount: 220,
    });

    const items = buildRollingPaymentItems(
      [customer],
      [materializedPending],
      220,
      '2027-01-15',
    );

    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('44444444-4444-4444-8444-444444444444');
    expect(items[0].status).toBe('pending');
  });
});
