import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { DeliveryBoyForm, ScreenHeader } from '@/components';
import { COLORS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { DeliveryBoyFormValues } from '@/types';

interface EditDeliveryBoyScreenProps {
  deliveryBoyId: string;
  deliveryState: DeliveryManagementState;
  onBack: () => void;
  onSaved: () => void;
}

export function EditDeliveryBoyScreen({
  deliveryBoyId,
  deliveryState,
  onBack,
  onSaved,
}: EditDeliveryBoyScreenProps) {
  const { getDeliveryBoyById, updateDeliveryBoy } = deliveryState;
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const deliveryBoy = getDeliveryBoyById(deliveryBoyId);

  if (!deliveryBoy) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Edit Delivery Boy" onBack={onBack} />
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Delivery boy record not found.</Text>
        </View>
      </View>
    );
  }

  const initialValues: DeliveryBoyFormValues = {
    name: deliveryBoy.name,
    phone: deliveryBoy.phone,
    isActive: deliveryBoy.isActive !== false,
  };

  const handleSubmit = async (values: DeliveryBoyFormValues) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await updateDeliveryBoy(deliveryBoy.id, {
        name: values.name,
        phone: values.phone,
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }

      Alert.alert(
        'Delivery Boy Updated',
        `${result.data.name}'s details have been updated.`,
        [{ text: 'OK', onPress: onSaved }],
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Edit Delivery Boy"
        subtitle={deliveryBoy.name}
        onBack={onBack}
      />

      <DeliveryBoyForm
        initialValues={initialValues}
        submitLabel="Update Delivery Boy"
        allowStatusSelection={false}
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
