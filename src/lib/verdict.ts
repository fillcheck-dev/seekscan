import type { TokenSnapshot } from './cg'

export type Level = 'pass' | 'warn' | 'block'
export type Rule = { id: string; label: string; level: Level; detail: string; source: string }
export type Verdict = { level: Level; headline: string; rules: Rule[] }

const usd = (n: number) =>
  n >= 1e9
    ? `$${(n / 1e9).toFixed(2)}B`
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(2)}M`
      : n >= 1e3
        ? `$${(n / 1e3).toFixed(1)}K`
        : `$${n.toFixed(0)}`

function ageLabel(ms: number) {
  const h = ms / 36e5
  return h < 48 ? `${Math.max(1, Math.round(h))} h` : `${Math.round(h / 24)} days`
}

/** Plain-language risk verdict computed only from CoinGecko data. Thresholds are deliberately conservative. */
export function judge(t: TokenSnapshot, now = Date.now()): Verdict {
  const rules: Rule[] = []
  const src = (p: string) => `CoinGecko ${p}`

  // 1. Honeypot
  if (t.honeypot === 'yes') {
    rules.push({
      id: 'honeypot',
      label: 'Honeypot',
      level: 'block',
      detail: 'CoinGecko flags this token as a honeypot: you may not be able to sell.',
      source: src('token info'),
    })
  } else {
    rules.push({
      id: 'honeypot',
      label: 'Honeypot',
      level: 'pass',
      detail: t.honeypot === 'no' ? 'Not flagged as a honeypot.' : 'No honeypot flag reported.',
      source: src('token info'),
    })
  }

  // 2. Mint authority
  if (t.mintAuthority === 'yes') {
    rules.push({
      id: 'mint',
      label: 'Mint authority',
      level: 'warn',
      detail: 'The creator can still mint unlimited new supply.',
      source: src('token info'),
    })
  } else if (t.mintAuthority === 'no') {
    rules.push({
      id: 'mint',
      label: 'Mint authority',
      level: 'pass',
      detail: 'Mint authority is revoked. Supply is fixed.',
      source: src('token info'),
    })
  } else {
    rules.push({
      id: 'mint',
      label: 'Mint authority',
      level: 'warn',
      detail: 'CoinGecko has no mint-authority data for this token.',
      source: src('token info'),
    })
  }

  // 3. Freeze authority
  if (t.freezeAuthority === 'yes') {
    rules.push({
      id: 'freeze',
      label: 'Freeze authority',
      level: 'warn',
      detail: 'The creator can freeze token accounts, including yours.',
      source: src('token info'),
    })
  } else if (t.freezeAuthority === 'no') {
    rules.push({
      id: 'freeze',
      label: 'Freeze authority',
      level: 'pass',
      detail: 'Freeze authority is revoked.',
      source: src('token info'),
    })
  } else {
    rules.push({
      id: 'freeze',
      label: 'Freeze authority',
      level: 'warn',
      detail: 'CoinGecko has no freeze-authority data for this token.',
      source: src('token info'),
    })
  }

  // 4. Liquidity (biggest real pool, implausible reserves filtered)
  const real = t.pools.filter((p) => p.reserveUsd > 0 && p.volume24hUsd >= p.reserveUsd * 0.0005 && p.reserveUsd < 1e10)
  const best = [...(real.length ? real : t.pools)].sort((a, b) => b.reserveUsd - a.reserveUsd)[0]
  if (!best) {
    rules.push({
      id: 'liquidity',
      label: 'Liquidity',
      level: 'block',
      detail: 'No trading pool found on CoinGecko.',
      source: src('pools'),
    })
  } else if (best.reserveUsd < 10_000) {
    rules.push({
      id: 'liquidity',
      label: 'Liquidity',
      level: 'block',
      detail: `Deepest pool holds only ${usd(best.reserveUsd)} (${best.name}). Even a small buy moves the price a lot.`,
      source: src('pools'),
    })
  } else if (best.reserveUsd < 100_000) {
    rules.push({
      id: 'liquidity',
      label: 'Liquidity',
      level: 'warn',
      detail: `Deepest pool holds ${usd(best.reserveUsd)} (${best.name}). Thin: expect slippage on larger orders.`,
      source: src('pools'),
    })
  } else {
    rules.push({
      id: 'liquidity',
      label: 'Liquidity',
      level: 'pass',
      detail: `Deepest pool holds ${usd(best.reserveUsd)} (${best.name}).`,
      source: src('pools'),
    })
  }

  // 5. Pool age
  const created = t.pools.map((p) => (p.createdAt ? Date.parse(p.createdAt) : NaN)).filter((n) => Number.isFinite(n))
  if (created.length) {
    const age = now - Math.min(...created)
    if (age < 24 * 36e5) {
      rules.push({
        id: 'age',
        label: 'Market age',
        level: 'warn',
        detail: `First pool is only ${ageLabel(age)} old. New tokens are where most rugs happen.`,
        source: src('pools'),
      })
    } else {
      rules.push({
        id: 'age',
        label: 'Market age',
        level: 'pass',
        detail: `Trading for ${ageLabel(age)}.`,
        source: src('pools'),
      })
    }
  }

  // 6. Holder concentration
  if (t.top10Pct !== null) {
    if (t.top10Pct > 80) {
      rules.push({
        id: 'holders',
        label: 'Holder concentration',
        level: 'block',
        detail: `The top 10 wallets hold ${t.top10Pct.toFixed(1)}% of supply.`,
        source: src('token info'),
      })
    } else if (t.top10Pct > 50) {
      rules.push({
        id: 'holders',
        label: 'Holder concentration',
        level: 'warn',
        detail: `The top 10 wallets hold ${t.top10Pct.toFixed(1)}% of supply.`,
        source: src('token info'),
      })
    } else {
      rules.push({
        id: 'holders',
        label: 'Holder concentration',
        level: 'pass',
        detail: `The top 10 wallets hold ${t.top10Pct.toFixed(1)}% of supply${t.holdersCount ? `, ${t.holdersCount.toLocaleString('en-US')} holders` : ''}.`,
        source: src('token info'),
      })
    }
  }

  // 7. Valuation vs depth
  if (t.fdvUsd && best && best.reserveUsd > 0) {
    const ratio = t.fdvUsd / best.reserveUsd
    if (ratio > 2000) {
      rules.push({
        id: 'fdv',
        label: 'Valuation vs depth',
        level: 'warn',
        detail: `FDV ${usd(t.fdvUsd)} sits on ${usd(best.reserveUsd)} of liquidity (${Math.round(ratio)}x). Easy to crash.`,
        source: src('token + pools'),
      })
    } else {
      rules.push({
        id: 'fdv',
        label: 'Valuation vs depth',
        level: 'pass',
        detail: `FDV ${usd(t.fdvUsd)} vs ${usd(best.reserveUsd)} liquidity (${Math.round(ratio)}x).`,
        source: src('token + pools'),
      })
    }
  }

  // 8. CoinGecko trust score
  if (t.gtScore !== null) {
    rules.push({
      id: 'score',
      label: 'CoinGecko score',
      level: t.gtScore < 30 ? 'warn' : 'pass',
      detail: `GT score ${t.gtScore.toFixed(0)}/100${t.gtVerified ? ', verified' : ''}.`,
      source: src('token info'),
    })
  }

  // 9. Sell pressure
  if (best && best.buys24h + best.sells24h >= 50) {
    const sellShare = best.sells24h / (best.buys24h + best.sells24h)
    if (sellShare > 0.7) {
      rules.push({
        id: 'flow',
        label: 'Sell pressure',
        level: 'warn',
        detail: `${Math.round(sellShare * 100)}% of the last 24h trades in the main pool were sells.`,
        source: src('pools'),
      })
    }
  }

  const level: Level = rules.some((r) => r.level === 'block')
    ? 'block'
    : rules.some((r) => r.level === 'warn')
      ? 'warn'
      : 'pass'
  const bad = rules.filter((r) => r.level !== 'pass')
  const headline =
    level === 'pass'
      ? 'No red flags in CoinGecko data'
      : level === 'warn'
        ? `${bad.length} warning${bad.length > 1 ? 's' : ''}: ${bad.map((r) => r.label.toLowerCase()).join(', ')}`
        : `Do not buy: ${rules
            .filter((r) => r.level === 'block')
            .map((r) => r.label.toLowerCase())
            .join(', ')}`
  return { level, headline, rules }
}
