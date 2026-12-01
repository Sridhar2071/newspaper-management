import { supabase } from '@/services/supabaseClient';
import type {
  Customer,
  CustomerFormValues,
  CustomerRegistrationRequest,
  CustomerStatus,
  DeliveryBoy,
  DeliveryBoyFormValues,
} from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DeliveryBoyDbRow {
  id: string;
  name: string;
  phone: string;
  is_active: boolean;
}

interface DeliveryRouteDbRow {
  id: string;
  route_name: string;
  delivery_boy_id: string | null;
}

interface CustomerAssignmentDbRow {
  delivery_boy_id: string;
  delivery_route_id: string | null;
}

interface CustomerDbRow {
  id: string;
  full_name: string;
  mobile_number: string;
  house_number: string;
  street_name: string;
  area: string;
  joining_date: string;
  subscription_start_date?: string | null;
  status: CustomerStatus;
  newspapers_count: number;
  customer_route_assignments?:
    | CustomerAssignmentDbRow
    | CustomerAssignmentDbRow[]
    | null;
}

interface CustomerRpcRow {
  id: string;
  full_name: string;
  mobile_number: string;
  house_number: string;
  street_name: string;
  area: string;
  joining_date: string;
  subscription_start_date?: string | null;
  status: CustomerStatus;
  newspapers_count: number;
  delivery_boy_id: string;
}

interface RegistrationRequestDbRow {
  id: string;
  full_name: string;
  mobile_number: string;
  house_number: string;
  street_name: string;
  area: string;
  requested_date: string;
  preferred_delivery_boy_id: string | null;
  notes: string | null;
}

