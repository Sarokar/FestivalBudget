import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Platform, Share, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTrips, TripMember } from '../../context/TripContext';
import { useAuth } from '../../context/AuthContext';

const iconOptions = ['pricetag', 'beer', 'fast-food', 'bed', 'shirt', 'gift', 'pulse', 'cash', 'cart', 'sparkles'];

export default function TripDetail() {
  const { user } = useAuth(); 

  // In the add-expense modal state section:
  const [paidBy, setPaidBy] = useState<string>('');
  const [splits, setSplits] = useState<Record<string, string>>({});  // userId -> amount string
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);

  const { id } = useLocalSearchParams();
  const {
    getTrip,
    addExpense,
    deleteExpense,
    updateBudget,
    updateTrip,
    addCategory,
    deleteCategory,
    getTripMembers,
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

  // Members state
  const [members, setMembers] = useState<TripMember[]>([]);

  // When opening the modal, default payer to current user and reset splits
const openExpenseModal = () => {
  setPaidBy(user?.id ?? '');
  setSplits({});
  setSelectedCategory(null);
  setAmount('');
  setNote('');
  setModalOpen(true);
};

// Split the entered amount equally among all members
const handleSplitEqually = () => {
  const total = parseFloat(amount);
  if (isNaN(total) || total <= 0 || members.length === 0) return;

  const share = total / members.length;
  const newSplits: Record<string, string> = {};
  members.forEach((m, i) => {
    // give any rounding remainder to the first person
    if (i === 0) {
      const others = share * (members.length - 1);
      newSplits[m.userId] = (total - Math.round(others * 100) / 100).toFixed(2);
    } else {
      newSplits[m.userId] = share.toFixed(2);
    }
  });
  setSplits(newSplits);
};

// Sum of all assigned splits
const assignedTotal = Object.values(splits).reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
const expenseTotal = parseFloat(amount) || 0;
const isBalanced = Math.abs(assignedTotal - expenseTotal) < 0.01 && expenseTotal > 0;

const memberName = (m: TripMember) =>
  m.firstName && m.lastName ? `${m.firstName} ${m.lastName}` : m.email;

  useEffect(() => {
    if (trip) {
      getTripMembers(trip.id).then(setMembers);
    }
  }, [trip?.id]);

  if (!trip) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={{ padding: 20 }}>Trip not found</Text>
      </SafeAreaView>
    );
  }

  const categories = trip.categories ?? [];
  const realExpenses = trip.expenses.filter(e => !e.isSettlement);
const settlements = trip.expenses.filter(e => e.isSettlement);

const budget = trip.totalBudget ?? 0;
const spent = realExpenses.reduce((sum, e) => sum + e.amount, 0);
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
  total: realExpenses
    .filter(e => e.categoryId === cat.id)
    .reduce((sum, e) => sum + e.amount, 0),
}));

  // Compute who owes whom for this trip
  const computeDebts = () => {
  // 1. Net balance per user: (what they paid) - (what they owe via splits)
  const net: Record<string, number> = {};

  trip.expenses.forEach(exp => {
    // they paid the full amount → credit
    net[exp.paidByUserId] = (net[exp.paidByUserId] ?? 0) + exp.amount;
    // each person's split → debit
    exp.splits.forEach(s => {
      net[s.userId] = (net[s.userId] ?? 0) - s.amount;
    });
  });

  // 2. Separate into creditors (owed money, net > 0) and debtors (owe money, net < 0)
  const creditors: { userId: string; amount: number }[] = [];
  const debtors: { userId: string; amount: number }[] = [];

  Object.entries(net).forEach(([userId, amount]) => {
    if (amount > 0.01) creditors.push({ userId, amount });
    else if (amount < -0.01) debtors.push({ userId, amount: -amount }); // store as positive
  });

  // 3. Greedily match largest debtor to largest creditor
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const debts: { from: string; to: string; amount: number }[] = [];
  let i = 0, j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settled = Math.min(debtor.amount, creditor.amount);

    debts.push({ from: debtor.userId, to: creditor.userId, amount: settled });

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount < 0.01) i++;
    if (creditor.amount < 0.01) j++;
  }

  return debts;
};

