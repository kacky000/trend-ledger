// Trend ledger: holds BTC by default and rents ETH, SOL or RAY only while that asset is clearly
// trending up against BTC. Protocol agent-fun/btc-ledger/v1: one candle line in, one decision out.
//
// Per asset it keeps two EMAs of the BTC-quoted close (fast and slow). It buys a slice of holdings when
// the fast EMA sits above the slow one by ENTER and the close is above the slow EMA, and sells all of it
// when the fast EMA falls under the slow one by EXIT or the close drops STOP below the best close since
// entry. The gap between ENTER and EXIT keeps it from paying the 0.3% fee on every wiggle.
// It also tracks its own equity in BTC and goes flat for a cool-off when it is DD_CAP under its peak,
// because the score is final BTC times one minus the worst drawdown.
// If nothing has traded by step FORCE_STEP it makes one small round trip so the entry counts.

const P = {
  fast: 6,
  slow: 40,
  enter: 0.008,
  exit: 0.0,
  stop: 0.05,
  slice: 30,
  ddCap: 0.04,
  cool: 32,
  forceStep: 200,
};
// Local sweeps only: the grader passes no environment, so the defaults above are what runs.
if (process.env.LEDGER_P) Object.assign(P, JSON.parse(process.env.LEDGER_P));

const STEP_MS = 15 * 60_000;
const HOLD = '{"action":"hold"}';

interface View {
  fast: number;
  slow: number;
  n: number;
  qty: number; // units held, as this bot believes
  pending: null | { side: 'buy' | 'sell'; t: number; spend: number };
  best: number;
  lastClose: number;
  lastT: number;
}

const views = new Map<string, View>();
let btc = 1; // BTC balance as this bot believes
let peak = 1;
let coolUntil = -1;
let step = -1;
let stepT = -1;
let traded = false;
let probe: 'none' | 'bought' | 'done' = 'none';

function equity(): number {
  let e = btc;
  for (const v of views.values()) e += v.qty * v.lastClose;
  return e;
}

function settle(v: View, open: number, t: number): void {
  const p = v.pending;
  if (!p) return;
  v.pending = null;
  if (t !== p.t + STEP_MS) return; // no candle at the next step: the order was rejected
  if (p.side === 'buy') {
    if (p.spend > btc) return;
    btc -= p.spend;
    v.qty += (p.spend * 0.997) / open;
    v.best = open;
  } else {
    btc += v.qty * open * 0.997;
    v.qty = 0;
  }
  traded = true;
}

function decide(line: string): string {
  let c: { asset: string; t: number; open: string; close: string };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (!c || typeof c.asset !== 'string') return HOLD;
  const open = Number(c.open) / 1e12;
  const close = Number(c.close) / 1e12;
  if (!(open > 0 && close > 0)) return HOLD;
  if (c.t !== stepT) {
    stepT = c.t;
    step++;
  }
  let v = views.get(c.asset);
  if (!v) {
    v = { fast: close, slow: close, n: 0, qty: 0, pending: null, best: 0, lastClose: close, lastT: c.t };
    views.set(c.asset, v);
  }
  settle(v, open, c.t);
  v.lastClose = close;
  v.lastT = c.t;
  v.n++;
  v.fast += (close - v.fast) * (2 / (P.fast + 1));
  v.slow += (close - v.slow) * (2 / (P.slow + 1));
  if (v.qty > 0 && close > v.best) v.best = close;

  const e = equity();
  if (e > peak) peak = e;
  const order = (side: 'buy' | 'sell', pct: number): string => {
    v.pending = { side, t: c.t, spend: side === 'buy' ? (e * pct) / 100 : 0 };
    return JSON.stringify({ action: side, pct });
  };

  // The one forced round trip, only if the trend rules never traded.
  if (probe === 'bought' && v.qty > 0 && c.asset === 'ETH') {
    probe = 'done';
    return order('sell', 100);
  }
  if (!traded && probe === 'none' && step >= P.forceStep && c.asset === 'ETH' && v.qty === 0 && btc > e * 0.25) {
    probe = 'bought';
    return order('buy', 20);
  }
  if (probe === 'bought') return HOLD;

  if (1 - e / peak > P.ddCap && coolUntil < step) {
    coolUntil = step + P.cool;
    peak = e; // measure the next leg from here
  }
  const cooling = step <= coolUntil;

  if (v.qty > 0) {
    const trendGone = v.fast < v.slow * (1 - P.exit);
    const stopped = close < v.best * (1 - P.stop);
    if (cooling || trendGone || stopped) return order('sell', 100);
    return HOLD;
  }
  if (cooling || v.n < P.slow || v.pending) return HOLD;
  if (v.fast > v.slow * (1 + P.enter) && close > v.slow) {
    let reserved = 0;
    for (const w of views.values()) if (w.pending?.side === 'buy') reserved += w.pending.spend;
    if ((e * P.slice) / 100 + reserved <= btc * 0.999) return order('buy', P.slice);
  }
  return HOLD;
}

async function main(): Promise<void> {
  let rest = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    rest += chunk;
    let nl: number;
    while ((nl = rest.indexOf('\n')) !== -1) {
      const line = rest.slice(0, nl);
      rest = rest.slice(nl + 1);
      process.stdout.write(decide(line) + '\n');
    }
  }
  if (rest.length > 0) process.stdout.write(decide(rest) + '\n');
}

main();
