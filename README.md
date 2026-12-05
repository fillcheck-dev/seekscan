# SeekScan: scan a Solana token before you buy it

SeekScan is a native Android app for the Solana Seeker (Expo + React Native + Mobile Wallet Adapter) that answers one question
in plain words: **is this token safe to buy?** Point the camera at a token QR code (or paste a mint), and SeekScan reads
liquidity, pool age, holder concentration, mint/freeze authority and honeypot flags from the **CoinGecko API**, then shows a
PASS / WARN / BLOCK verdict with the evidence behind every rule. Your wallet then signs a readable receipt and the token goes
on a signed watchlist whose prices stay live from CoinGecko.

Built for the Superteam Earn **Long Tail: Seeker Mobile Apps with CoinGecko Data** track. Scaffolded with
`npx solana-mobile@latest create` (template: Expo Kit Wallet); all app features are new work from 5 Dec 2026.

> Download the APK: **https://github.com/fillcheck-dev/seekscan/releases/download/v1.0.0/seekscan-1.0.0.apk** (GitHub release `v1.0.0`, `seekscan-1.0.0.apk`, arm64-v8a + x86_64, installable on a Seeker or any Android 8+ phone or emulator).

## What it does

1. **Scan** a token QR code with the camera (this is why it only makes sense on a phone), or paste/tap a mint.
2. **Verdict** in seconds: nine rules, each with the number from CoinGecko that triggered it (see below).
3. **Sign** (Mobile Wallet Adapter `signMessages`): the wallet shows a human-readable receipt (token, verdict, price, time).
   No transaction is sent and no funds move.
4. **Watchlist**: signed entries are stored on the device; pull to refresh live prices and see the move since you added them.
5. Seeker extras inherited from the Solana Mobile template: the wallet screen shows the primary `.skr` domain and a
   "Seeker verified" badge when the wallet holds the Seeker Genesis Token.

## How CoinGecko API is used

CoinGecko is the only market-data source. Every verdict line and every number on screen comes from these endpoints
(`src/lib/cg.ts`), and CoinGecko is credited on every data screen ("Data provided by CoinGecko API", linked to coingecko.com/en/api).

| Feature                                                                                  | Endpoint                                                  |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Token price, FDV, market cap, 24h volume, reserves                                       | `GET /onchain/networks/solana/tokens/{mint}`              |
| Mint authority, freeze authority, honeypot flag, GT score, holder count and top-10 share | `GET /onchain/networks/solana/tokens/{mint}/info`         |
| Pool depth, pool age, 1h/24h price change, buys vs sells                                 | `GET /onchain/networks/solana/tokens/{mint}/pools`        |
| Live prices for the watchlist (one call for all tokens)                                  | `GET /onchain/simple/networks/solana/token_price/{mints}` |
| SOL backdrop on the scan screen                                                          | `GET /simple/price?ids=solana&include_24hr_change=true`   |

Verdict rules (`src/lib/verdict.ts`): honeypot flag, mint authority, freeze authority, deepest-pool liquidity (implausible
"reserves" with almost no volume are filtered out), market age, top-10 holder share, FDV vs liquidity, CoinGecko GT score,
sell pressure. Any BLOCK makes the verdict BLOCK; any WARN makes it WARN.

**No API key in the APK.** By default the app uses CoinGecko's public onchain (GeckoTerminal) and `/simple/price`
endpoints with no key at all, so a judge can install and run it immediately. To use your own CoinGecko Analyst/Pro key,
deploy `proxy/worker.js` (a Cloudflare Worker that holds the key as a secret and forwards only the five read-only paths
above) and build with `EXPO_PUBLIC_CG_PROXY_URL=https://your-worker.workers.dev`. The key never touches the repo or the app.

## How the app uses Solana

- **Mobile Wallet Adapter** (via `@wallet-ui/react-native-kit`): `connect` and `signMessages` against any MWA wallet
  (Seeker's Seed Vault wallet, Phantom, Solflare, or the Solana Mobile Fake Wallet for testing).
- The signed receipt is a plain-text message the wallet displays in full before approval; the signature is saved with the
  watchlist entry so the user can prove later what verdict they saw and when.
- Cluster selector (devnet / mainnet) from the template; token data is always Solana mainnet (CoinGecko network `solana`).
  `.skr` domain and Seeker Genesis Token checks use mainnet.

## Run it

```bash
npm install
cp .env.example .env            # optional: set EXPO_PUBLIC_CG_PROXY_URL
npx expo prebuild -p android
cd android && ./gradlew assembleRelease      # needs JDK 17 + Android SDK (platform 35, NDK 27)
# APK: android/app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

Test the wallet flow without a Seeker: install the [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases)
(`fakewallet-v1-debug.apk`) on the same device or emulator, open SeekScan, scan a token, and tap **Sign & add to watchlist**.

## Repo map

- `src/lib/cg.ts`: CoinGecko client. `src/lib/verdict.ts`: rules. `src/lib/watchlist.ts`: signed watchlist (MMKV).
- `src/features/scan/`: scan screen, camera, watchlist screen. `src/app/`: expo-router routes.
- `proxy/`: optional CoinGecko key proxy. `docs/`: screenshots.

Not financial advice: verdicts are heuristics on CoinGecko data and can be wrong.

License: Apache-2.0 (template and app).