const debts = computeDebts();

// Helper to turn a userId into a display name
const nameForUser = (userId: string) => {
  const m = members.find(mem => mem.userId === userId);
  if (!m) return 'Someone';
  if (m.userId === user?.id) return 'You';
  return m.firstName ?? m.email;
};

  const handleAddExpense = async () => {
  if (!selectedCategory || !amount.trim()) {
    Alert.alert('Missing info', 'Please select a category and enter an amount.');
    return;
  }
  if (!paidBy) {
    Alert.alert('Missing info', 'Please select who paid.');
    return;
  }
  if (!isBalanced) {
    Alert.alert('Splits don\'t add up', `Assigned $${assignedTotal.toFixed(2)} of $${expenseTotal.toFixed(2)}. They must match.`);
    return;
  }

  const splitsArray = Object.entries(splits)
    .map(([userId, amt]) => ({ userId, amount: parseFloat(amt) || 0 }))
    .filter(s => s.amount > 0);

  await addExpense(trip.id, {
    categoryId: selectedCategory,
    amount: expenseTotal,
    note: note.trim() || undefined,
    paidByUserId: paidBy,
    splits: splitsArray,
  });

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

  const handleSettleDebt = (fromUserId: string, toUserId: string, amount: number) => {
  const fromName = nameForUser(fromUserId);
  const toName = nameForUser(toUserId);
  Alert.alert(
    'Settle Up',
    `Mark ${fromName} paying ${toName} $${amount.toFixed(2)}?`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Settle',
        onPress: async () => {
          await addExpense(trip.id, {
            categoryId: null,
            amount,
            note: `Settlement: ${fromName} → ${toName}`,
            paidByUserId: fromUserId,
            splits: [{ userId: toUserId, amount }],
            isSettlement: true,
          });
        },
      },
    ]
  );
};

