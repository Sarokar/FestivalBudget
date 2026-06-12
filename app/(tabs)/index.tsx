import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTrips } from '../../context/TripContext';
import { useAuth } from '../../context/AuthContext';
// import { supabase } from '../../lib/supabase';
// import { useEffect } from 'react';

export default function Home() {
  const { trips } = useTrips();
  const { user } = useAuth();

  const firstName = user?.user_metadata?.first_name;
  const lastName = user?.user_metadata?.last_name;
  const displayName = firstName ? `${firstName}` : user?.email;



  // Find the active trip = today is between start and end dates
  const now = new Date();
  const activeTrip = trips.find(t => {
    if (!t.startDate || !t.endDate) return false;
    const start = new Date(t.startDate);
    const end = new Date(t.endDate);
    // Set end to end of day so the last day still counts
    end.setHours(23, 59, 59, 999);
    return now >= start && now <= end;
  });

  // Find the next upcoming trip if no active one
  const upcomingTrip = !activeTrip
    ? trips
        .filter(t => t.startDate && new Date(t.startDate) > now)
        .sort((a, b) => new Date(a.startDate!).getTime() - new Date(b.startDate!).getTime())[0]
    : null;

  const formatDateRange = (start?: string, end?: string) => {
    if (!start || !end) return '';
    const s = new Date(start);
    const e = new Date(end);
    return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${e.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  };

  const daysUntil = (date: string) => {
    const target = new Date(date);
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };


  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#06b6d4', '#7c3aed']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <SafeAreaView edges={['top']}>
          {/* <Text style={styles.headerTitle}>Festival Budget</Text> */}
          <Text style={styles.headerTitle}>Welcome back {displayName}👋</Text>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 20 }}>

        {activeTrip ? (
          <>
            <View style={styles.activeBadge}>
              <View style={styles.dot} />
              <Text style={styles.activeText}>Active Now</Text>
            </View>

            <TouchableOpacity
              style={styles.tripCard}
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: activeTrip.id } })}
            >
              <Text style={styles.tripName}>{activeTrip.name}</Text>
              <Text style={styles.tripDates}>
                {formatDateRange(activeTrip.startDate, activeTrip.endDate)}
              </Text>

              {(() => {
                const budget = activeTrip.totalBudget ?? 0;
                const spent = activeTrip.expenses.reduce((sum, e) => sum + e.amount, 0);
                const remaining = budget - spent;
                const percent = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

                return (
                  <View style={{ marginTop: 16 }}>
                    <Text style={styles.budgetAmount}>${remaining.toFixed(0)}</Text>
                    <Text style={styles.budgetLabel}>remaining of ${budget.toFixed(0)}</Text>
                    <View style={styles.progressBg}>
                      <View style={[styles.progressFill, { width: `${percent}%` }]} />
                    </View>
                  </View>
                );
              })()}

              <View style={styles.openTripRow}>
                <Text style={styles.openTripText}>Open trip</Text>
                <Ionicons name="chevron-forward" size={16} color="#7c3aed" />
              </View>
            </TouchableOpacity>
          </>
        ) : upcomingTrip ? (
          <>
            <Text style={styles.sectionTitle}>Coming Up</Text>
            <TouchableOpacity
              style={styles.tripCard}
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: upcomingTrip.id } })}
            >
              <Text style={styles.tripName}>{upcomingTrip.name}</Text>
              <Text style={styles.tripDates}>
                {formatDateRange(upcomingTrip.startDate, upcomingTrip.endDate)}
              </Text>
              <Text style={styles.daysUntil}>
                {daysUntil(upcomingTrip.startDate!)} days away
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="airplane" size={32} color="#7c3aed" />
            <Text style={styles.emptyTitle}>No active trip</Text>
            <Text style={styles.emptySubtext}>
              Tap the + button below to plan your next festival
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    paddingTop: 12,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 8,
  },
  headerSubtitle: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.9,
    marginTop: 4,
  },
  content: { flex: 1 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  activeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10b981',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  tripName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  tripDates: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 4,
  },
  daysUntil: {
    fontSize: 14,
    color: '#7c3aed',
    fontWeight: '600',
    marginTop: 12,
  },
  budgetAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  budgetLabel: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  progressBg: {
    height: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: {
    height: 8,
    backgroundColor: '#7c3aed',
    borderRadius: 4,
  },
  openTripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 16,
  },
  openTripText: {
    color: '#7c3aed',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
});