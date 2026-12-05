import { CG } from './config'

export type TokenSnapshot = {
  address: string
  name: string
  symbol: string
  imageUrl: string | null
  priceUsd: number | null
  fdvUsd: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  reserveUsd: number | null
  gtScore: number | null
  gtVerified: boolean
  holdersCount: number | null
  top10Pct: number | null
  mintAuthority: string | null
  freezeAuthority: string | null
  honeypot: string | null
  coingeckoId: string | null
  pools: PoolSnapshot[]
  fetchedAt: string
}

export type PoolSnapshot = {
  address: string
  name: string
  reserveUsd: number
  volume24hUsd: number
  createdAt: string | null
  change24hPct: number | null
  change1hPct: number | null
  buys24h: number
  sells24h: number
}

export class CgError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

async function getJson(url: string): Promise<any> {
  let res: Response
  try {
    res = await fetch(url, { headers: { accept: 'application/json' } })
  } catch {
    throw new CgError('No network connection to CoinGecko.')
  }
  if (res.status === 404) throw new CgError('CoinGecko has no data for this address.', 404)
  if (res.status === 429) throw new CgError('CoinGecko rate limit reached. Wait a few seconds and retry.', 429)
  if (!res.ok) throw new CgError(`CoinGecko answered ${res.status}.`, res.status)
  return res.json()
}

export const isSolanaAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)

/** Pulls a mint address out of pasted text, a solana: URI or a QR payload (also dexscreener/solscan style URLs). */
export function extractMint(raw: string): string | null {
  const text = raw.trim()
  if (isSolanaAddress(text)) return text
  const m = text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g)
  return m ? (m.find(isSolanaAddress) ?? null) : null
}

export async function fetchToken(address: string): Promise<TokenSnapshot> {
  const base = `${CG.onchain}/networks/${CG.network}/tokens/${address}`
  const [tok, info, pools] = await Promise.all([
    getJson(base),
    getJson(`${base}/info`).catch((e) => (e instanceof CgError && e.status === 404 ? null : Promise.reject(e))),
    getJson(`${base}/pools?page=1`).catch((e) => (e instanceof CgError && e.status === 404 ? null : Promise.reject(e))),
  ])
  const a = tok?.data?.attributes
  if (!a) throw new CgError('CoinGecko has no data for this address.', 404)
  const ia = info?.data?.attributes ?? {}
  const poolList: PoolSnapshot[] = (pools?.data ?? []).map((p: any) => {
    const pa = p.attributes
    const tx = pa.transactions?.h24 ?? {}
    return {
      address: pa.address,
      name: pa.name,
      reserveUsd: num(pa.reserve_in_usd) ?? 0,
      volume24hUsd: num(pa.volume_usd?.h24) ?? 0,
      createdAt: pa.pool_created_at ?? null,
      change24hPct: num(pa.price_change_percentage?.h24),
      change1hPct: num(pa.price_change_percentage?.h1),
      buys24h: tx.buys ?? 0,
      sells24h: tx.sells ?? 0,
    }
  })
  return {
    address,
    name: a.name,
    symbol: a.symbol,
    imageUrl: ia.image?.small ?? a.image_url ?? null,
    priceUsd: num(a.price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    reserveUsd: num(a.total_reserve_in_usd),
    gtScore: num(ia.gt_score),
    gtVerified: Boolean(ia.gt_verified),
    holdersCount: num(ia.holders?.count),
    top10Pct: num(ia.holders?.distribution_percentage?.top_10),
    mintAuthority: ia.mint_authority ?? null,
    freezeAuthority: ia.freeze_authority ?? null,
    honeypot: ia.is_honeypot ?? null,
    coingeckoId: ia.coingecko_coin_id ?? a.coingecko_coin_id ?? null,
    pools: poolList,
    fetchedAt: new Date().toISOString(),
  }
}

/** Live USD prices for many mints in one call (watchlist refresh). */
export async function fetchPrices(addresses: string[]): Promise<Record<string, number>> {
  if (addresses.length === 0) return {}
  const out: Record<string, number> = {}
  for (let i = 0; i < addresses.length; i += 30) {
    const chunk = addresses.slice(i, i + 30)
    const j = await getJson(`${CG.onchain}/simple/networks/${CG.network}/token_price/${chunk.join(',')}`)
    const prices = j?.data?.attributes?.token_prices ?? {}
    for (const [k, v] of Object.entries(prices)) {
      const n = num(v)
      if (n !== null) out[k] = n
    }
  }
  return out
}

/** SOL/USD from CoinGecko's coin API, shown as the market backdrop on the scan screen. */
export async function fetchSolUsd(): Promise<{ usd: number; change24h: number | null } | null> {
  try {
    const j = await getJson(`${CG.coins}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`)
    const usd = num(j?.solana?.usd)
    return usd === null ? null : { usd, change24h: num(j?.solana?.usd_24h_change) }
  } catch {
    return null
  }
}
