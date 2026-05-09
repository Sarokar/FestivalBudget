import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Expense = {
  id: string;
  categoryId: string;
  amount: number;
  note?: string;
  createdAt: string;
};

export type Trip = {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  totalBudget?: number;
  expenses: Expense[];
};

type TripContextType = {
  trips: Trip[];
  addTrip: (trip: Omit<Trip, 'id' | 'expenses'>) => string;
  getTrip: (id: string) => Trip | undefined;
  updateTrip: (tripId: string, updates: Partial<Omit<Trip, 'id' | 'expenses'>>) => void;
  deleteTrip: (tripId: string) => void;
  addExpense: (tripId: string, expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  deleteExpense: (tripId: string, expenseId: string) => void;
  updateBudget: (tripId: string, totalBudget: number) => void;
};

const TripContext = createContext<TripContextType | null>(null);

export function TripProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem('trips');
        if (stored) setTrips(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to load trips', e);
      }
      setLoaded(true);
    };
    load();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem('trips', JSON.stringify(trips)).catch(e =>
      console.error('Failed to save trips', e)
    );
  }, [trips, loaded]);

  const addTrip = (trip: Omit<Trip, 'id' | 'expenses'>) => {
    const id = Date.now().toString();
    const newTrip: Trip = { ...trip, id, expenses: [] };
    setTrips(prev => [...prev, newTrip]);
    return id;
  };

  const getTrip = (id: string) => trips.find(t => t.id === id);

  const updateTrip = (tripId: string, updates: Partial<Omit<Trip, 'id' | 'expenses'>>) => {
    setTrips(prev =>
      prev.map(trip => (trip.id === tripId ? { ...trip, ...updates } : trip))
    );
  };

  const deleteTrip = (tripId: string) => {
    setTrips(prev => prev.filter(trip => trip.id !== tripId));
  };

  const addExpense = (tripId: string, expense: Omit<Expense, 'id' | 'createdAt'>) => {
    setTrips(prev =>
      prev.map(trip =>
        trip.id === tripId
          ? {
              ...trip,
              expenses: [
                ...trip.expenses,
                {
                  ...expense,
                  id: Date.now().toString(),
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : trip
      )
    );
  };

  const deleteExpense = (tripId: string, expenseId: string) => {
    setTrips(prev =>
      prev.map(trip =>
        trip.id === tripId
          ? { ...trip, expenses: trip.expenses.filter(e => e.id !== expenseId) }
          : trip
      )
    );
  };

  const updateBudget = (tripId: string, totalBudget: number) => {
    setTrips(prev =>
      prev.map(trip => (trip.id === tripId ? { ...trip, totalBudget } : trip))
    );
  };

  return (
    <TripContext.Provider
      value={{
        trips,
        addTrip,
        getTrip,
        updateTrip,
        deleteTrip,
        addExpense,
        deleteExpense,
        updateBudget,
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