export interface CustomerModuleSnapshot {
  customers: Customer[];
  requests: CustomerRegistrationRequest[];
  deliveryBoys: DeliveryBoy[];
  allDeliveryBoys: DeliveryBoy[];
  primaryRouteIdByBoyId: Record<string, string | null>;
  monthlySubscriptionAmount: number;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

interface MapSupabaseErrorOptions {
  duplicateMessage?: string;
  checkMessage?: string;
  rpcMissingMessage?: string;
}

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

export function mapSupabaseError(
  error: { code?: string; message?: string } | null | undefined,
  fallbackMessage: string,
  options: MapSupabaseErrorOptions = {},
): string {
  const code = (error?.code ?? '').toUpperCase();
  const rawMessage = (error?.message ?? '').trim();
  const msg = rawMessage.toLowerCase();

  if (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function')
  ) {
    return (
      options.rpcMissingMessage ??
      'Database migration required: install the rolling subscription billing migration before saving.'
    );
  }

  if (
    code === 'P0001' &&
    (msg.includes('active customer') ||
      msg.includes('delivery boy') ||
      msg.includes('reactivating') ||
      msg.includes('subscription') ||
      msg.includes('billing') ||
      msg.includes('period') ||
      msg.includes('payment date') ||
      msg.includes('due date'))
  ) {
    return rawMessage || fallbackMessage;
  }

  if (code === '23505' || msg.includes('duplicate key')) {
    return (
      options.duplicateMessage ??
      'A customer with this mobile number already exists.'
    );
  }

  if (code === '23503' || msg.includes('foreign key')) {
    return 'The selected delivery boy record was not found or cannot be assigned.';
  }

  if (code === '23514' || msg.includes('check constraint')) {
    return (
      options.checkMessage ??
      'Submitted customer fields violate database validation rules.'
    );
  }

  if (code === 'P0002' || msg.includes('not found')) {
    return 'The target record was not found or was already processed.';
  }

  if (code === '42501' || msg.includes('permission denied')) {
    return 'Access denied. Verified Admin permissions are required.';
  }

  if (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout')
  ) {
    return 'Unable to connect to the server. Check your network and try again.';
  }

  return fallbackMessage;
}

function extractAssignedDeliveryBoyId(
  assignments: CustomerDbRow['customer_route_assignments'],
): string {
  if (!assignments) {
    return '';
  }
  if (Array.isArray(assignments)) {
    return assignments[0]?.delivery_boy_id ?? '';
  }
  return assignments.delivery_boy_id ?? '';
}

function mapCustomerRow(
  row: CustomerDbRow,
  monthlyBillAmount: number,
): Customer {
  return {
    id: row.id,
    fullName: row.full_name,
    mobileNumber: row.mobile_number,
    houseNumber: row.house_number,
    streetName: row.street_name,
    area: row.area,
    joiningDate: row.joining_date,
    subscriptionStartDate: row.subscription_start_date ?? row.joining_date,
    deliveryBoyId: extractAssignedDeliveryBoyId(row.customer_route_assignments),
    status: row.status === 'inactive' ? 'inactive' : 'active',
    newspapersCount: 1,
    monthlyBillAmount,
  };
}

function mapRpcCustomerRow(
  row: CustomerRpcRow,
  monthlyBillAmount: number,
): Customer {
  return {
    id: row.id,
    fullName: row.full_name,
    mobileNumber: row.mobile_number,
    houseNumber: row.house_number,
    streetName: row.street_name,
    area: row.area,
    joiningDate: row.joining_date,
    subscriptionStartDate: row.subscription_start_date ?? row.joining_date,
    deliveryBoyId: row.delivery_boy_id ?? '',
    status: row.status === 'inactive' ? 'inactive' : 'active',
    newspapersCount: 1,
    monthlyBillAmount,
  };
}

function mapRegistrationRequestRow(
  row: RegistrationRequestDbRow,
): CustomerRegistrationRequest {
  return {
    id: row.id,
    fullName: row.full_name,
    mobileNumber: row.mobile_number,
    houseNumber: row.house_number,
    streetName: row.street_name,
    area: row.area,
    requestedDate: row.requested_date,
    preferredDeliveryBoyId: row.preferred_delivery_boy_id ?? '',
    notes: row.notes ?? undefined,
  };
}

export async function fetchCustomerModuleSnapshot(): Promise<
  ServiceResult<CustomerModuleSnapshot>
> {
  try {
    const [
      boysRes,
      routesRes,
      customersRes,
      requestsRes,
      billingRes,
    ] = await Promise.all([
      supabase
        .from('delivery_boys')
        .select('id, name, phone, is_active')
        .order('name', { ascending: true }),
      supabase
        .from('delivery_routes')
        .select('id, route_name, delivery_boy_id')
        .eq('is_active', true)
        .order('route_name', { ascending: true }),
      supabase
        .from('customers')
        .select(
          'id, full_name, mobile_number, house_number, street_name, area, joining_date, subscription_start_date, status, newspapers_count, customer_route_assignments ( delivery_boy_id, delivery_route_id )',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('customer_registration_requests')
        .select(
          'id, full_name, mobile_number, house_number, street_name, area, requested_date, preferred_delivery_boy_id, notes',
        )
        .eq('request_status', 'pending')
        .order('requested_date', { ascending: false }),
      supabase
        .from('billing_settings')
        .select('monthly_subscription_amount')
        .limit(1)
        .maybeSingle(),
    ]);

    if (boysRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(boysRes.error, 'Unable to load delivery boys.'),
      };
    }

    if (routesRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          routesRes.error,
          'Unable to load delivery routes.',
        ),
      };
    }

