import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTrips } from '../../context/TripContext';

// ─────────────────────────────────────────────────────────────────
// Predefined expense categories.
// 'as const' tells TypeScript these are literal values, not just strings.
// This lets the icon names get type-checked against Ionicons' valid names.
// ─────────────────────────────────────────────────────────────────
const categories = [
  { id: 'ticket', name: 'Ticket', icon: 'ticket' as const },
  { id: 'transport', name: 'Transportation', icon: 'car' as const },
  { id: 'other', name: 'Other', icon: 'ellipsis-horizontal' as const },
];

export default function TripDetail() {
  // ───────────────────────────────────────────────────────────────
  // Get the trip id from the URL.
  // When navigating with router.push('/trip/123'), the "123" is
  // captured here as `id`. The file is named [id].tsx because of this.
  // ───────────────────────────────────────────────────────────────
  const { id } = useLocalSearchParams();

  // ───────────────────────────────────────────────────────────────
  // Pull the functions we need from the global trip context.
  // These come from TripContext.tsx and operate on shared state.
  // ───────────────────────────────────────────────────────────────
  const { getTrip, addExpense, deleteExpense, updateBudget } = useTrips();

  // Look up THIS trip from the global trips array using its id.
  const trip = getTrip(id as string);

  // ───────────────────────────────────────────────────────────────
  // STATE for the "Add Expense" modal
  // Each piece of state controls one part of the form.
  // ───────────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);              // is the modal open?
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null); // which chip is picked
  const [amount, setAmount] = useState('');                       // amount input value
  const [note, setNote] = useState('');                           // optional note input

  // ───────────────────────────────────────────────────────────────
  // STATE for the "Edit Budget" modal
  // Separate from the expense modal so they don't conflict.
  // ───────────────────────────────────────────────────────────────
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // ───────────────────────────────────────────────────────────────
  // Edge case: if the trip doesn't exist (e.g. it was deleted),
  // bail out early with a fallback UI instead of crashing.
  // This is called a "guard clause."
  // ───────────────────────────────────────────────────────────────
  if (!trip) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={{ padding: 20 }}>Trip not found</Text>
      </SafeAreaView>
    );
  }

  // ───────────────────────────────────────────────────────────────
  // DERIVED VALUES — computed every render from the trip data.
  // Since totalBudget can be undefined, fall back to 0 with `??`.
  // ───────────────────────────────────────────────────────────────
  const budget = trip.totalBudget ?? 0;

  // Sum every expense's amount with reduce.
  // reduce(callback, initialValue) — accumulates a single value.
  const spent = trip.expenses.reduce((sum, e) => sum + e.amount, 0);

  // How much of the budget is left.
  const remaining = budget - spent;

  // Progress percentage (capped at 100 so the bar never overflows).
  const percent = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

  const formatDateRange = (start?: string, end?: string) => {
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${e.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
};

const dateRange = formatDateRange(trip.startDate, trip.endDate);

  // ───────────────────────────────────────────────────────────────
  // Group expenses by category so each category card shows its total.
  // For each category in our list, calculate the sum of expenses
  // tagged with that category id.
  // ───────────────────────────────────────────────────────────────
  const totalsByCategory = categories.map(cat => ({
    ...cat, // copy the category fields (id, name, icon)
    total: trip.expenses
      .filter(e => e.categoryId === cat.id)             // keep matching expenses
      .reduce((sum, e) => sum + e.amount, 0),           // sum their amounts
  }));

  // ───────────────────────────────────────────────────────────────
  // HANDLER: add a new expense
  // Validates the form, calls the context function, then resets state.
  // ───────────────────────────────────────────────────────────────
  const handleAddExpense = () => {
    // Guard clause — bail if no category or amount entered.
    if (!selectedCategory || !amount.trim()) return;

    // Call the shared addExpense from context.
    // parseFloat converts the string input to a number.
    // The note is set to undefined if empty (cleaner data).
    addExpense(trip.id, {
      categoryId: selectedCategory,
      amount: parseFloat(amount) || 0,
      note: note.trim() || undefined,
    });

    // Reset all the modal form state and close it.
    setAmount('');
    setNote('');
    setSelectedCategory(null);
    setModalOpen(false);
  };

  // ───────────────────────────────────────────────────────────────
  // HANDLER: open the budget edit modal
  // Pre-fills the input with the current budget so users see it.
  // ───────────────────────────────────────────────────────────────
  const handleOpenBudgetModal = () => {
    setBudgetInput(budget > 0 ? budget.toString() : '');
    setBudgetModalOpen(true);
  };

  // ───────────────────────────────────────────────────────────────
  // HANDLER: save the budget
  // parseFloat converts string -> number. isNaN guards against
  // bogus input like letters. Negative budgets don't make sense.
  // ───────────────────────────────────────────────────────────────
  const handleSaveBudget = () => {
    const value = parseFloat(budgetInput);
    if (isNaN(value) || value < 0) return;
    updateBudget(trip.id, value);
    setBudgetModalOpen(false);
  };

  // ───────────────────────────────────────────────────────────────
  // HANDLER: delete an expense (with confirmation)
  // Alert.alert is React Native's built-in native alert dialog.
  // The buttons array defines the choices, with "destructive" giving
  // the Delete option a red color on iOS.
  // ───────────────────────────────────────────────────────────────
  const handleDeleteExpense = (expenseId: string, expenseName: string) => {
    Alert.alert(
      'Delete Expense',
      `Delete this ${expenseName} expense?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteExpense(trip.id, expenseId),
        },
      ]
    );
  };

  // ───────────────────────────────────────────────────────────────
  // RENDER — everything below is the UI for this screen.
  // ───────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* Gradient header — purely visual */}
      <LinearGradient
  colors={['#06b6d4', '#7c3aed']}
  start={{ x: 0, y: 0 }}
  end={{ x: 1, y: 1 }}
  style={styles.header}
>
  <SafeAreaView edges={['top']} style={styles.safeArea}>
    <View style={styles.headerRow}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="chevron-back" size={28} color="#fff" />
      </TouchableOpacity>
      <View style={styles.headerCenter}>
        <Text style={styles.headerTitle} numberOfLines={1}>{trip.name}</Text>
        {dateRange && <Text style={styles.headerDates}>{dateRange}</Text>}
      </View>
      <View style={{ width: 40 }} />
    </View>

    <TouchableOpacity style={styles.budgetCard} onPress={handleOpenBudgetModal} activeOpacity={0.85}>
  <View style={styles.budgetTopRow}>
    <Text style={styles.budgetLabel}>
      {budget > 0 ? 'Remaining' : 'Tap to set budget'}
    </Text>
    <Ionicons name="pencil" size={16} color="#fff" style={{ opacity: 0.7 }} />
  </View>
  <Text style={styles.budgetAmount}>${remaining.toFixed(0)}</Text>
  <View style={styles.progressBg}>
    <View style={[styles.progressFill, { width: `${percent}%` }]} />
  </View>
  <Text style={styles.budgetSub}>
    ${spent.toFixed(0)} spent of ${budget.toFixed(0)}
  </Text>
</TouchableOpacity>
  </SafeAreaView>
</LinearGradient>

      {/* Scrollable content below the header */}
      <ScrollView style={styles.content} contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.sectionTitle}>Categories</Text>

        {/* Render a card for each category showing its total */}
        {totalsByCategory.map((cat) => (
          <View key={cat.id} style={styles.expenseCard}>
            <View style={styles.expenseLeft}>
              <View style={styles.iconBox}>
                <Ionicons name={cat.icon} size={20} color="#7c3aed" />
              </View>
              <Text style={styles.expenseName}>{cat.name}</Text>
            </View>
            <Text style={styles.expenseAmount}>${cat.total.toFixed(0)}</Text>
          </View>
        ))}

        {/* Open the add-expense modal */}
        <TouchableOpacity style={styles.addButton} onPress={() => setModalOpen(true)}>
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={styles.addButtonText}>Add Expense</Text>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Recent Expenses</Text>

        {/* Empty state OR list of expenses */}
        {trip.expenses.length === 0 ? (
          <Text style={styles.emptyText}>No expenses logged yet</Text>
        ) : (
          <>
            <Text style={styles.hint}>Long press an expense to delete</Text>

            {/* Reverse so newest expenses show first.
                [...trip.expenses] is a copy so we don't mutate the original. */}
            {[...trip.expenses].reverse().map(exp => {
              const cat = categories.find(c => c.id === exp.categoryId);
              return (
                <TouchableOpacity
                  key={exp.id}
                  style={styles.expenseCard}
                  onLongPress={() => handleDeleteExpense(exp.id, cat?.name ?? 'this')}
                  delayLongPress={400}
                  activeOpacity={0.7}
                >
                  <View style={styles.expenseLeft}>
                    <View style={styles.iconBox}>
                      <Ionicons name={cat?.icon ?? 'cash'} size={20} color="#7c3aed" />
                    </View>
                    <View>
                      <Text style={styles.expenseName}>{cat?.name}</Text>
                      {/* Conditionally render the note only if it exists */}
                      {exp.note && <Text style={styles.expenseNote}>{exp.note}</Text>}
                    </View>
                  </View>
                  <Text style={styles.expenseAmount}>${exp.amount.toFixed(0)}</Text>
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* ─────────────────────────────────────────────────────────
          ADD EXPENSE MODAL
          A native modal that slides up. Visible when modalOpen=true.
      ───────────────────────────────────────────────────────── */}
      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Expense</Text>
            <View style={{ width: 60 }} />
          </View>

          <View style={styles.modalForm}>
            <Text style={styles.label}>Category</Text>

            {/* Category chips — selecting one updates selectedCategory state.
                Active chip gets a different style. */}
            <View style={styles.categoryRow}>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    selectedCategory === cat.id && styles.categoryChipActive,
                  ]}
                  onPress={() => setSelectedCategory(cat.id)}
                >
                  <Ionicons
                    name={cat.icon}
                    size={18}
                    color={selectedCategory === cat.id ? '#fff' : '#7c3aed'}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      selectedCategory === cat.id && { color: '#fff' },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Amount ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="50"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"  // shows numeric keyboard on phones
              value={amount}
              onChangeText={setAmount}
            />

            <Text style={styles.label}>Note (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Uber to venue"
              placeholderTextColor="#94a3b8"
              value={note}
              onChangeText={setNote}
            />

            <TouchableOpacity style={styles.createButton} onPress={handleAddExpense}>
              <Text style={styles.createButtonText}>Add Expense</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ─────────────────────────────────────────────────────────
          EDIT BUDGET MODAL
          Same pattern as the expense modal but simpler — one input.
      ───────────────────────────────────────────────────────── */}
      <Modal visible={budgetModalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setBudgetModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            {/* Title changes depending on if budget exists */}
            <Text style={styles.modalTitle}>{budget > 0 ? 'Edit Budget' : 'Set Budget'}</Text>
            <View style={{ width: 60 }} />
          </View>

          <View style={styles.modalForm}>
            <Text style={styles.label}>Total Budget ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="1500"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={budgetInput}
              onChangeText={setBudgetInput}
              autoFocus  // immediately focuses the input when modal opens
            />

            <TouchableOpacity style={styles.createButton} onPress={handleSaveBudget}>
              <Text style={styles.createButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────
// All the styling lives here. Each style is just a JS object.
// Used via style={styles.foo} or merged with style={[styles.foo, styles.bar]}.
// ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  safeArea: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    marginTop: 8,
  },
  backButton: {
    width: 40,
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  headerDates: {
    color: '#fff',
    fontSize: 13,
    opacity: 0.85,
    textAlign: 'center',
    marginTop: 2,
  },
  budgetCard: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    gap: 6,
  },
  budgetTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  budgetLabel: { color: '#fff', fontSize: 13, opacity: 0.9 },
  budgetAmount: { color: '#fff', fontSize: 32, fontWeight: 'bold' },
  progressBg: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: { height: 8, backgroundColor: '#fff', borderRadius: 4 },
  budgetSub: { color: '#fff', fontSize: 12, opacity: 0.85, marginTop: 4 },
  content: { flex: 1 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  hint: { fontSize: 11, color: '#94a3b8', marginBottom: 8 },
  expenseCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  expenseLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f3e8ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  expenseName: { fontSize: 15, color: '#1e293b', fontWeight: '500' },
  expenseNote: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  expenseAmount: { fontSize: 16, color: '#1e293b', fontWeight: '600' },
  emptyText: { color: '#94a3b8', textAlign: 'center', paddingVertical: 20 },
  addButton: {
    backgroundColor: '#7c3aed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  addButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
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
  modalForm: { padding: 20, gap: 4 },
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
  categoryRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    backgroundColor: '#fff',
  },
  categoryChipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  categoryChipText: { color: '#7c3aed', fontWeight: '600', fontSize: 13 },
  createButton: {
    backgroundColor: '#7c3aed',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});