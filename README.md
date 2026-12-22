# Sentix

An on-chain crypto options trading platform on Base powered by Thetanuts OptionBook, focused on clarity-first execution across **Trading**, **Portfolio**, **Positions**, and **Profile**.

## Features

- **Options Chain Terminal (`/trade`)** — Two-column trading workspace featuring a live asset ticker (`BTC`, `ETH`, `SOL`, `BNB`, `XRP`), interactive `lightweight-charts` candlesticks with dynamic Strike, Break-Even, and Profit Zone overlays, a 3-step Chain builder (`Calls & puts` ladder with `% distance from spot` + `Ranges & spreads` for Spread, Butterfly, and Condor contracts), an interactive expiry payoff simulator, live Base USDC balance & quick stake presets, and single-trade exact USDC approval support.
- **Portfolio Analytics (`/portfolio`)** — Account overview with Net Settled PnL, Active Exposure, Win Rate, Profit Factor, interactive cumulative PnL equity curve (`7D / 30D / ALL`), and performance breakdowns by asset and option structure.
- **Live Positions Console (`/positions`)** — Real-time mark-to-market tracking (`ITM`, `NEAR`, `OTM`) against current spot prices, spot-to-strike progress bars, countdown timers, status/asset/type filters, slide-over contract detail drawer, BaseScan links, and CSV export.
- **Trader Profile & Preferences (`/profile`)** — Connected Base wallet overview (`USDC` & `ETH` balances), custom trader alias management, terminal preferences (default stake size, single-trade exact approval, optional Greeks display, Light/Dark appearance), and execution activity history.
- **Interactive Landing Page (`/`)** — Live market strip, 3D-perspective Strategy Architecture carousel with interactive expiry payoff scrubbing, and a live clickable Options Chain sandbox.
- **Light & Dark Themes** — Native Light and Dark modes with tactile glossy buttons and neumorphic sliding toggles.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4
- **Charting**: TradingView `lightweight-charts` v5 + custom SVG payoff & equity charts
- **State & Data**: TanStack React Query
- **Wallet & On-Chain**: wagmi + viem + WalletConnect (Base Mainnet)
- **Database**: Supabase (trader aliases & execution notifications)
- **Analytics**: Vercel Analytics

## Project Structure

```text
src/
├── app/
│   ├── (app)/                       # Shared full-width TopNav + MobileBottomBar shell
│   │   ├── layout.tsx
│   │   ├── trade/page.tsx           # Options Chain trading terminal
│   │   ├── portfolio/page.tsx       # Portfolio analytics & equity curve
│   │   ├── positions/page.tsx       # Live open positions & settlement history
│   │   └── profile/page.tsx         # Wallet, alias, preferences & activity log
│   ├── trade/
│   │   ├── position/page.tsx        # Redirect → /positions
│   │   └── settings/page.tsx        # Redirect → /profile
│   ├── api/
│   │   ├── candles/route.ts         # OHLCV candlestick proxy (Gate.io / Binance / Coinbase)
│   │   ├── quotes/route.ts          # Thetanuts OptionBook quotes proxy
│   │   ├── notifications/route.ts   # Execution notifications API
│   │   └── user/alias/              # Custom trader alias APIs
│   ├── layout.tsx                   # Fonts (Geist, Inter, Geist Mono) & providers
│   └── page.tsx                     # Landing page
├── components/
│   ├── landing/                     # StrategyCarousel, InteractiveChainPreview
│   ├── layout/                      # TopNav, MobileBottomBar, TerminalStatusBar
│   ├── portfolio/                   # EquityCurveChart, PerformanceBreakdown
│   ├── positions/                   # PositionDetailDrawer
│   ├── trade/                       # AssetTickerBar, CandlestickChart, TradeBuilder,
│   │                                # ExpiryTabs, ChainStrategyPicker, OrderTicket,
│   │                                # PayoffSimulator, TradePositionsPanel
│   └── ui/                          # GlossButton, NeuToggle, ThemeToggle, PixelLoader,
│                                    # WalletModal, CountdownTimer, UserDisplay
├── context/                         # ThemeContext, PreferencesContext, WalletModalContext,
│                                    # NotificationContext, Providers
├── hooks/                           # useQuotes, useEnrichedPositions, useThetanutsTrade,
│                                    # useUsdcBalance, useUserAlias
├── lib/
│   ├── api/                         # quotes.ts, positions.ts, payouts.ts
│   ├── config/wallet.ts             # wagmi + Base + WalletConnect config
│   ├── contracts/abi.ts             # OptionBook & ERC20 ABIs
│   ├── assets.ts                    # Supported assets & icon mappings
│   ├── constants.ts                 # Base chain, USDC, referrer & indexer endpoints
│   ├── format.ts                    # Tabular price/currency/expiry formatters
│   └── supabase.ts                  # Supabase client helpers
├── styles/globals.css               # Design tokens, Light/Dark themes, Gloss & Neu UI
└── types/index.ts                   # Shared TypeScript interfaces
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd sentix
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up environment variables (`.env` or `.env.local`):

   - `SUPABASE_URL` — Supabase project URL
   - `SUPABASE_ANON_KEY` — Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server API routes)

4. Run the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command         | Description              |
| --------------- | ------------------------ |
| `npm run dev`   | Start development server |
| `npm run build` | Build for production     |
| `npm run start` | Start production server  |
| `npm run lint`  | Run ESLint               |

## License

All rights reserved.