    if (customersRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          customersRes.error,
          'Unable to load customer records.',
        ),
      };
    }

    if (requestsRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          requestsRes.error,
          'Unable to load pending registration requests.',
        ),
      };
    }

    if (billingRes.error) {
      return {
        ok: false,
        error: mapSupabaseError(
          billingRes.error,
          'Unable to load billing settings.',
        ),
      };
    }

    if (!billingRes.data) {
      return {
        ok: false,
        error:
          'Billing settings record not found. Configure the monthly subscription rate before loading customers.',
      };
    }

    const monthlyRateRaw = billingRes.data.monthly_subscription_amount;
    const parsedMonthlyRate =
      typeof monthlyRateRaw === 'number'
        ? monthlyRateRaw
        : typeof monthlyRateRaw === 'string' && monthlyRateRaw.trim().length > 0
          ? Number(monthlyRateRaw)
          : Number.NaN;

    if (!Number.isFinite(parsedMonthlyRate) || parsedMonthlyRate <= 0) {
      return {
        ok: false,
        error:
          'Invalid monthly subscription amount configured in billing settings.',
      };
    }

    const monthlySubscriptionAmount = parsedMonthlyRate;

    const routesByBoyId = new Map<string, DeliveryRouteDbRow[]>();
    for (const route of (routesRes.data ?? []) as DeliveryRouteDbRow[]) {
      if (!route.delivery_boy_id) {
        continue;
      }
      const existing = routesByBoyId.get(route.delivery_boy_id) ?? [];
      existing.push(route);
      routesByBoyId.set(route.delivery_boy_id, existing);
    }

    const primaryRouteIdByBoyId: Record<string, string | null> = {};
    const allDeliveryBoys: DeliveryBoy[] = (
      (boysRes.data ?? []) as DeliveryBoyDbRow[]
    ).map((boy) => {
      const routes = routesByBoyId.get(boy.id) ?? [];
      primaryRouteIdByBoyId[boy.id] = routes[0]?.id ?? null;
      const routeName =
        routes.length > 0
          ? routes.map((r) => r.route_name).join(' • ')
          : 'No active route assigned';

      return {
        id: boy.id,
        name: boy.name,
        phone: boy.phone,
        routeName,
        isActive: boy.is_active !== false,
      };
    });

    const deliveryBoys = allDeliveryBoys.filter((boy) => boy.isActive !== false);

    const customers = ((customersRes.data ?? []) as CustomerDbRow[]).map(
      (row) => mapCustomerRow(row, monthlySubscriptionAmount),
    );

    const requests = (
      (requestsRes.data ?? []) as RegistrationRequestDbRow[]
    ).map(mapRegistrationRequestRow);

    return {
      ok: true,
      data: {
        customers,
        requests,
        deliveryBoys,
        allDeliveryBoys,
        primaryRouteIdByBoyId,
        monthlySubscriptionAmount,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to load Customer Management data. Check your network and try again.',
    };
  }
}

export async function createCustomerWithAssignment(
  values: CustomerFormValues,
  monthlyBillAmount: number,
): Promise<ServiceResult<Customer>> {
  if (!isValidUuid(values.deliveryBoyId)) {
    return {
      ok: false,
      error: 'Please select a valid active delivery boy before saving.',
    };
  }

  try {
    const { data, error } = await supabase.rpc('admin_create_customer', {
      p_full_name: values.fullName.trim(),
      p_mobile_number: values.mobileNumber.trim(),
      p_house_number: values.houseNumber.trim(),
      p_street_name: values.streetName.trim(),
      p_area: values.area.trim(),
      p_joining_date: values.joiningDate.trim(),
      p_subscription_start_date: values.subscriptionStartDate.trim(),
      p_delivery_boy_id: values.deliveryBoyId.trim(),
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to create customer record.'),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as CustomerRpcRow | undefined)
      : (data as CustomerRpcRow | null);

    if (!row) {
      return {
        ok: false,
        error: 'Customer was not returned after creation.',
      };
    }

    return { ok: true, data: mapRpcCustomerRow(row, monthlyBillAmount) };
  } catch {
    return {
      ok: false,
      error: 'Unable to save customer right now. Check your network and try again.',
    };
  }
}

export async function updateCustomerWithAssignment(
  customerId: string,
  values: CustomerFormValues,
  monthlyBillAmount: number,
): Promise<ServiceResult<Customer>> {
  if (!isValidUuid(customerId)) {
    return { ok: false, error: 'Invalid customer record identifier.' };
  }
  if (!isValidUuid(values.deliveryBoyId)) {
    return {
      ok: false,
      error: 'Please select a valid active delivery boy before updating.',
    };
  }

  try {
    const { data, error } = await supabase.rpc('admin_update_customer', {
      p_customer_id: customerId,
      p_full_name: values.fullName.trim(),
      p_mobile_number: values.mobileNumber.trim(),
      p_house_number: values.houseNumber.trim(),
      p_street_name: values.streetName.trim(),
      p_area: values.area.trim(),
      p_joining_date: values.joiningDate.trim(),
      p_subscription_start_date: values.subscriptionStartDate.trim(),
      p_delivery_boy_id: values.deliveryBoyId.trim(),
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to update customer record.'),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as CustomerRpcRow | undefined)
      : (data as CustomerRpcRow | null);

    if (!row) {
      return { ok: false, error: 'Customer record was not found.' };
    }

    return { ok: true, data: mapRpcCustomerRow(row, monthlyBillAmount) };
  } catch {
    return {
      ok: false,
      error: 'Unable to update customer right now. Check your network and try again.',
    };
  }
}

export async function reassignCustomerDeliveryBoy(
  customerId: string,
  deliveryBoyId: string,
  deliveryRouteId: string | null,
): Promise<ServiceResult<string>> {
  if (!isValidUuid(customerId)) {
    return { ok: false, error: 'Invalid customer record identifier.' };
  }
  if (!isValidUuid(deliveryBoyId)) {
    return {
      ok: false,
      error: 'Please select a valid active delivery boy.',
    };
  }

  try {
    const trimmedBoyId = deliveryBoyId.trim();
    const { data: boyRow, error: boyError } = await supabase
      .from('delivery_boys')
      .select('id, is_active')
      .eq('id', trimmedBoyId)
      .maybeSingle();

    if (boyError) {
      return {
        ok: false,
        error: mapSupabaseError(
          boyError,
          'Unable to verify selected delivery boy.',
        ),
      };
    }

    if (!boyRow || !boyRow.is_active) {
      return {
        ok: false,
        error: 'Selected delivery boy does not exist or is inactive.',
      };
    }

    const { error } = await supabase.from('customer_route_assignments').upsert(
      {
        customer_id: customerId,
        delivery_boy_id: trimmedBoyId,
        delivery_route_id: deliveryRouteId,
        assigned_at: new Date().toISOString(),
      },
      { onConflict: 'customer_id' },
    );

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(
          error,
          'Unable to update delivery boy assignment.',
        ),
      };
    }

    return { ok: true, data: trimmedBoyId };
  } catch {
    return {
      ok: false,
      error: 'Unable to reassign delivery boy right now. Check your network and try again.',
    };
  }
}

export async function updateCustomerStatusInDb(
  customerId: string,
  nextStatus: CustomerStatus,
): Promise<ServiceResult<CustomerStatus>> {
  if (!isValidUuid(customerId)) {
    return { ok: false, error: 'Invalid customer record identifier.' };
  }

  try {
    const { data, error } = await supabase
      .from('customers')
      .update({ status: nextStatus })
      .eq('id', customerId)
      .select('id, status')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to update customer status.'),
      };
    }

    if (!data) {
      return { ok: false, error: 'Customer record was not found.' };
    }

    return {
      ok: true,
      data: data.status === 'inactive' ? 'inactive' : 'active',
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to update customer status right now. Check your network and try again.',
    };
  }
}

