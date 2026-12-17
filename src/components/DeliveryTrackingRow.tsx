import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { Customer, DeliveryRecord, DeliveryStatus } from '@/types';

interface DeliveryTrackingRowProps {
  customer: Customer;
  deliveryBoyName: string;
  record?: DeliveryRecord;
  onMarkStatus: (status: DeliveryStatus, note?: string) => void;
}

export function DeliveryTrackingRow({
  customer,
  deliveryBoyName,
  record,
  onMarkStatus,
}: DeliveryTrackingRowProps) {
  const recordKey = `${record?.id ?? ''}|${record?.status ?? ''}|${record?.note ?? ''}`;
  const [missedEditor, setMissedEditor] = useState<{
    recordKey: string;
    editing: boolean;
    note: string;
  }>(() => ({
    recordKey,
    editing: false,
    note: record?.note ?? '',
  }));

  const isCurrentRecordEditor = missedEditor.recordKey === recordKey;
  const editingMissedNote = isCurrentRecordEditor
    ? missedEditor.editing
    : false;
  const noteText = isCurrentRecordEditor
    ? missedEditor.note
    : (record?.note ?? '');

  const currentStatus = record?.status;
  const isDelivered = currentStatus === 'delivered';
  const isMissed = currentStatus === 'missed';

  const handlePressMissed = () => {
    setMissedEditor({
      recordKey,
      editing: true,
      note: isCurrentRecordEditor ? missedEditor.note : (record?.note ?? ''),
    });
  };

  const handleSaveMissed = () => {
    onMarkStatus('missed', noteText);
    setMissedEditor({
      recordKey,
      editing: false,
      note: noteText,
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.customerInfo}>
          <Text style={styles.name}>{customer.fullName}</Text>
          <Text style={styles.address} numberOfLines={2}>
            {customer.houseNumber}, {customer.streetName} • {customer.area}
          </Text>
          <View style={styles.boyBadge}>
            <AppIcon name="truck" size={12} color={COLORS.info} />
            <Text style={styles.boyText}>{deliveryBoyName}</Text>
          </View>
        </View>

        <View
          style={[
            styles.statusPill,
            isDelivered
              ? styles.deliveredPill
              : isMissed
                ? styles.missedPill
                : styles.pendingPill,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              isDelivered
                ? styles.deliveredText
                : isMissed
                  ? styles.missedText
                  : styles.pendingText,
            ]}
          >
            {isDelivered ? 'Delivered' : isMissed ? 'Missed' : 'Pending'}
          </Text>
        </View>
      </View>

      {isMissed && record?.note && !editingMissedNote ? (
        <View style={styles.noteBanner}>
          <Text style={styles.noteLabel}>Missed Note:</Text>
          <Text style={styles.noteBody}>{record.note}</Text>
        </View>
      ) : null}

      {editingMissedNote ? (
        <View style={styles.noteEditor}>
          <Text style={styles.editorLabel}>Optional note for missed delivery</Text>
          <TextInput
            value={noteText}
            onChangeText={(text) =>
              setMissedEditor({
                recordKey,
                editing: true,
                note: text,
              })
            }
            placeholder="e.g. Gate locked / Customer out of station"
            placeholderTextColor={COLORS.textMuted}
            style={styles.noteInput}
          />
          <View style={styles.editorActions}>
            <Pressable
              onPress={() =>
                setMissedEditor({
                  recordKey,
                  editing: false,
                  note: noteText,
                })
              }
              style={styles.editorCancelBtn}
            >
              <Text style={styles.editorCancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSaveMissed} style={styles.editorSaveBtn}>
              <Text style={styles.editorSaveText}>Confirm Missed</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => onMarkStatus('delivered')}
            accessibilityRole="button"
            android_ripple={{ color: COLORS.successSoft }}
            style={[
              styles.actionBtn,
              isDelivered ? styles.deliveredBtnActive : styles.deliveredBtnIdle,
            ]}
          >
            <AppIcon
              name="check"
              size={14}
              color={isDelivered ? COLORS.textOnPrimary : COLORS.success}
            />
            <Text
              style={[
                styles.actionBtnText,
                isDelivered
                  ? styles.actionBtnTextActive
                  : styles.deliveredBtnTextIdle,
              ]}
            >
              {isDelivered ? 'Marked Delivered' : 'Mark Delivered'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handlePressMissed}
            accessibilityRole="button"
            android_ripple={{ color: COLORS.warningSoft }}
            style={[
              styles.actionBtn,
              isMissed ? styles.missedBtnActive : styles.missedBtnIdle,
            ]}
          >
            <AppIcon
              name="x"
              size={14}
              color={isMissed ? COLORS.textOnPrimary : '#B91C1C'}
            />
            <Text
              style={[
                styles.actionBtnText,
                isMissed ? styles.actionBtnTextActive : styles.missedBtnTextIdle,
              ]}
            >
              {isMissed ? 'Update Missed' : 'Mark Missed'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: SPACING.md,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  customerInfo: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  address: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  boyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: COLORS.infoSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    marginTop: 2,
  },
  boyText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.info,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  deliveredPill: {
    backgroundColor: COLORS.successSoft,
  },
  missedPill: {
    backgroundColor: '#FEE2E2',
  },
  pendingPill: {
    backgroundColor: COLORS.warningSoft,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deliveredText: {
    color: COLORS.success,
  },
  missedText: {
    color: '#B91C1C',
  },
  pendingText: {
    color: COLORS.warning,
  },
  noteBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
    padding: SPACING.sm + 2,
    gap: 2,
  },
  noteLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#991B1B',
  },
  noteBody: {
    fontSize: 12,
    color: '#B91C1C',
  },
  noteEditor: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  editorLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  noteInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  editorActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  editorCancelBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorCancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  editorSaveBtn: {
    flex: 2,
    minHeight: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorSaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  deliveredBtnIdle: {
    backgroundColor: COLORS.successSoft,
    borderColor: '#BBF7D0',
  },
  deliveredBtnActive: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  missedBtnIdle: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  missedBtnActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionBtnTextActive: {
    color: COLORS.textOnPrimary,
  },
  deliveredBtnTextIdle: {
    color: COLORS.success,
  },
  missedBtnTextIdle: {
    color: '#B91C1C',
  },
});
