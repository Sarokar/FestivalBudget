import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export type ExpenseSplit = {
  userId: string;
  amount: number;
};

export type Expense = {
  id: string;
  categoryId: string | null;
  amount: number;
  note?: string;
  createdAt: string;
  paidByUserId: string;
  splits: ExpenseSplit[];
  isSettlement: boolean;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
};

export type Trip = {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  totalBudget?: number;
  ownerId: string;
  inviteCode: string;
  expenses: Expense[];
  categories: Category[];
};

export type TripMember = {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'owner' | 'member';
  joinedAt: string;
};



type TripContextType = {
  trips: Trip[];
  loading: boolean;
  refresh: () => Promise<void>;
  addTrip: (input: { name: string; startDate?: string; endDate?: string; totalBudget?: number }) => Promise<string | null>;
  getTrip: (id: string) => Trip | undefined;
  updateTrip: (tripId: string, updates: { name?: string; startDate?: string; endDate?: string; totalBudget?: number }) => Promise<void>;
  deleteTrip: (tripId: string) => Promise<void>;
  addExpense: (tripId: string, expense: {
  categoryId: string | null;
  amount: number;
  note?: string;
  paidByUserId: string;
  splits: { userId: string; amount: number }[];
}) => Promise<void>;
  deleteExpense: (tripId: string, expenseId: string) => Promise<void>;
  updateBudget: (tripId: string, totalBudget: number) => Promise<void>;
  addCategory: (tripId: string, category: { name: string; icon: string }) => Promise<void>;
  deleteCategory: (tripId: string, categoryId: string) => Promise<void>;
  joinTrip: (inviteCode: string) => Promise<{ trip: Trip | null; error: string | null }>;
  getTripMembers: (tripId: string) => Promise<TripMember[]>;
};

const TripContext = createContext<TripContextType | null>(null);

type DbTrip = {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  total_budget: number | null;
  owner_id: string;
  invite_code: string;
};

type DbCategory = {
  id: string;
  trip_id: string;
  name: string;
  icon: string;
};

type DbExpense = {
  id: string;
  trip_id: string;
  category_id: string | null;
  paid_by_user_id: string;
  amount: number;
  note: string | null;
  created_at: string;
  is_settlement: boolean;
};

type DbExpenseSplit = {
  id: string;
  expense_id: string;
  user_id: string;
  amount: number;
};

function mapTrip(t: DbTrip, categories: Category[], expenses: Expense[]): Trip {
  return {
    id: t.id,
    name: t.name,
    startDate: t.start_date ?? undefined,
    endDate: t.end_date ?? undefined,
    totalBudget: t.total_budget ?? undefined,
    ownerId: t.owner_id,
    inviteCode: t.invite_code,
    categories,
    expenses,
  };
}

function mapCategory(c: DbCategory): Category {
  return { id: c.id, name: c.name, icon: c.icon };
}

function mapExpense(e: DbExpense, splits: ExpenseSplit[]): Expense {
  return {
    id: e.id,
    categoryId: e.category_id,
    paidByUserId: e.paid_by_user_id,
    amount: Number(e.amount),
    note: e.note ?? undefined,
    createdAt: e.created_at,
    splits,
    isSettlement: e.is_settlement,
  };
}