export async function approveRegistrationRequest(
  requestId: string,
  deliveryBoyId: string,
  monthlyBillAmount: number,
  subscriptionStartDate?: string,
): Promise<ServiceResult<Customer>> {
  if (!isValidUuid(requestId)) {
    return { ok: false, error: 'Invalid registration request identifier.' };
  }
  if (!isValidUuid(deliveryBoyId)) {
    return {
      ok: false,
      error: 'Please select a valid active delivery boy before approving.',
    };
  }

  const today = getTodayIsoDate();
  const effectiveStartDate = subscriptionStartDate?.trim() || today;

  try {
    const { data, error } = await supabase.rpc(
      'admin_approve_registration_request',
      {
        p_request_id: requestId,
        p_delivery_boy_id: deliveryBoyId.trim(),
        p_joining_date: today,
        p_subscription_start_date: effectiveStartDate,
      },
    );

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(
          error,
          'Unable to approve registration request.',
        ),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as CustomerRpcRow | undefined)
      : (data as CustomerRpcRow | null);

    if (!row) {
      return {
        ok: false,
        error: 'Pending registration request was not found or was already reviewed.',
      };
    }

    return { ok: true, data: mapRpcCustomerRow(row, monthlyBillAmount) };
  } catch {
    return {
      ok: false,
      error: 'Unable to approve registration request right now. Check your network and try again.',
    };
  }
}

export async function rejectRegistrationRequest(
  requestId: string,
  adminProfileId: string | null,
): Promise<ServiceResult<string>> {
  if (!isValidUuid(requestId)) {
    return { ok: false, error: 'Invalid registration request identifier.' };
  }
  if (!isValidUuid(adminProfileId)) {
    return {
      ok: false,
      error: 'Verified Admin profile is required to reject requests.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('customer_registration_requests')
      .update({
        request_status: 'rejected',
        reviewed_by_admin_id: adminProfileId,
        reviewed_at: new Date().toISOString(),
        approved_customer_id: null,
      })
      .eq('id', requestId)
      .eq('request_status', 'pending')
      .select('id')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(
          error,
          'Unable to reject registration request.',
        ),
      };
    }

    if (!data) {
      return {
        ok: false,
        error: 'Pending registration request was not found or was already reviewed.',
      };
    }

    return { ok: true, data: data.id };
  } catch {
    return {
      ok: false,
      error: 'Unable to reject registration request right now. Check your network and try again.',
    };
  }
}

