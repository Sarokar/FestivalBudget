import { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, Modal, TextInput, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTrips } from '../../context/TripContext';
import { Ionicons } from '@expo/vector-icons';

export default function Trips() {
  const { trips, deleteTrip, updateTrip } = useTrips();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const handleLongPress = (tripId: string, tripName: string) => {
    Alert.alert(
      tripName,
      'What would you like to do?',
      [
        {
          text: 'Rename',
          onPress: () => {
            setEditingTripId(tripId);
            setEditName(tripName);
            setEditModalOpen(true);
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(tripId, tripName),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleEclipPress = (tripId: string, tripName: string) => {
    Alert.alert(
      tripName,
      'What would you like to do?',
      [
        {
          text: 'Rename',
          onPress: () => {
            setEditingTripId(tripId);
            setEditName(tripName);
            setEditModalOpen(true);
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(tripId, tripName),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const confirmDelete = (tripId: string, tripName: string) => {
    Alert.alert(
      'Delete Trip',
      `Are you sure you want to delete "${tripName}"? This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteTrip(tripId),
        },
      ]
    );
  };

  const handleSaveRename = async () => {
    if (!editingTripId || !editName.trim()) return;
    await updateTrip(editingTripId, { name: editName.trim() });
    setEditModalOpen(false);
    setEditingTripId(null);
    setEditName('');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>My Trips</Text>
      <Text style={styles.hint}>Long press a trip to rename or delete</Text>

      <TouchableOpacity
        style={styles.joinButton}
        onPress={() => router.push('/join-trip')}
      >
        <Ionicons name="people-outline" size={18} color="#7c3aed" />
        <Text style={styles.joinButtonText}>Join a Friend's Trip</Text>
      </TouchableOpacity>

      <FlatList
        data={trips}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: 4 }}
        renderItem={({ item }) => {
          const budget = item.totalBudget ?? 0;
          const spent = item.expenses.reduce((sum, e) => sum + e.amount, 0);
          const remaining = budget - spent;
          return (
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => handleEclipPress(item.id, item.name)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="ellipsis-vertical" size={20} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cardMain}
                onPress={() => router.push({ pathname: '/trip/[id]', params: { id: item.id } })}
                onLongPress={() => handleLongPress(item.id, item.name)}
                delayLongPress={400}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.cardSubtitle}>
                    ${spent.toFixed(0)} of ${budget.toFixed(0)} spent
                  </Text>
                </View>
                <View style={styles.right}>
                  <Text style={[styles.remaining, { color: remaining < 0 ? '#ef4444' : '#10b981' }]}>
                    ${remaining.toFixed(0)}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                </View>
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No trips yet</Text>
            <Text style={styles.emptySubtext}>Tap + to create your first trip, or join a friend's</Text>
          </View>
        }
      />

      {/* Rename modal */}
      <Modal visible={editModalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setEditModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Rename Trip</Text>
            <View style={{ width: 60 }} />
          </View>

          <View style={styles.modalForm}>
            <Text style={styles.label}>Trip Name</Text>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              autoFocus
            />

            <TouchableOpacity style={styles.saveButton} onPress={handleSaveRename}>
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1e293b' },
  hint: { fontSize: 12, color: '#94a3b8', marginTop: 4 },
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    marginTop: 16,
    marginBottom: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    borderStyle: 'dashed',
  },
  joinButtonText: {
    color: '#7c3aed',
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
    overflow: 'hidden',
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
    paddingRight: 16,
    paddingVertical: 16,
  },
  menuButton: {
    paddingLeft: 3,
    paddingRight: 4,
    paddingVertical: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1e293b', paddingRight: 9 },
  cardSubtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  remaining: { fontSize: 16, fontWeight: '700' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { fontSize: 18, color: '#64748b', fontWeight: '600' },
  emptySubtext: { fontSize: 14, color: '#94a3b8', marginTop: 4 },
  modalScreen: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#1e293b' },
  cancel: { color: '#7c3aed', fontSize: 16, width: 60 },
  modalForm: { padding: 20 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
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
  saveButton: {
    backgroundColor: '#7c3aed',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});