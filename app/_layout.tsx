import { Stack } from 'expo-router';
import { TripProvider } from '../context/TripContext';

export default function RootLayout() {
  return (
    <TripProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="new-trip" options={{ presentation: 'modal' }} />
        <Stack.Screen name="trip/[id]" />
      </Stack>
    </TripProvider>
  );
}