import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabaseClient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Modal } from 'react-native';

interface DeliveryRatingModalProps {
  visible: boolean;
  orderId: string;
  supplierId: string;
  supplierName: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export default function DeliveryRatingModal({
  visible,
  orderId,
  supplierId,
  supplierName,
  onClose,
  onSubmitted,
}: DeliveryRatingModalProps) {
  const theme = useTheme() as any;
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hoveredStar, setHoveredStar] = useState(0);

  const primary = theme?.primary || '#155EEF';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Rating required', 'Please select a star rating.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('pitch_reviews').insert({
        order_id: orderId,
        supplier_id: supplierId,
        rating,
        comment: comment.trim() || null,
      });
      if (error) throw error;

      Alert.alert('Thank you!', 'Your review has been submitted.', [
        { text: 'OK', onPress: () => { onSubmitted(); onClose(); } },
      ]);
    } catch (err: any) {
      console.error('Rating submit failed:', err);
      Alert.alert('Error', err?.message || 'Failed to submit rating.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hoveredStar > 0 ? hoveredStar : rating;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.backdrop} />
        <View style={[styles.card, { backgroundColor: theme?.surface || '#ffffff' }]}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="star-circle" size={40} color={primary} />
          </View>

          <Text style={[styles.title, { color: onSurface }]}>Rate your experience</Text>
          <Text style={[styles.subtitle, { color: outline }]}>
            with {supplierName || 'Supplier'}
          </Text>

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                onPressIn={() => setHoveredStar(star)}
                onPressOut={() => setHoveredStar(0)}
                activeOpacity={0.7}
                style={styles.starBtn}
              >
                <Text style={[styles.star, { opacity: star <= displayRating ? 1 : 0.3 }]}>
                  ⭐
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {displayRating > 0 && (
            <Text style={[styles.ratingLabel, { color: onSurface }]}>
              {displayRating === 1 && 'Poor'}
              {displayRating === 2 && 'Fair'}
              {displayRating === 3 && 'Good'}
              {displayRating === 4 && 'Very Good'}
              {displayRating === 5 && 'Excellent'}
            </Text>
          )}

          <Text style={[styles.fieldLabel, { color: outline }]}>Comment (optional)</Text>
          <TextInput
            style={[styles.input, { borderColor: outlineVariant, color: onSurface, backgroundColor: theme?.surfaceVariant || '#f5f5f5' }]}
            value={comment}
            onChangeText={setComment}
            placeholder="Share your experience..."
            placeholderTextColor={outline}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: outlineVariant }]}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={[styles.cancelText, { color: outline }]}>Skip</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: primary }]}
              onPress={handleSubmit}
              disabled={submitting || rating === 0}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitText}>Submit Review</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    zIndex: 1,
  },
  iconCircle: {
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  starBtn: {
    padding: 4,
  },
  star: {
    fontSize: 36,
  },
  ratingLabel: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    minHeight: 80,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  submitBtn: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
});
