# BUILD REPORT — Cakrawala Trend (btc-race-24h-20261130-0200)

Bot: EMA trend-follower, long-only, cbBTC/USDC, 1-minute bars, 1.000 USDC paper.
Repo lokal: `~/workspace/makefun/btc-race-24h-bot/` (belum ada repo GitHub, belum
di-push, belum di-submit — sesuai brief).

## 1. Strategi

- **EMA(40) vs EMA(90)** dari close 1-menit, seed = close pertama, update
  `ema += 2/(span+1) * (close - ema)` (float64, deterministik).
- **Masuk** full size (seluruh cash) saat EMA(40) cross ke atas EMA(90) **dan**
  close ≥ 0,1% di atas EMA(90) (filter konfirmasi).
- **Keluar** seluruh posisi saat cross balik ke bawah, atau close ≥ +1,2% dari
  close entry (take profit), atau ≤ −0,6% (stop loss).
- Satu kali retry bila order buy ditolak (mis. open berikutnya melewati cap
  slippage 1%) sementara tren + konfirmasi masih berlaku.
- Bar yang hilang (tidak ada bar CBBTC di batch) tidak mengubah indikator;
  batch warm-up tidak pernah trading. Tanpa jam, env, atau randomness.

## 2. Analisa dev window (1.440 bar)

- Harga 58.282–60.859 USDC (range 4,4%), tutup +0,15% vs buka; buy-and-hold
  net **−$2,77** (biaya round trip memakan kenaikan harga).
- Return per-bar σ ≈ 6,8 bps; 354/1.440 bar flat; swing multi-jam ±1–1,7%
  per blok 4 jam. Artinya: edge ada di swing jam-an, bukan noise menitan.
- Round trip full-size ≈ 26–42 bps (fee 4 + slippage 2 + impact ~7–15 bps
  per kaki, tergantung depth ~650 rb USDC di dev window).

## 3. Iterasi backtest (simulator offline, model fill = fee 4 bps + slippage 2 bps + impact a/D per open depth)

| # | Varian | Net PnL | Trade | Max DD |
|---|--------|--------:|------:|-------:|
| 1 | Buy-and-hold (referensi) | −$2,77 | 1 | 2,58% |
| 2 | EMA cross 30/120, tanpa TP/SL | +$5,62 | 8 | 1,18% |
| 3 | EMA cross 30/120, TP 1% / SL 0,5% | +$10,36 | 8 | 1,17% |
| 4 | Donchian 20–120 (grid) | −$11 s.d. −$16 | 14–22 | 1,8–2,8% |
| 5 | Bollinger mean-reversion (60–240, k 1,5–2,5) | −$5,6 s.d. −$57 | 3–17 | 1,0–5,5% |
| 6 | EMA + trailing stop 0,3–0,8% | +$0,8 s.d. +$10,4 | 6–14 | 1,2–2,2% |
| 7 | EMA + scale-out 50% (TP1/TP2) | +$6,3 s.d. +$8,3 | 10 | 1,1% |
| 8 | EMA + scale-out + re-entry pullback | −$1,9 s.d. +$10,1 | 12–15 | 1,1% |
| 9 | EMA 30–50 / 90–120 + konfirmasi 0,1% (grid) | **+$17 s.d. +$18,9** | **6** | **~0,8%** |
| 10 | Scalp cepat 10–25 / 40–60 + konfirmasi | +$13,4 s.d. +$16,9 | 6 | 0,6–1,4% |

Keputusan: varian #9, parameter tengah plateau **EMA 40/90, TP +1,2%, SL −0,6%,
konfirmasi 0,1%**. Plateau-nya lebar (fast 30–50 / slow 90–120 semuanya
+$17–19), jadi edge berasal dari swing-nya sendiri, bukan konstanta yang
disetel tajam. Donchian dan mean-reversion kalah telak — pasar ini trending
dalam swing, bukan ranging.

Catatan trade count: semua varian yang menguntungkan hanya menghasilkan 6 trade
(3 round trip) — dev window hanya punya ~3 swing yang bisa diperdagangkan.
Varian cepat yang dipaksa berdagang lebih sering semuanya merugi (whipsaw +
biaya). Guardrail race hanya butuh ≥ 1 trade; 6 trade di dev memberi margin,
tapi hari race yang sangat datar tetap bisa membuat bot tidak mendapat entry
(lihat Risiko).

## 4. Hasil grade-local resmi (kit, `--driver process`, 2 run)