export function TripProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    console.log('refresh called, session user:', session?.user?.id);

    if (!session) {
      setTrips([]);
      return;
    }

    setLoading(true);
    try {
      const [tripsResult, catsResult, expsResult, splitsResult] = await Promise.all([
        supabase.rpc('get_my_trips'),
        supabase.rpc('get_my_categories'),
        supabase.rpc('get_my_expenses'),
        supabase.rpc('get_my_expense_splits'),
      ]);

      // console.log('trips result:', tripsResult.error ?? `${tripsResult.data?.length ?? 0} trips`);

      if (tripsResult.error) throw tripsResult.error;
      if (catsResult.error) throw catsResult.error;
      if (expsResult.error) throw expsResult.error;
      if (splitsResult.error) throw splitsResult.error;

      const dbTrips = (tripsResult.data ?? []) as DbTrip[];
      const dbCats = (catsResult.data ?? []) as DbCategory[];
      const dbExps = (expsResult.data ?? []) as DbExpense[];
      const dbSplits = (splitsResult.data ?? []) as DbExpenseSplit[];

      const mapped: Trip[] = dbTrips.map(t =>
      mapTrip(
        t,
        dbCats.filter(c => c.trip_id === t.id).map(mapCategory),
        dbExps
          .filter(e => e.trip_id === t.id)
          .map(e =>
            mapExpense(
              e,
              dbSplits
                .filter(s => s.expense_id === e.id)
                .map(s => ({ userId: s.user_id, amount: Number(s.amount) }))
            )
          )
      )
    );

    setTrips(mapped);
    } catch (e) {
      console.error('Failed to load trips', e);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Real-time subscriptions — re-fetch when any trip-related table changes
useEffect(() => {
  if (!session) return;

  const channel = supabase
    .channel('trip-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, () => {
      console.log('[Realtime] trips changed');
      refresh();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => {
      console.log('[Realtime] expenses changed');
      refresh();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_splits' }, () => {
      console.log('[Realtime] expense_splits changed');
      refresh();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
      console.log('[Realtime] categories changed');
      refresh();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_members' }, () => {
      console.log('[Realtime] trip_members changed');
      refresh();
    })
    .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, refresh]);

  const addTrip = async (input: { name: string; startDate?: string; endDate?: string; totalBudget?: number }) => {
    if (!session) return null;

    const { data, error } = await supabase.rpc('create_trip', {
      trip_name: input.name,
      trip_start_date: input.startDate ? input.startDate.split('T')[0] : null,
      trip_end_date: input.endDate ? input.endDate.split('T')[0] : null,
      trip_total_budget: input.totalBudget ?? null,
    });

    if (error || !data) {
      console.error('Failed to add trip', error);
      return null;
    }

    await refresh();
    return (data as DbTrip).id;
  };

  const getTrip = (id: string) => trips.find(t => t.id === id);

  const updateTrip = async (tripId: string, updates: { name?: string; startDate?: string; endDate?: string; totalBudget?: number }) => {
    const { error } = await supabase.rpc('update_trip', {
      trip_id: tripId,
      trip_name: updates.name ?? null,
      trip_start_date: updates.startDate ? updates.startDate.split('T')[0] : null,
      trip_end_date: updates.endDate ? updates.endDate.split('T')[0] : null,
      trip_total_budget: updates.totalBudget ?? null,
    });
    if (error) {
      console.error('Failed to update trip', error);
      return;
    }

    setTrips(prev =>
      prev.map(trip => (trip.id === tripId ? { ...trip, ...updates } : trip))
    );
  };

  const deleteTrip = async (tripId: string) => {
    const { error } = await supabase.rpc('delete_trip', { trip_id: tripId });
    if (error) {
      console.error('Failed to delete trip', error);
      return;
    }
    setTrips(prev => prev.filter(t => t.id !== tripId));
  };

  const addExpense = async (
  tripId: string,
  expense: {
    categoryId: string | null;
    amount: number;
    note?: string;
    paidByUserId: string;
    splits: { userId: string; amount: number }[];
    isSettlement?: boolean;
    }
  ) => {
    if (!session) return;
    const { data, error } = await supabase.rpc('add_expense', {
      p_trip_id: tripId,
      p_category_id: expense.categoryId,
      p_amount: expense.amount,
      p_note: expense.note ?? null,
      p_paid_by: expense.paidByUserId,
      p_splits: expense.splits.map(s => ({ user_id: s.userId, amount: s.amount })),
      p_is_settlement: expense.isSettlement ?? false,
    });
    if (error || !data) {
      console.error('Failed to add expense', error);
      return;
    }
    await refresh();
  };

  const deleteExpense = async (tripId: string, expenseId: string) => {
    const { error } = await supabase.rpc('delete_expense', { p_expense_id: expenseId });
    console.log('delete_expense error:', JSON.stringify(error, null, 2));
    if (error) {
      console.error('Failed to delete expense', error);
      return;
    }
    setTrips(prev =>
      prev.map(trip =>
        trip.id === tripId
          ? { ...trip, expenses: trip.expenses.filter(e => e.id !== expenseId) }
          : trip
      )
    );
  };

  const updateBudget = async (tripId: string, totalBudget: number) => {
    await updateTrip(tripId, { totalBudget });
  };

  const addCategory = async (tripId: string, category: { name: string; icon: string }) => {
    const { data, error } = await supabase.rpc('add_category', {
      p_trip_id: tripId,
      p_name: category.name,
      p_icon: category.icon,
    });
    if (error || !data) {
      console.error('Failed to add category', error);
      return;
    }
    const newCategory = mapCategory(data as DbCategory);
    setTrips(prev =>
      prev.map(trip =>
        trip.id === tripId
          ? { ...trip, categories: [...trip.categories, newCategory] }
          : trip
      )
    );
  };

  const deleteCategory = async (tripId: string, categoryId: string) => {
    const { error } = await supabase.rpc('delete_category', { p_category_id: categoryId });
    if (error) {
      console.error('Failed to delete category', error);
      return;
    }
    setTrips(prev =>
      prev.map(trip =>
        trip.id === tripId
          ? {
              ...trip,
              categories: trip.categories.filter(c => c.id !== categoryId),
              expenses: trip.expenses.map(e =>
                e.categoryId === categoryId ? { ...e, categoryId: null } : e
              ),
            }
          : trip
      )
    );
  };

  const joinTrip = async (inviteCode: string): Promise<{ trip: Trip | null; error: string | null }> => {
    if (!session) return { trip: null, error: 'Not signed in' };

    const { data, error } = await supabase.rpc('join_trip', {
      invite_code_input: inviteCode.trim(),
    });

    if (error) {
      return { trip: null, error: error.message };
    }

    await refresh();
    const newTrip = mapTrip(data as DbTrip, [], []);
    return { trip: newTrip, error: null };
  };

  const getTripMembers = async (tripId: string): Promise<TripMember[]> => {
  const { data, error } = await supabase.rpc('get_trip_members', {
    p_trip_id: tripId,
  });

  if (error || !data) {
    console.error('Failed to fetch members', error);
    return [];
  }

  return (data as any[]).map(m => ({
    userId: m.user_id,
    email: m.email,
    firstName: m.first_name,
    lastName: m.last_name,
    role: m.role,
    joinedAt: m.joined_at,
  }));
};

  return (
    <TripContext.Provider
      value={{
        trips,
        loading,
        refresh,
        addTrip,
        getTrip,
        updateTrip,
        deleteTrip,
        addExpense,
        deleteExpense,
        updateBudget,
        addCategory,
        deleteCategory,
        joinTrip,
        getTripMembers,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}

export function useTrips() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrips must be used within TripProvider');
  return ctx;
}