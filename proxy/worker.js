// Optional CoinGecko proxy for SeekScan (Cloudflare Worker).
// The app never contains a CoinGecko key. If you have an Analyst/Pro key, deploy this worker,
// store the key as a secret, and build the app with EXPO_PUBLIC_CG_PROXY_URL=<this worker's URL>.
//
//   cd proxy && npx wrangler secret put COINGECKO_API_KEY && npx wrangler deploy
//
// Only read-only market-data paths used by the app are forwarded.
const UPSTREAM = 'https://pro-api.coingecko.com/api/v3'
const ALLOW = [
  /^\/onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/(info|pools))?$/,
  /^\/onchain\/simple\/networks\/solana\/token_price\/[1-9A-HJ-NP-Za-km-z,]{32,1400}$/,
  /^\/coins\/simple\/price$/,
]

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (req.method !== 'GET') return new Response('method not allowed', { status: 405 })
    // /coins/simple/price -> /simple/price ; /onchain/... stays
    const path = url.pathname.startsWith('/coins/') ? url.pathname.slice('/coins'.length) : url.pathname
    if (!ALLOW.some((r) => r.test(url.pathname))) return new Response('not found', { status: 404 })
    if (!env.COINGECKO_API_KEY) return new Response('proxy is missing its key', { status: 500 })
    const upstream = await fetch(`${UPSTREAM}${path}${url.search}`, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': env.COINGECKO_API_KEY },
      cf: { cacheTtl: 20, cacheEverything: true },
    })
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=20',
      },
    })
  },
}
