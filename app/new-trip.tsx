import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTrips } from '../context/TripContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

export default function NewTrip() {
  const { addTrip } = useTrips();

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const handleCreate = async () => {
  if (!name.trim()) return;
  const id = await addTrip({
    name,
    startDate: startDate ? startDate.toISOString() : undefined,
    endDate: endDate ? endDate.toISOString() : undefined,
  });
  if (!id) return;
  router.replace({ pathname: '/trip/[id]', params: { id } });
};

  // Helper to format dates nicely (e.g. "May 15, 2026")
  const formatDate = (date: Date | null) => {
    if (!date) return 'Select date';
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.title}>New Trip</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.form}>
        <Text style={styles.label}>Trip Name</Text>
        <TextInput
          style={styles.input}
          placeholder="EDC Las Vegas 2026"
          placeholderTextColor="#94a3b8"
          value={name}
          onChangeText={setName}
          autoFocus
        />

        <Text style={styles.label}>Start Date</Text>
        <TouchableOpacity 
          style={styles.dateButton} 
          onPress={() => {
            setShowEndPicker(false);     // close the other one first
            setShowStartPicker(true);
          }}
        >
          <Ionicons name="calendar-outline" size={20} color="#7c3aed" />
          <Text style={[styles.dateText, !startDate && styles.dateTextEmpty]}>
            {formatDate(startDate)}
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>End Date</Text>
      <TouchableOpacity 
          style={styles.dateButton} 
          onPress={() => {
            setShowStartPicker(false);
            setShowEndPicker(true);
          }}
      >          <Ionicons name="calendar-outline" size={20} color="#7c3aed" />
          <Text style={[styles.dateText, !endDate && styles.dateTextEmpty]}>
            {formatDate(endDate)}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.createButton} onPress={handleCreate}>
          <Text style={styles.createButtonText}>Create Trip</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Start date picker */}
      {/* {showStartPicker && (
        <DateTimePicker
          value={startDate ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selected) => {
            setShowStartPicker(Platform.OS === 'ios');
            if (selected) setStartDate(selected);
          }}
        />
      )} */}

      {/* End date picker */}
      {/* Pickers go here, after everything else */}
      {showStartPicker && (
  <View style={styles.pickerOverlay}>
    <View style={styles.pickerHeader}>
      <TouchableOpacity onPress={() => setShowStartPicker(false)}>
        <Text style={styles.pickerDone}>Done</Text>
      </TouchableOpacity>
    </View>
    <DateTimePicker
      value={startDate ?? new Date()}
      mode="date"
      display={Platform.OS === 'ios' ? 'inline' : 'default'}
      onChange={(event, selected) => {
        if (selected) setStartDate(selected);
      }}
    />
  </View>
)}

{showEndPicker && (
  <View style={styles.pickerOverlay}>
    <View style={styles.pickerHeader}>
      <TouchableOpacity onPress={() => setShowEndPicker(false)}>
        <Text style={styles.pickerDone}>Done</Text>
      </TouchableOpacity>
    </View>
    <DateTimePicker
      value={endDate ?? startDate ?? new Date()}
      mode="date"
      display={Platform.OS === 'ios' ? 'inline' : 'default'}
      minimumDate={startDate ?? undefined}
      onChange={(event, selected) => {
        if (selected) setEndDate(selected);
      }}
    />
  </View>
)}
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
  form: { padding: 20, gap: 4 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#1e293b',
  },
  dateButton: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateText: { fontSize: 16, color: '#1e293b' },
  dateTextEmpty: { color: '#94a3b8' },
  createButton: {
    backgroundColor: '#7c3aed',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  pickerOverlay: {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  backgroundColor: '#fff',
  borderTopWidth: 1,
  borderTopColor: '#e2e8f0',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: -2 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 8,
},
pickerHeader: {
  flexDirection: 'row',
  justifyContent: 'flex-end',
  paddingHorizontal: 16,
  paddingTop: 12,
  borderBottomWidth: 1,
  borderBottomColor: '#f1f5f9',
},
pickerDone: {
  color: '#7c3aed',
  fontSize: 16,
  fontWeight: '600',
},
});