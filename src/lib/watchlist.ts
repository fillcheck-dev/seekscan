import { useSyncExternalStore } from 'react'
import { createMMKV } from 'react-native-mmkv'

import type { Level } from './verdict'

export type WatchItem = {
  address: string
  symbol: string
  name: string
  addedAt: string
  addedPriceUsd: number | null
  verdict: Level
  headline: string
  /** The wallet that signed the entry (base58) and the Mobile Wallet Adapter signature over `message` (base64). */
  signer: string
  message: string
  signature: string
}

const storage = createMMKV({ id: 'seekscan-watchlist' })
const KEY = 'items.v1'
const listeners = new Set<() => void>()

function read(): WatchItem[] {
  const raw = storage.getString(KEY)
  if (!raw) return []
  try {
    return JSON.parse(raw) as WatchItem[]
  } catch {
    return []
  }
}

let snapshot = read()

function write(items: WatchItem[]) {
  snapshot = items
  storage.set(KEY, JSON.stringify(items))
  listeners.forEach((l) => l())
}

export function addWatch(item: WatchItem) {
  write([item, ...snapshot.filter((i) => i.address !== item.address)])
}

export function removeWatch(address: string) {
  write(snapshot.filter((i) => i.address !== address))
}

export function useWatchlist() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => snapshot,
  )
}

/** The exact text the user's wallet signs. Human-readable on purpose: the wallet shows it before approval. */
export function buildWatchMessage(
  t: { address: string; symbol: string; priceUsd: number | null },
  verdict: Level,
  at: Date,
) {
  return [
    'SeekScan watchlist entry',
    `Token: ${t.symbol} (${t.address})`,
    `Verdict: ${verdict.toUpperCase()}`,
    `Price when added: ${t.priceUsd === null ? 'n/a' : `$${t.priceUsd}`} (CoinGecko)`,
    `Time: ${at.toISOString()}`,
  ].join('\n')
}
