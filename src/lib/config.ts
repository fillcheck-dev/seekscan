// CoinGecko data source.
//
// No API key ever ships in the APK. By default the app talks to CoinGecko's public onchain
// endpoints (GeckoTerminal, CoinGecko's DEX data API) and the public CoinGecko /simple/price.
// To use your own CoinGecko Analyst/Pro key, deploy proxy/worker.js (it holds the key as a secret)
// and build with EXPO_PUBLIC_CG_PROXY_URL=https://your-proxy.example.workers.dev
const proxy = (process.env.EXPO_PUBLIC_CG_PROXY_URL ?? '').replace(/\/+$/, '')

export const CG = {
  proxy,
  // onchain (DEX pools, token info, holders, security)
  onchain: proxy ? `${proxy}/onchain` : 'https://api.geckoterminal.com/api/v2',
  // coin-level API (/simple/price, /coins/...)
  coins: proxy ? `${proxy}/coins` : 'https://api.coingecko.com/api/v3',
  network: 'solana',
  attribution: 'Data provided by CoinGecko API',
  attributionUrl: 'https://www.coingecko.com/en/api',
}
