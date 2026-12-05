import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useState } from 'react'
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'

import { Attribution, LevelBadge, usdFmt } from './ui'
import { fetchPrices } from '@/lib/cg'
import { removeWatch, useWatchlist } from '@/lib/watchlist'

export function WatchlistFeatureEntry() {
  const items = useWatchlist()
  const [prices, setPrices] = useState<Record<string, number>>({})
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const key = items.map((i) => i.address).join(',')

  const refresh = useCallback(async () => {
    if (!key) return
    setRefreshing(true)
    setError(null)
    try {
      setPrices(await fetchPrices(key.split(',')))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not refresh prices.')
    } finally {
      setRefreshing(false)
    }
  }, [key])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-3 px-4 pb-10 pt-3"
      refreshControl={<RefreshControl onRefresh={() => void refresh()} refreshing={refreshing} />}
    >
      <Text className="text-2xl font-extrabold text-neutral-900 dark:text-white">Watchlist</Text>
      <Text className="text-sm text-neutral-600 dark:text-neutral-400">
        Tokens you scanned and signed. Prices are live from CoinGecko; pull down to refresh.
      </Text>
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      {items.length === 0 ? (
        <View className="items-center gap-2 rounded-2xl border border-dashed border-neutral-300 p-8 dark:border-neutral-700">
          <Ionicons color="#9CA3AF" name="eye-outline" size={36} />
          <Text className="text-center text-neutral-600 dark:text-neutral-400">
            Nothing here yet. Scan a token and tap “Sign & add to watchlist”.
          </Text>
        </View>
      ) : null}
      {items.map((w) => {
        const now = prices[w.address]
        const change = now !== undefined && w.addedPriceUsd ? ((now - w.addedPriceUsd) / w.addedPriceUsd) * 100 : null
        return (
          <View key={w.address} className="gap-2 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 text-lg font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                {w.symbol} <Text className="text-sm font-normal text-neutral-500">{w.name}</Text>
              </Text>
              <LevelBadge level={w.verdict} />
              <Pressable
                accessibilityLabel={`Remove ${w.symbol}`}
                accessibilityRole="button"
                onPress={() =>
                  Alert.alert('Remove from watchlist?', w.symbol, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => removeWatch(w.address) },
                  ])
                }
              >
                <Ionicons color="#9CA3AF" name="trash-outline" size={20} />
              </Pressable>
            </View>
            <View className="flex-row items-end gap-6">
              <View>
                <Text className="text-xs text-neutral-500">Now</Text>
                <Text className="text-base font-semibold text-neutral-900 dark:text-white">{usdFmt(now)}</Text>
              </View>
              <View>
                <Text className="text-xs text-neutral-500">When added</Text>
                <Text className="text-base text-neutral-700 dark:text-neutral-300">{usdFmt(w.addedPriceUsd)}</Text>
              </View>
              <View>
                <Text className="text-xs text-neutral-500">Change</Text>
                <Text
                  className="text-base font-semibold"
                  style={{ color: change === null ? '#6B7280' : change >= 0 ? '#16A34A' : '#DC2626' }}
                >
                  {change === null ? 'n/a' : `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`}
                </Text>
              </View>
            </View>
            <Text className="text-xs text-neutral-500">{w.headline}</Text>
            <Text className="text-xs text-neutral-500">
              Signed by {w.signer.slice(0, 4)}…{w.signer.slice(-4)} on {new Date(w.addedAt).toLocaleString()} · sig{' '}
              {w.signature.slice(0, 10)}…
            </Text>
          </View>
        )
      })}
      <Attribution />
    </ScrollView>
  )
}
