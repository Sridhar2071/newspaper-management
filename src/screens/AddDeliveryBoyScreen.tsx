import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { DeliveryBoyForm, ScreenHeader } from '@/components';
import { COLORS } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { DeliveryBoyFormValues } from '@/types';

interface AddDeliveryBoyScreenProps {
  deliveryState: DeliveryManagementState;
  onBack: () => void;
  onCreated: () => void;
}

export function AddDeliveryBoyScreen({
  deliveryState,
  onBack,
  onCreated,
}: AddDeliveryBoyScreenProps) {
  const { addDeliveryBoy } = deliveryState;
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const initialValues: DeliveryBoyFormValues = {
    name: '',
    phone: '',
    isActive: true,
  };

  const handleSubmit = async (values: DeliveryBoyFormValues) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await addDeliveryBoy(values);
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }

      Alert.alert(
        'Delivery Boy Added',
        `${result.data.name} has been saved (${result.data.isActive ? 'Active' : 'Inactive'}).`,
        [{ text: 'OK', onPress: onCreated }],
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Add Delivery Boy"
        subtitle="Register agency delivery personnel"
        onBack={onBack}
      />

      <DeliveryBoyForm
        initialValues={initialValues}
        submitLabel="Save Delivery Boy"
        allowStatusSelection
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
