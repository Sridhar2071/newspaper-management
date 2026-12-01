import type { CustomerFormErrors, CustomerFormValues } from '@/types';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

export function isValidIndianMobile(value: string): boolean {
  return INDIAN_MOBILE_PATTERN.test(value.trim());
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeMobileNumber(input: string): string {
  return input.replace(/\D/g, '').slice(0, 10);
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export function validateCustomerForm(values: CustomerFormValues): CustomerFormErrors {
  const errors: CustomerFormErrors = {};

  const fullName = values.fullName.trim();
  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const mobile = values.mobileNumber.trim();
  if (!mobile) {
    errors.mobileNumber = 'Mobile number is required.';
  } else if (!isValidIndianMobile(mobile)) {
    errors.mobileNumber = 'Enter a valid 10-digit mobile number starting with 6-9.';
  }

  if (!values.houseNumber.trim()) {
    errors.houseNumber = 'House number is required.';
  }

  if (!values.streetName.trim()) {
    errors.streetName = 'Street name is required.';
  }

  if (!values.area.trim()) {
    errors.area = 'Area is required.';
  }

  const joiningDate = values.joiningDate.trim();
  if (!joiningDate) {
    errors.joiningDate = 'Joining date is required (YYYY-MM-DD).';
  } else if (!isValidIsoDate(joiningDate)) {
    errors.joiningDate = 'Use valid YYYY-MM-DD date format (e.g. 2026-11-27).';
  }

  const subscriptionStartDate = values.subscriptionStartDate.trim();
  if (!subscriptionStartDate) {
    errors.subscriptionStartDate =
      'Subscription start date is required (YYYY-MM-DD).';
  } else if (!isValidIsoDate(subscriptionStartDate)) {
    errors.subscriptionStartDate =
      'Use valid YYYY-MM-DD date format (e.g. 2026-12-15).';
  }

  if (!values.deliveryBoyId.trim()) {
    errors.deliveryBoyId = 'Please assign one of the delivery boys.';
  }

  return errors;
}

export function hasValidationErrors(errors: CustomerFormErrors): boolean {
  return Object.keys(errors).length > 0;
}
