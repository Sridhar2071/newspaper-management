import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CustomerForm, ScreenHeader } from '@/components';
import { COLORS } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { CustomerFormValues } from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';

interface AddCustomerScreenProps {
  customerState: CustomerManagementState;
  onBack: () => void;
  onCustomerCreated: (customerId: string) => void;
}

export function AddCustomerScreen({
  customerState,
  onBack,
  onCustomerCreated,
}: AddCustomerScreenProps) {
  const { deliveryBoys, monthlySubscriptionAmount, addCustomer } = customerState;
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const today = getTodayIsoDate();
  const initialValues: CustomerFormValues = {
    fullName: '',
    mobileNumber: '',
    houseNumber: '',
    streetName: '',
    area: '',
    joiningDate: today,
    subscriptionStartDate: today,
    deliveryBoyId: deliveryBoys[0]?.id ?? '',
  };

  const handleSubmit = async (values: CustomerFormValues) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await addCustomer(values);
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      onCustomerCreated(result.data.id);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Add Customer"
        subtitle="Register active subscriber"
        onBack={onBack}
      />

      <CustomerForm
        initialValues={initialValues}
        deliveryBoys={deliveryBoys}
        monthlyRate={monthlySubscriptionAmount}
        submitLabel="Save Customer"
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
});
