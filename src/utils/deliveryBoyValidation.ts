import type { DeliveryBoyFormErrors, DeliveryBoyFormValues } from '@/types';
import { normalizeMobileNumber } from '@/utils/customerValidation';

const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

export { normalizeMobileNumber };

export function validateDeliveryBoyForm(
  values: DeliveryBoyFormValues,
): DeliveryBoyFormErrors {
  const errors: DeliveryBoyFormErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }

  const trimmedPhone = values.phone.trim();
  if (!trimmedPhone) {
    errors.phone = 'Mobile number is required.';
  } else if (!INDIAN_MOBILE_PATTERN.test(trimmedPhone)) {
    errors.phone = 'Enter a valid 10-digit mobile number starting with 6-9.';
  }

  return errors;
}

export function hasDeliveryBoyValidationErrors(
  errors: DeliveryBoyFormErrors,
): boolean {
  return Object.keys(errors).length > 0;
}
