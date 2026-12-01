import {
  isValidUuid,
  mapSupabaseError,
  type ServiceResult,
} from '@/services/customerService';
import { supabase } from '@/services/supabaseClient';
import type {
  BillingSettings,
  PaymentMethod,
  PaymentPeriodType,
  PaymentRecord,
  PaymentStatus,
  RecordPaymentInput,
} from '@/types';
import { getTodayIsoDate, isValidIsoDate } from '@/utils/customerValidation';

interface MonthlyPaymentDbRow {
  id: string;
  customer_id: string;
  billing_year: number;
  billing_month: number;
  billing_key: string;
  period_type?: PaymentPeriodType | null;
  period_start_date?: string | null;
  period_end_date?: string | null;
  due_date?: string | null;
  amount: number | string;
  status: PaymentStatus;
  method: PaymentMethod | null;
  payment_date: string | null;
  created_at: string;
}

export interface PaymentModuleSnapshot {
  billingSettings: BillingSettings;
  paymentRecords: PaymentRecord[];
}

function parsePositiveAmount(raw: number | string | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : Number.NaN;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }
  return Number.NaN;
}

function mapPaymentRow(row: MonthlyPaymentDbRow): PaymentRecord {
  const parsedAmount = parsePositiveAmount(row.amount);
  return {
    id: row.id,
    customerId: row.customer_id,
    billingYear: row.billing_year,
    billingMonth: row.billing_month,
    billingKey:
      row.billing_key ??
      `${row.billing_year}-${String(row.billing_month).padStart(2, '0')}`,
    periodType:
      row.period_type === 'legacy_calendar' ? 'legacy_calendar' : 'rolling',
    periodStartDate: row.period_start_date ?? null,
    periodEndDate: row.period_end_date ?? null,
    dueDate: row.due_date ?? null,
    amount: Number.isFinite(parsedAmount) ? parsedAmount : 0,
    status: row.status === 'pending' ? 'pending' : 'paid',
    method: row.method ?? null,
    paymentDate: row.payment_date ?? null,
    recordedAt: row.created_at,
  };
}

export async function fetchPaymentModuleSnapshot(): Promise<
  ServiceResult<PaymentModuleSnapshot>
> {
  try {
    const [billingRes, paymentsRes] = await Promise.all([
      supabase
        .from('billing_settings')
        .select('monthly_subscription_amount')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('monthly_payments')
        .select(
          'id, customer_id, billing_year, billing_month, billing_key, period_type, period_start_date, period_end_date, due_date, amount, status, method, payment_date, created_at',
        )
        .order('due_date', { ascending: false, nullsFirst: false })
        .order('billing_year', { ascending: false })
        .order('billing_month', { ascending: false }),
    ]);

    if (billingRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          billingRes.error,
          'Unable to load global billing settings.',
        ),
      };
    }

    if (!billingRes.data) {
      return {
        ok: false,
        error:
          'Billing settings record not found. Run the rolling billing migration first.',
      };
    }

    const parsedRate = parsePositiveAmount(
      billingRes.data.monthly_subscription_amount,
    );
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      return {
        ok: false,
        error: 'Invalid monthly subscription amount configured in billing settings.',
      };
    }

    if (paymentsRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          paymentsRes.error,
          'Unable to load payment records.',
        ),
      };
    }

    const paymentRecords = (
      (paymentsRes.data ?? []) as MonthlyPaymentDbRow[]
    ).map(mapPaymentRow);

    return {
      ok: true,
      data: {
        billingSettings: {
          monthlySubscriptionAmount: parsedRate,
        },
        paymentRecords,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to load Payments data. Check your network and try again.',
    };
  }
}

export async function recordRollingPaymentInDb(
  input: RecordPaymentInput,
): Promise<ServiceResult<PaymentRecord>> {
  if (!isValidUuid(input.customerId)) {
    return { ok: false, error: 'Invalid customer identifier.' };
  }
  const trimmedPaymentDate = input.paymentDate.trim();
  const trimmedPeriodStart = input.periodStartDate.trim();
  const trimmedPeriodEnd = input.periodEndDate.trim();
  const trimmedDueDate = input.dueDate.trim();

  if (
    !isValidIsoDate(trimmedPeriodStart) ||
    !isValidIsoDate(trimmedPeriodEnd) ||
    !isValidIsoDate(trimmedDueDate)
  ) {
    return { ok: false, error: 'Invalid rolling billing period dates.' };
  }
  if (!isValidIsoDate(trimmedPaymentDate)) {
    return {
      ok: false,
      error: 'Enter a valid payment date in YYYY-MM-DD format.',
    };
  }
  if (trimmedPaymentDate > getTodayIsoDate()) {
    return {
      ok: false,
      error: `Payment date (${trimmedPaymentDate}) cannot be in the future.`,
    };
  }
  if (trimmedPaymentDate < trimmedPeriodEnd) {
    return {
      ok: false,
      error: `Payment date (${trimmedPaymentDate}) cannot be earlier than the completed period end date (${trimmedPeriodEnd}).`,
    };
  }
  if (input.method !== 'cash' && input.method !== 'upi') {
    return { ok: false, error: 'Payment method must be Cash or UPI.' };
  }

  try {
    const { data, error } = await supabase.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: input.customerId,
        p_period_start_date: trimmedPeriodStart,
        p_period_end_date: trimmedPeriodEnd,
        p_due_date: trimmedDueDate,
        p_method: input.method,
        p_payment_date: trimmedPaymentDate,
      },
    );

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to record payment.', {
          duplicateMessage:
            'Payment is already recorded for this billing period.',
          rpcMissingMessage:
            'Database migration required: install the rolling subscription billing migration before recording payments.',
        }),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as MonthlyPaymentDbRow | undefined)
      : (data as MonthlyPaymentDbRow | null);

    if (!row) {
      return {
        ok: false,
        error: 'Payment confirmation was not returned from the database.',
      };
    }

    return { ok: true, data: mapPaymentRow(row) };
  } catch {
    return {
      ok: false,
      error: 'Unable to record payment right now. Check your network and try again.',
    };
  }
}

export async function updateGlobalSubscriptionRateInDb(
  monthlySubscriptionAmount: number,
  adminProfileId?: string | null,
): Promise<ServiceResult<BillingSettings>> {
  if (!Number.isFinite(monthlySubscriptionAmount) || monthlySubscriptionAmount <= 0) {
    return {
      ok: false,
      error: 'Monthly subscription amount must be greater than 0.',
    };
  }

  try {
    const payload: {
      monthly_subscription_amount: number;
      updated_by_admin_id?: string;
    } = {
      monthly_subscription_amount: monthlySubscriptionAmount,
    };

    if (isValidUuid(adminProfileId)) {
      payload.updated_by_admin_id = adminProfileId;
    }

    const { data, error } = await supabase
      .from('billing_settings')
      .update(payload)
      .eq('singleton_key', true)
      .select('monthly_subscription_amount')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(
          error,
          'Unable to update global billing settings.',
        ),
      };
    }

    if (!data) {
      return {
        ok: false,
        error:
          'Billing settings singleton row not found. Run the rolling billing migration first.',
      };
    }

    const parsed = parsePositiveAmount(data.monthly_subscription_amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return {
        ok: false,
        error: 'Invalid monthly subscription amount returned from server.',
      };
    }

    return {
      ok: true,
      data: { monthlySubscriptionAmount: parsed },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to save billing settings right now. Check your network and try again.',
    };
  }
}
