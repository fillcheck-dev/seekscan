import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'

export default function WatchlistLayout() {
  const { navigationHeaderOptions } = useTheme()
  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      <Stack.Screen name="index" options={{ title: 'Watchlist' }} />
    </Stack>
  )
}