const handleUnsettle = (settlementId: string) => {
  Alert.alert(
    'Undo Settlement',
    'Move this back to active balances?',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Undo',
        style: 'destructive',
        onPress: () => deleteExpense(trip.id, settlementId),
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

  const handleShareInvite = async () => {
    try {
      await Share.share({
        message: `Join my Festival Budget trip "${trip.name}"!\n\nUse invite code: ${trip.inviteCode}`,
      });
    } catch (e) {
      // user cancelled, no-op
    }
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
        {/* === INVITE & MEMBERS SECTION === */}
        <Text style={styles.sectionTitle}>Trip Members</Text>

        <TouchableOpacity style={styles.inviteCard} onPress={handleShareInvite} activeOpacity={0.85}>
          <View style={styles.inviteLeft}>
            <Ionicons name="share-social" size={20} color="#7c3aed" />
            <View>
              <Text style={styles.inviteLabel}>Invite friends</Text>
              <Text style={styles.inviteCode}>{trip.inviteCode}</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
        </TouchableOpacity>

        {members.map(m => (
          <View key={m.userId} style={styles.memberCard}>
            <View style={styles.memberLeft}>
              <View style={styles.memberAvatar}>
                <Ionicons name="person" size={18} color="#7c3aed" />
              </View>
              <Text style={styles.memberEmail} numberOfLines={1}>
                {m.firstName && m.lastName 
                  ? `${m.firstName} ${m.lastName}` 
                  : m.email}
              </Text>
            </View>
            <Text style={[styles.memberRole, m.role === 'owner' && { color: '#7c3aed' }]}>
              {m.role === 'owner' ? 'Owner' : 'Member'}
            </Text>
          </View>
        ))}

       {/* === BALANCES SECTION === */}
{(debts.length > 0 || settlements.length > 0) && (
  <>
    {debts.length > 0 && (
      <>
        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Active Balances</Text>
        <Text style={styles.hint}>Tap to settle up</Text>
        {debts.map((d, idx) => (
          <TouchableOpacity
            key={idx}
            style={styles.debtCard}
            onPress={() => handleSettleDebt(d.from, d.to, d.amount)}
            activeOpacity={0.7}
          >
            <View style={styles.debtLeft}>
              <Text style={styles.debtFrom}>{nameForUser(d.from)}</Text>
              <Ionicons name="arrow-forward" size={16} color="#94a3b8" style={{ marginHorizontal: 8 }} />
              <Text style={styles.debtTo}>{nameForUser(d.to)}</Text>
            </View>
            <Text style={styles.debtAmount}>${d.amount.toFixed(2)}</Text>
          </TouchableOpacity>
        ))}
      </>
    )}

    {settlements.length > 0 && (
      <>
        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Settled</Text>
        <Text style={styles.hint}>Tap to undo</Text>
        {[...settlements].reverse().map(s => {
          const recipient = s.splits[0]?.userId;
          if (!recipient) return null;
          return (
            <TouchableOpacity
              key={s.id}
              style={styles.settledCard}
              onPress={() => handleUnsettle(s.id)}
              activeOpacity={0.7}
            >
              <View style={styles.debtLeft}>
                <Text style={styles.settledName}>{nameForUser(s.paidByUserId)}</Text>
                <Ionicons name="arrow-forward" size={16} color="#cbd5e1" style={{ marginHorizontal: 8 }} />
                <Text style={styles.settledName}>{nameForUser(recipient)}</Text>
              </View>
              <View style={styles.settledRight}>
                <Text style={styles.settledAmount}>${Number(s.amount).toFixed(2)}</Text>
                <Ionicons name="checkmark-circle" size={18} color="#10b981" />
              </View>
            </TouchableOpacity>
          );
        })}
      </>
    )}
  </>
)}

        {/* === CATEGORIES SECTION === */}
        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Categories</Text>
        <Text style={styles.hint}>Long press a category to delete</Text>

        {totalsByCategory.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={styles.expenseCard}
            onLongPress={() => handleDeleteCategory(cat.id, cat.name)}
            onPress={openExpenseModal}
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

        <TouchableOpacity style={styles.addButton} onPress={openExpenseModal}>
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={styles.addButtonText}>Add Expense</Text>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Recent Expenses</Text>
        {trip.expenses.length === 0 ? (
          <Text style={styles.emptyText}>No expenses logged yet</Text>
        ) : (
          <>
            <Text style={styles.hint}>Long press an expense to delete</Text>
            {[...realExpenses].reverse().map(exp => {
  const cat = categories.find(c => c.id === exp.categoryId);
  const isExpanded = expandedExpenseId === exp.id;
  return (
    <View key={exp.id}>
      <TouchableOpacity
        style={styles.expenseCard}
        onPress={() => setExpandedExpenseId(isExpanded ? null : exp.id)}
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
            <Text style={styles.expensePaidBy}>Paid by {nameForUser(exp.paidByUserId)}</Text>
          </View>
        </View>
        <View style={styles.expenseRight}>
          <Text style={styles.expenseAmount}>${exp.amount.toFixed(0)}</Text>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color="#94a3b8"
          />
        </View>
      </TouchableOpacity>

      {isExpanded && (
        <View style={styles.splitDetail}>
          <Text style={styles.splitDetailTitle}>Split breakdown</Text>
          {exp.splits.map(s => (
            <View key={s.userId} style={styles.splitDetailRow}>
              <Text style={styles.splitDetailName}>{nameForUser(s.userId)}</Text>
              <Text style={styles.splitDetailAmount}>${s.amount.toFixed(2)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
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

            {/* Who paid */}
            <Text style={styles.label}>Paid by</Text>
            <View style={styles.categoryRow}>
              {members.map(m => (
                <TouchableOpacity
                  key={m.userId}
                  style={[styles.categoryChip, paidBy === m.userId && styles.categoryChipActive]}
                  onPress={() => setPaidBy(m.userId)}
                >
                  <Text style={[styles.categoryChipText, paidBy === m.userId && { color: '#fff' }]}>
                    {memberName(m)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Split assignment */}
            <View style={styles.splitHeader}>
              <Text style={styles.label}>Split</Text>
              <TouchableOpacity onPress={handleSplitEqually}>
                <Text style={styles.splitEquallyText}>Split equally</Text>
              </TouchableOpacity>
            </View>

            {members.map(m => (
              <View key={m.userId} style={styles.splitRow}>
                <Text style={styles.splitName} numberOfLines={1}>{memberName(m)}</Text>
                <View style={styles.splitInputWrap}>
                  <Text style={styles.splitDollar}>$</Text>
                  <TextInput
                    style={styles.splitInput}
                    placeholder="0"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                    value={splits[m.userId] ?? ''}
                    onChangeText={(val) => setSplits(prev => ({ ...prev, [m.userId]: val }))}
                  />
                </View>
              </View>
            ))}

            <View style={styles.splitTotalRow}>
              <Text style={[styles.splitTotalText, isBalanced ? styles.balanced : styles.unbalanced]}>
                ${assignedTotal.toFixed(2)} of ${expenseTotal.toFixed(2)} assigned {isBalanced ? '✓' : ''}
              </Text>
            </View>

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
  inviteCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    borderStyle: 'dashed',
  },
  inviteLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inviteLabel: { fontSize: 12, color: '#64748b' },
  inviteCode: {
    fontSize: 18,
    fontWeight: '700',
    color: '#7c3aed',
    letterSpacing: 3,
    marginTop: 2,
  },
  memberCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  memberLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  memberAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3e8ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberEmail: { fontSize: 14, color: '#1e293b', flex: 1 },
  memberRole: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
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
  splitHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginTop: 12,
  },
  splitEquallyText: {
    color: '#7c3aed',
    fontSize: 13,
    fontWeight: '600',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  splitName: { fontSize: 15, color: '#1e293b', flex: 1 },
  splitInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    width: 100,
  },
  splitDollar: { fontSize: 15, color: '#94a3b8' },
  splitInput: {
    flex: 1,
    padding: 10,
    fontSize: 15,
    color: '#1e293b',
    textAlign: 'right',
  },
  splitTotalRow: { marginTop: 8, alignItems: 'flex-end' },
  splitTotalText: { fontSize: 13, fontWeight: '600' },
  balanced: { color: '#10b981' },
  unbalanced: { color: '#ef4444' },
  debtCard: {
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
  debtLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  debtFrom: { fontSize: 15, color: '#ef4444', fontWeight: '600' },
  debtTo: { fontSize: 15, color: '#10b981', fontWeight: '600' },
  debtAmount: { fontSize: 16, color: '#1e293b', fontWeight: '700' },
  expenseRight: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
},
expensePaidBy: {
  fontSize: 11,
  color: '#7c3aed',
  marginTop: 2,
},
splitDetail: {
  backgroundColor: '#faf5ff',
  borderRadius: 12,
  padding: 14,
  marginTop: -4,
  marginBottom: 8,
  borderWidth: 1,
  borderColor: '#f3e8ff',
},
splitDetailTitle: {
  fontSize: 11,
  fontWeight: '700',
  color: '#7c3aed',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
  marginBottom: 8,
},
splitDetailRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  paddingVertical: 4,
},
splitDetailName: { fontSize: 14, color: '#1e293b' },
splitDetailAmount: { fontSize: 14, color: '#475569', fontWeight: '600' },
settledCard: {
  backgroundColor: '#f8fafc',
  borderRadius: 12,
  padding: 14,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 8,
  borderWidth: 1,
  borderColor: '#e2e8f0',
},
settledName: {
  fontSize: 15,
  color: '#94a3b8',
  fontWeight: '500',
  textDecorationLine: 'line-through',
},
settledRight: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
},
settledAmount: {
  fontSize: 15,
  color: '#94a3b8',
  fontWeight: '600',
  textDecorationLine: 'line-through',
},
});