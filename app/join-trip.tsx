import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTrips } from '../context/TripContext';

export default function JoinTrip() {
  const { joinTrip } = useTrips();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleJoin = async () => {
    if (!code.trim()) return;
    setSubmitting(true);
    const { trip, error } = await joinTrip(code.trim().toUpperCase());
    setSubmitting(false);

    if (error) {
      Alert.alert('Could not join trip', error);
      return;
    }

    if (trip) {
      router.replace({ pathname: '/trip/[id]', params: { id: trip.id } });
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Join Trip</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.form}>
        <View style={styles.iconCircle}>
          <Ionicons name="people" size={32} color="#7c3aed" />
        </View>
        <Text style={styles.heading}>Join a friend's trip</Text>
        <Text style={styles.subheading}>
          Enter the 6-character invite code your friend shared with you.
        </Text>

        <Text style={styles.label}>Invite Code</Text>
        <TextInput
          style={styles.input}
          placeholder="ABC123"
          placeholderTextColor="#94a3b8"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          value={code}
          onChangeText={setCode}
          autoFocus
        />

        <TouchableOpacity
          style={[styles.submitButton, (submitting || !code.trim()) && { opacity: 0.5 }]}
          onPress={handleJoin}
          disabled={submitting || !code.trim()}
        >
          <Text style={styles.submitButtonText}>
            {submitting ? 'Joining...' : 'Join Trip'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cancel: { color: '#7c3aed', fontSize: 16, width: 60 },
  title: { fontSize: 17, fontWeight: '600', color: '#1e293b' },
  form: { padding: 24, alignItems: 'center' },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f3e8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 16,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
  },
  subheading: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    fontSize: 24,
    color: '#1e293b',
    width: '100%',
    textAlign: 'center',
    letterSpacing: 4,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#7c3aed',
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 12,
    marginTop: 24,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});