import Ionicons from '@expo/vector-icons/Ionicons'
import { getBase64Decoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native'

import { ScanFeatureCamera } from './scan-feature-camera'
import { Attribution, Btn, LevelBadge, LevelIcon, LEVEL_COLOR, usdFmt } from './ui'
import { CgError, extractMint, fetchSolUsd, fetchToken, type TokenSnapshot } from '@/lib/cg'
import { judge, type Verdict } from '@/lib/verdict'
import { addWatch, buildWatchMessage, useWatchlist } from '@/lib/watchlist'

// Well-known Solana mainnet mints, so a judge can try the app with one tap.
const EXAMPLES = [
  { label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'WIF', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
]

type Result = { token: TokenSnapshot; verdict: Verdict }

export function ScanFeatureEntry() {
  const wallet = useMobileWallet()
  const watch = useWatchlist()
  const [input, setInput] = useState('')
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [sol, setSol] = useState<{ usd: number; change24h: number | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    void fetchSolUsd().then(setSol)
  }, [])

  const scan = useCallback(async (raw: string) => {
    const mint = extractMint(raw)
    setSaved(null)
    if (!mint) {
      setError('That does not look like a Solana token address.')
      setResult(null)
      return
    }
    setInput(mint)
    setBusy(true)
    setError(null)
    try {
      const token = await fetchToken(mint)
      setResult({ token, verdict: judge(token) })
    } catch (e) {
      setResult(null)
      setError(e instanceof CgError ? e.message : 'Something went wrong while reading CoinGecko.')
    } finally {
      setBusy(false)
    }
  }, [])

  const alreadyWatching = result ? watch.some((w) => w.address === result.token.address) : false

  async function signAndSave() {
    if (!result) return
    setSaving(true)
    setError(null)
    try {
      let account = wallet.account
      if (!account) account = await wallet.connect()
      const at = new Date()
      const message = buildWatchMessage(result.token, result.verdict.level, at)
      const signed = await wallet.signMessages(new TextEncoder().encode(message))
      if (!signed) throw new Error('The wallet did not return a signature.')
      addWatch({
        address: result.token.address,
        symbol: result.token.symbol,
        name: result.token.name,
        addedAt: at.toISOString(),
        addedPriceUsd: result.token.priceUsd,
        verdict: result.verdict.level,
        headline: result.verdict.headline,
        signer: account.address,
        message,
        signature: getBase64Decoder().decode(signed),
      })
      setSaved(`Saved to your watchlist, signed by ${account.address.slice(0, 4)}…${account.address.slice(-4)}`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(/cancel/i.test(msg) ? 'Signing was cancelled in the wallet.' : `Could not sign: ${msg}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-4 px-4 pb-10 pt-3"
      keyboardShouldPersistTaps="handled"
    >
      <View className="gap-1">
        <Text className="text-2xl font-extrabold text-neutral-900 dark:text-white">Scan before you buy</Text>
        <Text className="text-sm text-neutral-600 dark:text-neutral-400">
          Point the camera at a token QR code or paste a mint. SeekScan reads liquidity, holders, authorities and pool
          age from CoinGecko and tells you in plain words if it looks safe.
        </Text>
        {sol ? (
          <Text className="pt-1 text-xs text-neutral-500 dark:text-neutral-400">
            SOL {usdFmt(sol.usd)}
            {sol.change24h !== null ? `  ${sol.change24h >= 0 ? '+' : ''}${sol.change24h.toFixed(1)}% 24h` : ''} ·
            CoinGecko
          </Text>
        ) : null}
      </View>

      {camera ? (
        <ScanFeatureCamera
          onClose={() => setCamera(false)}
          onCode={(data) => {
            setCamera(false)
            void scan(data)
          }}
        />
      ) : (
        <Btn label="Scan a QR code" icon="qr-code" onPress={() => setCamera(true)} />
      )}

      <View className="flex-row items-center gap-2">
        <TextInput
          accessibilityLabel="Token mint address"
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 rounded-xl border border-neutral-300 px-3 py-3 text-neutral-900 dark:border-neutral-700 dark:text-white"
          onChangeText={setInput}
          onSubmitEditing={() => void scan(input)}
          placeholder="Paste a token mint address"
          placeholderTextColor="#9CA3AF"
          returnKeyType="search"
          value={input}
        />
        <Pressable
          accessibilityLabel="Check token"
          accessibilityRole="button"
          className="rounded-xl bg-[#208AEF] px-4 py-3"
          onPress={() => void scan(input)}
        >
          <Ionicons color="#fff" name="search" size={20} />
        </Pressable>
      </View>

      <View className="flex-row flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <Pressable
            accessibilityRole="button"
            key={e.mint}
            className="rounded-full border border-neutral-300 px-3 py-1 dark:border-neutral-700"
            onPress={() => void scan(e.mint)}
          >
            <Text className="text-sm text-neutral-800 dark:text-neutral-200">{e.label}</Text>
          </Pressable>
        ))}
      </View>

      {busy ? <ActivityIndicator color="#208AEF" size="large" /> : null}
      {error ? (
        <View className="rounded-xl border border-red-300 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950">
          <Text className="text-sm text-red-700 dark:text-red-300">{error}</Text>
        </View>
      ) : null}

      {result ? (
        <View className="gap-4">
          <View className="gap-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <View className="flex-row items-center gap-3">
              {result.token.imageUrl ? (
                <Image source={{ uri: result.token.imageUrl }} style={{ width: 44, height: 44, borderRadius: 22 }} />
              ) : (
                <View className="h-11 w-11 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800">
                  <Ionicons color="#6B7280" name="help" size={22} />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-lg font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                  {result.token.name} <Text className="font-normal text-neutral-500">{result.token.symbol}</Text>
                </Text>
                <Text className="text-base text-neutral-700 dark:text-neutral-300">
                  {usdFmt(result.token.priceUsd)}
                </Text>
              </View>
              <LevelBadge level={result.verdict.level} />
            </View>
            <Text style={{ color: LEVEL_COLOR[result.verdict.level] }} className="text-base font-semibold">
              {result.verdict.headline}
            </Text>
            <View className="flex-row flex-wrap gap-x-6 gap-y-1">
              <Stat
                label="Liquidity"
                value={
                  result.token.reserveUsd ? `$${Math.round(result.token.reserveUsd).toLocaleString('en-US')}` : 'n/a'
                }
              />
              <Stat
                label="24h volume"
                value={
                  result.token.volume24hUsd
                    ? `$${Math.round(result.token.volume24hUsd).toLocaleString('en-US')}`
                    : 'n/a'
                }
              />
              <Stat
                label="FDV"
                value={result.token.fdvUsd ? `$${Math.round(result.token.fdvUsd).toLocaleString('en-US')}` : 'n/a'}
              />
            </View>
          </View>

          <View className="gap-2">
            {result.verdict.rules.map((r) => (
              <View key={r.id} className="flex-row gap-3 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
                <LevelIcon level={r.level} />
                <View className="flex-1">
                  <Text className="font-semibold text-neutral-900 dark:text-white">{r.label}</Text>
                  <Text className="text-sm text-neutral-700 dark:text-neutral-300">{r.detail}</Text>
                  <Text className="pt-0.5 text-xs text-neutral-500">{r.source}</Text>
                </View>
              </View>
            ))}
          </View>

          {saved ? (
            <View className="rounded-xl border border-green-300 bg-green-50 p-3 dark:border-green-900 dark:bg-green-950">
              <Text className="text-sm text-green-800 dark:text-green-300">{saved}</Text>
            </View>
          ) : null}
          <Btn
            disabled={saving}
            icon="create"
            label={
              saving
                ? 'Waiting for your wallet…'
                : alreadyWatching
                  ? 'Sign again and update watchlist'
                  : wallet.account
                    ? 'Sign & add to watchlist'
                    : 'Connect wallet, sign & add to watchlist'
            }
            onPress={() => void signAndSave()}
          />
          <Text className="text-xs text-neutral-500">
            Your wallet signs a readable receipt (token, verdict, price, time) through Mobile Wallet Adapter. No
            transaction is sent and no funds move.
          </Text>
        </View>
      ) : null}

      <Attribution />
      <Text className="text-center text-xs text-neutral-500">
        Not financial advice. Verdicts are heuristics on CoinGecko data.
      </Text>
    </ScrollView>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs text-neutral-500">{label}</Text>
      <Text className="text-sm font-semibold text-neutral-900 dark:text-white">{value}</Text>
    </View>
  )
}
