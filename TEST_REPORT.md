# TEST REPORT — Cakrawala Trend (btc-race-24h-20261130-0200)

Tester independen (bukan builder, bukan fixer). Repo lokal:
`~/workspace/makefun/btc-race-24h-bot/`, commit yang diuji `f913880`
("Cakrawala Trend: EMA 40/90 trend follower for btc-race-24h").
Kit: `~/workspace/makefun/btc-race-24h-kit/` (level 74; situs di level 76 —
lihat catatan KECIL-3). Pengujian: 30 Nov 2026, ~10:14–10:25 WIB.
Node lokal: v24.22.1 (server memakai image node22 22.23.4 — lihat catatan
tentang `result_sha256` di bawah).

## Verdict: LAYAK SUBMIT

Semua klaim builder yang bisa diuji ulang **terverifikasi persis**.
Tidak ada cacat KRITIS. Dua catatan SEDANG adalah risiko yang melekat
pada keluarga strategi ini (bukan bug) dan tidak ada perbaikan murah
yang terbukti lebih baik di dev window — semua varian cepat yang
diuji builder merugi. Satu catatan SEDANG adalah kelengkapan berkas
langkah submit (bukan cacat bot). Detail di bawah.

## 1. Grade-local kit — TER VERIFIKASI PERSIS (2 run independen)

Perintah (dijalankan sendiri oleh tester, 2x):
`node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process --worktree`

| Metrik | Klaim builder | Hasil tester run 1 | Hasil tester run 2 |
|---|---|---|---|
| net PnL | +$18,87 (+1,887%) | **18,871482 USDC** | **18,871482 USDC** |
| trades | 6 (3 round trip) | **6** | **6** |
| win rate | 66,7% | **0,666666666** | **0,666666666** |
| max drawdown | 0,78% | **0,007790118 (0,779%)** | **0,007790118** |
| fees | $2,41 | **2,409680 USDC** | **2,409680 USDC** |
| net PnL fee-ganda | +$16,44 | **16,436434 USDC** | **16,436434 USDC** |
| guardrails | lolos | **trades ok, drawdown ok** | **trades ok, drawdown ok** |
| action_log_sha256 | 113b302a… | **113b302a2dde2d5c9e8bd30c1d14ebeb0d4104b53d8c427463ae7cc12d40f213** | **identik** |
| L1 regrade | reproduced | **reproduced byte for byte** | **reproduced byte for byte** |

- Dev gate (RULES.txt): net PnL dev window harus > 0 — **lolos
  (+$18,87)**. Guardrail race (≥1 trade, DD ≤ 25%) — **lolos dengan
  margin besar** (6 trade, DD 0,78%).
- `result_sha256` tester (`fce4e2a1…`) BERBEDA dari builder
  (`c3869973…`). Ini **bukan** perbedaan perilaku bot: grade-local
  sendiri menjelaskan perbedaan itu berasal dari versi Node
  grader (v24.22.1 di mesin ini vs v26.13.1 di server; entry
  berjalan di image node22 22.23.4 di server). Yang menentukan
  determinisme entry adalah `action_log_sha256` — **identik** di
  semua run. Bukan cacat.

## 2. Determinisme — TER VERIFIKASI

- Dua run grade-local independen oleh tester menghasilkan
  `action_log_sha256` yang **byte-identik** (`113b302a…`), dan
  grade-local sendiri menjalankan bot 2x per run dengan
  `L1 regrade: reproduced byte for byte`.
- Kode: tanpa jam, env, atau randomness (grep: tidak ada `fetch`,
  `http`, `socket`, `process.env`, `Date.now`, `Math.random` di
  `main.ts`; satu-satunya import vendor adalah `node:readline` —
  stdlib). Satu-satunya input adalah bar + fills. Float64
  IEEE 754 deterministik.

## 3. Kit check resmi — LOLOS KECUALI transcripts_present (expected)

`node cli/makefun.mjs check --kit . --repo <repo> --worktree`
(exit 1 hanya karena transcripts_present):

