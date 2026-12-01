import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CustomerForm, ScreenHeader } from '@/components';
import { COLORS, SPACING } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { CustomerFormValues } from '@/types';

interface EditCustomerScreenProps {
  customerId: string;
  customerState: CustomerManagementState;
  onBack: () => void;
  onSaved: () => void;
}

export function EditCustomerScreen({
  customerId,
  customerState,
  onBack,
  onSaved,
}: EditCustomerScreenProps) {
  const {
    deliveryBoys,
    monthlySubscriptionAmount,
    getCustomerById,
    updateCustomer,
  } = customerState;
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const customer = getCustomerById(customerId);

  if (!customer) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Edit Customer" onBack={onBack} />
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Customer record not found.</Text>
        </View>
      </View>
    );
  }

  const initialValues: CustomerFormValues = {
    fullName: customer.fullName,
    mobileNumber: customer.mobileNumber,
    houseNumber: customer.houseNumber,
    streetName: customer.streetName,
    area: customer.area,
    joiningDate: customer.joiningDate,
    subscriptionStartDate: customer.subscriptionStartDate,
    deliveryBoyId: customer.deliveryBoyId,
  };

  const handleSubmit = async (values: CustomerFormValues) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await updateCustomer(customer.id, values);
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      onSaved();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Edit Customer"
        subtitle={customer.fullName}
        onBack={onBack}
      />

      <CustomerForm
        initialValues={initialValues}
        deliveryBoys={deliveryBoys}
        monthlyRate={monthlySubscriptionAmount}
        submitLabel="Update Customer"
        submitting={submitting}
        submitError={submitError}
        onDismissSubmitError={() => setSubmitError(null)}
        onSubmit={handleSubmit}
        onCancel={onBack}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