```
net_pnl_quote_units : 18.871.482 micro-USDC  =  +$18,87  (return +1,887%)
trades              : 6 (3 round trip, win rate 66,7%, 0 rejected)
max_drawdown        : 0,779%   (guardrail ≤ 25% — lolos, margin besar)
fees                : $2,41
net PnL at 2x fees  : +$16,44  (tetap positif bila fee digandakan)
guardrails          : trades_ok, drawdown_ok, compliant = true
action_log_sha256   : 113b302a2dde2d5c9e8bd30c1d14ebeb0d4104b53d8c427463ae7cc12d40f213
result_sha256       : c3869973ae8071e5273c7b1753f20c77bd3f401f8ec335ec99a362198d0c11a5
```

Hasil grade-local **persis sama** dengan backtest offline (+$18,87) — model fill
offline sudah benar. Pola PnL per jam: blok 4–5 −$6,08 (1 trade kalah),
blok 13 +$3,36, blok 14 −$3,61, blok 15 +$14,47, blok 20 +$10,74.

## 5. Determinisme

- Dua run `grade-local` terpisah menghasilkan `action_log_sha256` yang
  **identik** (`113b302a…`), dan grade-local sendiri menjalankan bot 2x dengan
  log aksi yang harus cocok (l1 reproduced: true).
- Bot tidak membaca jam/env/random; satu-satunya input adalah bar + fills.

## 6. Uji edge (stream protokol sintetis langsung ke main.ts)

- 200 bar flat (harga sama): 0 order, exit 0, tanpa stderr. Benar — tidak ada
  cross di harga datar.
- Bar hilang (setiap bar ke-7 kosong) + tren naik: tidak crash, 1 reply per
  batch, 0 order (cross sudah lewat sebelum 91 bar histori terkumpul — perilaku
  cross yang benar).
- Crash −1% lalu recovery: 1 order buy saat cross-up pemulihan, exit 0.
- Semua uji: 1 reply per batch, `seq` di-echo, tidak ada protocol violation.

## 7. Check resmi (`node cli/makefun.mjs check --worktree`)

- **Pass**: competition_open, snapshot (4 file, 29.605 byte), license_osi (MIT),
  entrypoint (main.ts → node22).
- **FAIL (expected)**: `transcripts_present` — belum ada bundle transkrip
  (dibuat/dilampirkan di langkah submit oleh parent).
- 5 item "at submission" (repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot) — urusan langkah submit, bukan builder.

## 8. Risiko utama

1. **Trade count rendah di race window (6 trade di dev).** Bila hari race
   datar tanpa cross yang lolos filter konfirmasi, bot bisa 0 trade → gagal
   guardrail (di bawah semua entry yang memenuhi bar). Tidak ada perbaikan
   murah: semua varian cepat yang diuji merugi di dev.
2. **Regime change.** Paruh pertama dev window merugi −$9,01 (2 trade kalah);
   seluruh profit datang dari paruh kedua (+$23,5). Bila race window mirip
   paruh pertama saja (choppy + turun), bot bisa finis negatif — tapi tetap
   di atas buy-and-hold yang merugi di window seperti itu.
3. **Satu swing yang terlewat = sebagian besar PnL hilang.** Blok 15 (+$14,47)
   adalah 77% dari total PnL. Entry yang ditolak slippage di swing itu
   (open lompat >1% dari close) hanya di-retry 1 bar; bila tetap gagal,
   swing itu hilang.
4. **Drawdown kecil (0,78%) tapi stop loss −0,6% per trade** berarti 3 trade
   kalah beruntun ≈ −1,8% + biaya — jauh di bawah batas 25%, jadi guardrail
   drawdown praktis aman.
5. **Ketergantungan pada 2x-fees**: PnL pada fee ganda tetap +$16,44, jadi
   sensitivitas biaya bukan ancaman utama.

## 9. Langkah verifikasi yang dijalankan

1. Backtest offline atas 1.440 bar dev (grid ~60 konfigurasi, 4 keluarga
   strategi) — `EMA 40/90 + konfirmasi` terpilih.
2. `grade-local --driver process --worktree` 2x — skor identik dengan
   backtest, action log byte-identik antar run.
3. Uji edge sintetis: flat, missing bars, crash/recovery — lolos.
4. `makefun check --worktree` — semua gate lolos kecuali transcripts_present.
5. `git commit` lokal (lihat bawah). TIDAK ada push / repo GitHub / submit.

## 10. File

- `main.ts` — bot (ditulis sendiri; tidak menyalin baseline — hanya shim SDK
  yang disalin byte-identik ke `vendor/`).
- `vendor/makefun-bars.ts` — salinan byte-identik `kit/sdk/makefun-bars.ts`
  (sha256 `9677370b0ab7e759c486a929afc95a11fb0fb32c7ec37053d3ebabd426aec5c8`).
- `LICENSE` — MIT. `README.md` — ringkasan. `BUILD_REPORT.md` — file ini.