- **pass**: competition_open (deadline entry 2026-11-30T21:48:00Z =
  1 Des 2026 04:48 WIB), snapshot (5 file, 36.920 byte, dalam cap),
  license_osi (MIT), entrypoint (main.ts → node22).
- **FAIL (expected, urusan langkah submit)**: `transcripts_present` —
  belum ada bundle transkrip; dibuat/dilampirkan di langkah submit
  oleh parent. 14 check transkrip lain ter-skip karena tidak ada
  sesi yang di-parse (konsekuensi yang sama).
- **at submission (5, urusan langkah submit)**: repo_public,
  repo_owner, repo_created_after_open, commit_in_repo,
  duplicate_snapshot. Lihat catatan SEDANG-1 soal `repo_owner`.

## 4. Review strategi (baca `main.ts`, 142 baris) — LOGIKA KONSISTEN DENGAN KLAIM

- EMA(40)/EMA(90) dari close, seed = close pertama,
  `ema += 2/(span+1) * (close - ema)` — sesuai klaim.
- Entry: cross-up EMA40 > EMA90 **dan** close ≥ 0,1% di atas
  EMA90 (`CONFIRM_BPS = 10`) — sesuai klaim. Full size
  (`min(cash, weightRoom)`), cek `min_notional` — benar.
- Exit: cross-down **atau** TP +1,2% (`TAKE_PROFIT_BPS = 120`)
  **atau** SL −0,6% (`STOP_LOSS_BPS = 60`) dari close entry,
  jual seluruh qty — sesuai klaim.
- Retry 1x bila buy rejected dan tren + konfirmasi masih berlaku —
  sesuai klaim; logika `retryEntry` ditelusuri: di-set dari fills
  batch berikut, di-reset setelah satu percobaan gagal/lolos, dan
  tidak aktif saat posisi terbuka. Benar.
- Bar hilang: `return []` tanpa update indikator — sesuai klaim.
  Warm-up: `return []` sebelum update EMA — konservatif dan benar
  (sinyal baru mungkin setelah 91 close, `closesSeen <= SLOW_BARS`).
- `main.ts` **bukan** salinan baseline `ema-cross` (diff diperiksa):
  span berbeda (40/90 vs 8/21), seeding berbeda, ada filter
  konfirmasi + TP/SL + retry yang tidak ada di baseline.
- Pembanding baseline (grade-local oleh tester, dev window sama):
  `ema-cross` **−$86,30** (58 trade, win rate 10,3% — whipsaw),
  `buy-and-hold` **−$2,77** (persis klaim builder), `momentum`
  **−$3,26**. Bot ini **+$18,87** — mengalahkan semua baseline
  yang diuji. Filter konfirmasi + TP/SL adalah sumber edge-nya,
  bukan konstanta yang disetel tajam (plateau builder: fast 30–50 /
  slow 90–120 semua +$17–19).

## 5. Batas — TER VERIFIKASI

- Tanpa network, stdlib saja: `main.ts` hanya import
  `./vendor/makefun-bars.ts`; vendor hanya import `node:readline`.
- `vendor/makefun-bars.ts` **byte-identik** dengan
  `kit/sdk/makefun-bars.ts` (sha256
  `9677370b0ab7e759c486a929afc95a11fb0fb32c7ec37053d3ebabd426aec5c8`,
  sama dengan klaim builder; `diff` kosong).
- File repo: `LICENSE` (MIT, lolos `license_osi`), `README.md`,
  `main.ts`, `vendor/makefun-bars.ts`, `BUILD_REPORT.md` — semua
  ter-commit di `f913880`, worktree bersih saat diuji.
- Runtime: `main.ts` di root → node22, sesuai RULES.

## Daftar cacat

### KRITIS — tidak ada.

### SEDANG

