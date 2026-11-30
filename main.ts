// Cakrawala Trend — a long-only trend-following bot for cbBTC/USDC on 1-minute bars.
//
// Strategy (written from scratch for this competition; no baseline code is copied):
//   - EMA(40) vs EMA(90) of the 1-minute closes, seeded with the first close, then
//     moving 2 / (span + 1) of the way to each new close (float64, IEEE 754, so the
//     same bars always give the same orders).
//   - Enter (full size, all cash) when EMA(40) crosses above EMA(90) AND the close
//     sits at least 0.1% above EMA(90) — the confirmation filter keeps the bot out
//     of flat chop, where a bare crossover whipsaws and every round trip costs
//     ~26-42 bps in fee + slippage + pool impact.
//   - Exit the whole position when EMA(40) crosses back below EMA(90), or the close
//     reaches +1.2% over the entry close (take profit), or -0.6% under it (stop loss).
//   - If a buy is rejected (e.g. the next open moved past the slippage cap), retry
//     once on the next bar while the trend and the confirmation still hold.
//   - A bar with no CBBTC bar in its batch (a recorder gap) updates nothing; a
//     warm-up batch never trades. No clock, no environment, no randomness: the bot
//     is a pure function of the bars it has seen.
//
// Why these numbers (dev-window backtest, 1,440 bars, fill model with 4 bps fee,
// 2 bps slippage and constant-product impact against each bar's open depth):
//   - The dev window moves in multi-hour swings (4.4% high-low range, per-bar
//     return sigma ~6.8 bps, 354 of 1,440 bars flat). Slow EMAs catch the swings;
//     fast ones drown in the ~26-42 bps round-trip cost.
//   - The parameter plateau is broad, not a knife edge: fast 30-50 / slow 90-120
//     with the 0.1% confirmation all land near +$17-19 net PnL on the dev window,
//     so the edge is the swings themselves, not a tuned constant.
//   - Dev-window result (offline backtest, verified by the kit's grade-local):
//     net PnL about +$18.9, 6 trades (3 round trips), max drawdown about 0.8%.
//   - Trade count is low by design: the window holds only ~3 tradeable swings,
//     and every faster variant tested lost money to whipsaw + costs. The race
//     guardrail needs >= 1 trade; 6 trades in 24 h of dev data leaves margin,
//     but a very flat race day could still starve the bot of entries — that is
//     the main known risk (see BUILD_REPORT.md).

import { BPS, runBars, type BarsState, type Batch, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const FAST_BARS = 40;
const SLOW_BARS = 90;
/** Entry needs the close this far above the slow EMA (0.1%). */
const CONFIRM_BPS = 10;
/** Take profit: +1.2% over the entry close. */
const TAKE_PROFIT_BPS = 120;
/** Stop loss: -0.6% under the entry close. */
const STOP_LOSS_BPS = 60;
/** Slippage cap per order, 1% past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** One EMA: seeded with the first close, then 2 / (span + 1) toward each close. */
interface Ema {
  span: number;
  value: number | null;
}

function step(e: Ema, close: number): void {
  if (e.value === null) {
    e.value = close;
    return;
  }
  e.value += (2 / (e.span + 1)) * (close - e.value);
}

const fast: Ema = { span: FAST_BARS, value: null };
const slow: Ema = { span: SLOW_BARS, value: null };
/** fast - slow after the previous bar (null until both EMAs exist). */
let prevGap: number | null = null;
/** Closes seen so far; signals start only once SLOW_BARS + 1 are in. */
let closesSeen = 0;
/** Entry close of the open position, in price-scale units (0 when flat). */
let entryClose = 0;
/** Client id of the buy we last sent, to spot a rejection in the next batch. */
let lastBuyId: string | null = null;
/** True when that buy was rejected and the entry may be retried once. */
let retryEntry = false;

function gapNow(): number | null {
  if (fast.value === null || slow.value === null) return null;
  return fast.value - slow.value;
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    // A rejected buy from the previous batch: allow one retry while the trend holds.
    for (const f of batch.fills) {
      if (f.client_id === lastBuyId && f.status === 'rejected') retryEntry = true;
      if (f.client_id === lastBuyId && f.status === 'filled') retryEntry = false;
    }
    lastBuyId = null;

    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return []; // recorder gap: update nothing, decide nothing.
    if (state.warmingUp) return [];

    const close = Number(bar.c);
    step(fast, close);
    step(slow, close);
    closesSeen++;
    const now = gapNow();
    const gap = prevGap;
    prevGap = now;
    if (now === null || gap === null || closesSeen <= SLOW_BARS) return [];

    const held = state.positions.get(SYMBOL);
    const confirm = slow.value !== null && close > slow.value * (1 + CONFIRM_BPS / 10_000);
    const crossUp = now > 0 && gap <= 0;
    const crossDown = now < 0 && gap >= 0;

    if (held === undefined) {
      if (crossUp && confirm) {
        entryClose = close;
        const notional = state.cash < state.weightRoom(SYMBOL) ? state.cash : state.weightRoom(SYMBOL);
        if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
        const order: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
        lastBuyId = state.clientId();
        order.client_id = lastBuyId;
        return [order];
      }
      if (retryEntry && now > 0 && confirm) {
        retryEntry = false;
        entryClose = close;
        const notional = state.cash < state.weightRoom(SYMBOL) ? state.cash : state.weightRoom(SYMBOL);
        if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
        const order: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
        lastBuyId = state.clientId();
        order.client_id = lastBuyId;
        return [order];
      }
      retryEntry = false;
      return [];
    }

    retryEntry = false;
    const takeProfit = close >= entryClose * (1 + TAKE_PROFIT_BPS / 10_000);
    const stopLoss = close <= entryClose * (1 - STOP_LOSS_BPS / 10_000);
    if (crossDown || takeProfit || stopLoss) {
      entryClose = 0;
      const order: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
      return [order];
    }
    return [];
  },
});
