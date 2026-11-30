# Cakrawala Trend — cbBTC/USDC trading bot

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/financehubmanager/btc-race-24h-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/financehubmanager/btc-race-24h-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
<sub>Entered on [make.fun](https://make.fun/?ref=eadefpex&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>

Entry for make.fun **"Race a BTC trading bot live for 24 hours"**
(`btc-race-24h-20261130-0200`). Long-only trend follower on 1-minute cbBTC/USDC
bars, paper capital 1,000 USDC, protocol `agent-fun/bars-replay/v1`.

## Strategy

- **EMA(40) vs EMA(90)** of the 1-minute closes.
- **Enter** full size when EMA(40) crosses above EMA(90) **and** the close is at
  least 0.1% above EMA(90) (confirmation filter against flat chop).
- **Exit** the whole position on a cross back down, at **+1.2%** take profit, or
  at **−0.6%** stop loss (measured from the entry close).
- One retry if a buy is rejected (e.g. the next open moved past the 1% slippage
  cap) while the trend and confirmation still hold.
- Deterministic: pure float64 arithmetic on the bars seen, no clock, no
  environment, no randomness. Missing bars update nothing; warm-up bars never
  trade.

## Dev-window result (kit `grade-local`, 1,440 bars)

- Net PnL: **about +$18.9** (offline backtest; see BUILD_REPORT.md for the
  grade-local figure)
- Trades: **6** (3 round trips)
- Max drawdown: **about 0.8%** (guardrail: ≤ 25%)

## Files

- `main.ts` — the bot (Node 22, type stripping, stdlib only)
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's SDK shim
- `BUILD_REPORT.md` — strategy rationale, backtest grid, risks, verification

## Grade locally

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver process --worktree
```