1. **`.makefun/owner.json` belum ada di repo; README tanpa badge.**
   Bukti: `git ls-files` hanya 5 file; tidak ada direktori
   `.makefun`. Dampak: check `repo_owner` (at submission) hanya
   bisa lolos lewat (a) file klaim `.makefun/owner.json` berisi
   wallet akun, ATAU (b) submit dari akun yang GitHub login-nya
   terhubung sebagai owner repo. Bila akun @budi-hertanto tidak
   punya GitHub login terhubung, submit akan gagal tanpa file ini.
   Ini urusan langkah push/submit (parent), bukan cacat bot —
   tapi WAJIB diputuskan sebelum submit. Badge README bukan
   syarat kit (check tidak memeriksanya); hanya kelengkapan
   konvensi bundle.
2. **Risiko 0 trade di hari race bila pasar sangat datar.**
   Bukti: hanya 6 trade di 1.440 bar dev; 354/1.440 bar flat;
   exposure 17,8%; uji edge builder: 200 bar flat → 0 order
   (perilaku benar, tapi menunjukkan skenario 0-trade itu nyata).
   Dampak: 0 trade = gagal guardrail ≥1 trade → peringkat di
   bawah semua entry yang memenuhi bar, tanpa hadiah. Tidak ada
   perbaikan murah yang terbukti: semua varian cepat yang diuji
   builder (skalp 10–25/40–60, Donchian, Bollinger) merugi di dev
   karena whipsaw + biaya round trip ~26–42 bps. Menurunkan
   filter konfirmasi tanpa backtest ulang berisiko merusak dev
   PnL yang sudah positif. Penilaian tester: risiko ini melekat
   pada strategi dan diterima apa adanya; **bukan alasan menahan
   submit**.
3. **Konsentrasi PnL pada satu swing (klaim builder, tidak
   direproduksi independen).** Builder melaporkan blok jam ke-15
   +$14,47 = 77% total PnL. Grade-local tidak menampilkan rincian
   per-blok, jadi angka per-blok ini TIDAK diverifikasi independen
   oleh tester (total +$18,87-nya terverifikasi persis). Dampak:
   bila swing setara terlewat di race (mis. entry ditolak slippage
   >1% dan retry 1 bar gagal), sebagian besar PnL hilang. Mitigasi
   yang sudah ada: retry 1x; SL −0,6% membatasi kerugian per trade.
   Bukan cacat kode — catatan risiko yang jujur.

### KECIL

1. **`BPS` di-import di `main.ts` tapi tidak dipakai** (baris 35;
   semua ambang memakai konstanta `_BPS` sendiri). Tidak
   berpengaruh pada perilaku (type-stripping membuangnya).
   Perbaikan sebaris, tidak wajib sebelum submit.
2. **TP/SL diukur dari close keputusan, bukan harga fill.**
   Fill terjadi di open berikutnya (bisa bergeser s.d. cap slippage
   1%), jadi TP/SL efektif dari harga fill sedikit berbeda. Hasil
   grade-local (+$18,87) SUDAH memakai fill nyata, jadi ini hanya
   catatan desain, bukan cacat.
3. **Kit lokal level 74, situs level 76.** Check menyarankan
   download ulang kit sebelum submit (`curl …/kit | tar xz`).
   Grade-local berjalan normal di kit ini; parent sebaiknya
   memakai kit terbaru untuk langkah bundle/submit.

## Yang TIDAK diverifikasi tester

- Rincian PnL per-blok jam (lihat SEDANG-3) — butuh action log
  mentah yang tidak dicetak grade-local.
- Uji edge sintetis builder (flat / bar hilang / crash-recovery):
  tidak diulang; perilaku 0-order di harga datar konsisten dengan
  logika cross + filter yang dibaca di `main.ts`.
- Perilaku di race window (harga belum ada — tidak mungkin diuji).
- Langkah submit (repo GitHub, bundle transkrip, push, submit):
  di luar tugas tester.

## Rekomendasi

**Submit apa adanya** (setelah langkah push/bundle oleh parent,
termasuk keputusan `.makefun/owner.json` untuk `repo_owner`).
Tidak ada perbaikan kode yang direkomendasikan sebelum submit:
setiap perubahan parameter membatalkan verifikasi dev PnL di atas
dan butuh grade-local + check ulang, sementara deadline entry
1 Des 2026 04:48 WIB sudah dekat dan tidak ada bukti varian lain
lebih baik di dev window.
