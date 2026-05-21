import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Platform, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTrips } from '../../context/TripContext';

const iconOptions = ['pricetag', 'beer', 'fast-food', 'bed', 'shirt', 'gift', 'pulse', 'cash', 'cart', 'sparkles'];

export default function TripDetail() {
  const { id } = useLocalSearchParams();
  const {
    getTrip,
    addExpense,
    deleteExpense,
    updateBudget,
    updateTrip,
    addCategory,
    deleteCategory,
  } = useTrips();

  const trip = getTrip(id as string);

  // Add expense modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  // Edit budget modal state
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // Edit dates modal state
  const [datesModalOpen, setDatesModalOpen] = useState(false);
  const [editStartDate, setEditStartDate] = useState<Date | null>(null);
  const [editEndDate, setEditEndDate] = useState<Date | null>(null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // Add category modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('pricetag');

  if (!trip) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={{ padding: 20 }}>Trip not found</Text>
      </SafeAreaView>
    );
  }

  const categories = trip.categories ?? [];

  const budget = trip.totalBudget ?? 0;
  const spent = trip.expenses.reduce((sum, e) => sum + e.amount, 0);
  const remaining = budget - spent;
  const percent = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

  const formatDateRange = (start?: string, end?: string) => {
    if (!start || !end) return null;
    const s = new Date(start);
    const e = new Date(end);
    return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${e.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  const dateRange = formatDateRange(trip.startDate, trip.endDate);

  const totalsByCategory = categories.map(cat => ({
    ...cat,
    total: trip.expenses
      .filter(e => e.categoryId === cat.id)
      .reduce((sum, e) => sum + e.amount, 0),
  }));

  const handleAddExpense = async () => {
    if (!selectedCategory || !amount.trim()) return;
    await addExpense(trip.id, {
      categoryId: selectedCategory,
      amount: parseFloat(amount) || 0,
      note: note.trim() || undefined,
    });
    setAmount('');
    setNote('');
    setSelectedCategory(null);
    setModalOpen(false);
  };

  const handleOpenBudgetModal = () => {
    setBudgetInput(budget > 0 ? budget.toString() : '');
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async () => {
    const value = parseFloat(budgetInput);
    if (isNaN(value) || value < 0) return;
    await updateBudget(trip.id, value);
    setBudgetModalOpen(false);
  };

  const handleOpenDatesModal = () => {
    setEditStartDate(trip.startDate ? new Date(trip.startDate) : null);
    setEditEndDate(trip.endDate ? new Date(trip.endDate) : null);
    setDatesModalOpen(true);
  };

  const handleSaveDates = async () => {
    await updateTrip(trip.id, {
      startDate: editStartDate ? editStartDate.toISOString() : undefined,
      endDate: editEndDate ? editEndDate.toISOString() : undefined,
    });
    setDatesModalOpen(false);
  };

  const handleDeleteExpense = (expenseId: string, expenseName: string) => {
  console.log('handleDeleteExpense called for:', expenseId);
  Alert.alert(
    'Delete Expense',
    `Delete this ${expenseName} expense?`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          console.log('Delete confirmed, calling deleteExpense');
          deleteExpense(trip.id, expenseId);
        },
      },
    ]
  );
};

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    await addCategory(trip.id, {
      name: newCategoryName.trim(),
      icon: newCategoryIcon,
    });
    setNewCategoryName('');
    setNewCategoryIcon('pricetag');
    setCategoryModalOpen(false);
  };

  const handleDeleteCategory = (categoryId: string, categoryName: string) => {
    Alert.alert(
      'Delete Category',
      `Delete "${categoryName}"? This will also remove all expenses in this category.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteCategory(trip.id, categoryId),
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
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
              <TouchableOpacity onPress={handleOpenDatesModal}>
                <Text style={styles.headerDates}>
                  {dateRange ?? 'Tap to set dates'}
                </Text>
              </TouchableOpacity>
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

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.sectionTitle}>Categories</Text>
        <Text style={styles.hint}>Long press a category to delete</Text>

        {totalsByCategory.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={styles.expenseCard}
            onLongPress={() => handleDeleteCategory(cat.id, cat.name)}
            delayLongPress={500}
            activeOpacity={0.7}
          >
            <View style={styles.expenseLeft}>
              <View style={styles.iconBox}>
                <Ionicons name={cat.icon as any} size={20} color="#7c3aed" />
              </View>
              <Text style={styles.expenseName}>{cat.name}</Text>
            </View>
            <Text style={styles.expenseAmount}>${cat.total.toFixed(0)}</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity style={styles.addCategoryButton} onPress={() => setCategoryModalOpen(true)}>
          <Ionicons name="add" size={18} color="#7c3aed" />
          <Text style={styles.addCategoryText}>Add Category</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.addButton} onPress={() => setModalOpen(true)}>
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={styles.addButtonText}>Add Expense</Text>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Recent Expenses</Text>
        {trip.expenses.length === 0 ? (
          <Text style={styles.emptyText}>No expenses logged yet</Text>
        ) : (
          <>
            <Text style={styles.hint}>Long press an expense to delete</Text>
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
                      <Ionicons name={(cat?.icon ?? 'cash') as any} size={20} color="#7c3aed" />
                    </View>
                    <View>
                      <Text style={styles.expenseName}>{cat?.name ?? 'Uncategorized'}</Text>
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

      {/* Add Expense Modal */}
      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Expense</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalForm}>
            <Text style={styles.label}>Category</Text>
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
                    name={cat.icon as any}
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
              keyboardType="numeric"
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
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Edit Budget Modal */}
      <Modal visible={budgetModalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setBudgetModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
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
              autoFocus
            />

            <TouchableOpacity style={styles.createButton} onPress={handleSaveBudget}>
              <Text style={styles.createButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Edit Dates Modal */}
      <Modal visible={datesModalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setDatesModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Edit Dates</Text>
            <TouchableOpacity onPress={handleSaveDates}>
              <Text style={styles.cancel}>Save</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalForm}>
            <Text style={styles.label}>Start Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => {
                setShowEndPicker(false);
                setShowStartPicker(true);
              }}
            >
              <Ionicons name="calendar-outline" size={20} color="#7c3aed" />
              <Text style={[styles.dateText, !editStartDate && styles.dateTextEmpty]}>
                {editStartDate
                  ? editStartDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Select date'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.label}>End Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => {
                setShowStartPicker(false);
                setShowEndPicker(true);
              }}
            >
              <Ionicons name="calendar-outline" size={20} color="#7c3aed" />
              <Text style={[styles.dateText, !editEndDate && styles.dateTextEmpty]}>
                {editEndDate
                  ? editEndDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Select date'}
              </Text>
            </TouchableOpacity>
          </View>

          {showStartPicker && (
            <View style={styles.pickerOverlay}>
              <View style={styles.pickerHeader}>
                <TouchableOpacity onPress={() => setShowStartPicker(false)}>
                  <Text style={styles.pickerDone}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={editStartDate ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selected) => {
                  if (selected) setEditStartDate(selected);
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
                value={editEndDate ?? editStartDate ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                minimumDate={editStartDate ?? undefined}
                onChange={(event, selected) => {
                  if (selected) setEditEndDate(selected);
                }}
              />
            </View>
          )}
        </SafeAreaView>
      </Modal>

      {/* Add Category Modal */}
      <Modal visible={categoryModalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCategoryModalOpen(false)}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>New Category</Text>
            <View style={{ width: 60 }} />
          </View>

          <View style={styles.modalForm}>
            <Text style={styles.label}>Category Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Merch, Drinks, Lodging..."
              placeholderTextColor="#94a3b8"
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              autoFocus
            />

            <Text style={styles.label}>Icon</Text>
            <View style={styles.iconPicker}>
              {iconOptions.map(icon => (
                <TouchableOpacity
                  key={icon}
                  style={[styles.iconOption, newCategoryIcon === icon && styles.iconOptionActive]}
                  onPress={() => setNewCategoryIcon(icon)}
                >
                  <Ionicons
                    name={icon as any}
                    size={22}
                    color={newCategoryIcon === icon ? '#fff' : '#7c3aed'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.createButton} onPress={handleAddCategory}>
              <Text style={styles.createButtonText}>Create Category</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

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
    marginBottom: 8,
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
  addCategoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    marginBottom: 12,
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    borderStyle: 'dashed',
  },
  addCategoryText: {
    color: '#7c3aed',
    fontSize: 14,
    fontWeight: '600',
  },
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
  iconPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  iconOption: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  iconOptionActive: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  createButton: {
    backgroundColor: '#7c3aed',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  dateButton: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  dateText: { fontSize: 16, color: '#1e293b' },
  dateTextEmpty: { color: '#94a3b8' },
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