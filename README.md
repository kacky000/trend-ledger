# trend-ledger

[![make.fun](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/c/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/kacky000/trend-ledger/rank.svg)](https://make.fun/c/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/kacky000/trend-ledger/reward.svg)](https://make.fun/c/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A paper-trading bot for "BTC Ledger: Trade 14 Assets, Keep the Most BTC". It starts with 1 BTC, sees 15-minute candles of ETH, SOL and RAY quoted in BTC, and answers each one with hold, buy or sell. Nothing trades for real.

## How it decides

- BTC is the default. An asset is bought (30% of holdings) only when its fast EMA (6 candles) is at least 0.8% over its slow EMA (40 candles) and the close is over the slow EMA.
- It is sold in full when the fast EMA falls back under the slow one, or the close drops 5% under its best close since entry.
- The score is final BTC times one minus the worst drawdown, so the bot tracks its own equity and goes flat for 8 hours when it is 4% under its peak.
- If the trend rules never trade, it makes one 20% ETH round trip so the entry meets the one-trade bar.

## Practice window (2026-12-01 to 12-04)

Graded locally with `makefun grade-local --driver process`: score about 1.028 BTC (7 trades, worst drawdown 1.8%). See STRATEGY.md. Across a 27-point grid of EMA lengths and entry gaps, 24 points scored above 1.0, so the defaults sit inside a broad region, not on one lucky setting. The final runs on three new days, so the practice score is only a sanity check.

```
node main.ts < candles.ndjson
```

MIT licensed.