function mapDeliveryBoyRow(
  row: DeliveryBoyDbRow,
  routeName = 'No active route assigned',
): DeliveryBoy {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    routeName,
    isActive: row.is_active !== false,
  };
}

export async function createDeliveryBoyInDb(
  values: DeliveryBoyFormValues,
): Promise<ServiceResult<DeliveryBoy>> {
  const trimmedName = values.name.trim();
  const trimmedPhone = values.phone.trim();

  if (trimmedName.length < 2) {
    return { ok: false, error: 'Full name must be at least 2 characters.' };
  }
  if (!/^[6-9]\d{9}$/.test(trimmedPhone)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit mobile number starting with 6-9.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('delivery_boys')
      .insert({
        name: trimmedName,
        phone: trimmedPhone,
        is_active: values.isActive,
      })
      .select('id, name, phone, is_active')
      .single();

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to add delivery boy.', {
          duplicateMessage:
            'A delivery boy with this mobile number already exists.',
          checkMessage:
            'Submitted delivery boy details violate database validation rules.',
        }),
      };
    }

    return {
      ok: true,
      data: mapDeliveryBoyRow(data as DeliveryBoyDbRow),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to save delivery boy right now. Check your network and try again.',
    };
  }
}

export async function updateDeliveryBoyInDb(
  deliveryBoyId: string,
  values: Pick<DeliveryBoyFormValues, 'name' | 'phone'>,
  existingRouteName = 'No active route assigned',
): Promise<ServiceResult<DeliveryBoy>> {
  if (!isValidUuid(deliveryBoyId)) {
    return { ok: false, error: 'Invalid delivery boy record identifier.' };
  }

  const trimmedName = values.name.trim();
  const trimmedPhone = values.phone.trim();

  if (trimmedName.length < 2) {
    return { ok: false, error: 'Full name must be at least 2 characters.' };
  }
  if (!/^[6-9]\d{9}$/.test(trimmedPhone)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit mobile number starting with 6-9.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('delivery_boys')
      .update({
        name: trimmedName,
        phone: trimmedPhone,
      })
      .eq('id', deliveryBoyId)
      .select('id, name, phone, is_active')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(error, 'Unable to update delivery boy.', {
          duplicateMessage:
            'A delivery boy with this mobile number already exists.',
          checkMessage:
            'Submitted delivery boy details violate database validation rules.',
        }),
      };
    }

    if (!data) {
      return { ok: false, error: 'Delivery boy record was not found.' };
    }

    return {
      ok: true,
      data: mapDeliveryBoyRow(data as DeliveryBoyDbRow, existingRouteName),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to update delivery boy right now. Check your network and try again.',
    };
  }
}

export async function setDeliveryBoyStatusInDb(
  deliveryBoyId: string,
  nextIsActive: boolean,
  existingRouteName = 'No active route assigned',
): Promise<ServiceResult<DeliveryBoy>> {
  if (!isValidUuid(deliveryBoyId)) {
    return { ok: false, error: 'Invalid delivery boy record identifier.' };
  }

  try {
    const { data, error } = await supabase.rpc(
      'admin_set_delivery_boy_status',
      {
        p_delivery_boy_id: deliveryBoyId,
        p_is_active: nextIsActive,
      },
    );

    if (error) {
      return {
        ok: false,
        error: mapSupabaseError(
          error,
          'Unable to update delivery boy status.',
          {
            rpcMissingMessage:
              'Database migration required: install the Delivery Boy Management migration before changing status.',
          },
        ),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as DeliveryBoyDbRow | undefined)
      : (data as DeliveryBoyDbRow | null);

    if (!row) {
      return { ok: false, error: 'Delivery boy record was not found.' };
    }

    return {
      ok: true,
      data: mapDeliveryBoyRow(row, existingRouteName),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to update delivery boy status right now. Check your network and try again.',
    };
  }
}
