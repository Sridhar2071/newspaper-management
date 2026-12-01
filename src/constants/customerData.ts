export const SUBSCRIPTION_POLICY = {
  newspapersPerCustomer: 1 as const,
  fixedMonthlyBill: 220,
  currencySymbol: '₹',
  billingCycleNote:
    'Rolling monthly billing: ₹220 becomes due after each completed full subscription month.',
  approvalNote: 'New customer registrations require admin approval before activation.',
} as const;
