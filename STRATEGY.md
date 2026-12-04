# Strategy

**Idea.** The score is final BTC times one minus the worst drawdown, and every trade costs 0.3%. So the bot's default is to sit in BTC and do nothing. It takes risk only when one asset is clearly gaining on BTC, and it cuts that risk quickly.

**Signals, per asset (ETH, SOL, RAY, each quoted in BTC).**
- Two exponential moving averages of the 15-minute close: fast (6 candles, 1.5 hours) and slow (40 candles, 10 hours).
- Enter: fast EMA at least 0.8% above the slow EMA and the close above the slow EMA, after 40 candles of warm-up. Buy 30% of total holdings, and only if the BTC balance covers it with other pending buys.
- Exit (sell 100%): fast EMA back under the slow EMA, or the close 5% under the best close since entry.
- The gap between the entry rule (+0.8%) and the exit rule (0%) keeps the bot from paying fees on every wiggle around the average.

**Drawdown guard.** The bot keeps its own ledger of BTC and positions (fills at the next open with the 0.3% fee, as the rules say) and marks it at each close. When equity is 4% under its peak, it sells everything and buys nothing for 32 steps (8 hours), then measures the peak again from there.

**The one-trade bar.** If the trend rules have not traded by step 200, the bot buys 20% ETH and sells it on the next ETH line. That costs about 0.12% of holdings and makes the entry count.

**Checking it.** A local replay of the rules matched `makefun grade-local` to the pBTC on the practice window (2026-12-01 to 12-04): score about 1.028. Over a 27-point grid of EMA lengths and entry gaps, 24 points scored above 1.0. The final is three new days, so the practice number is a sanity check, not a forecast.
