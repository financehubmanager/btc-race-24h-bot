# SIM-JUDGE REPORT — BTC Race 24h (adaptasi objektif, tanpa panggilan Gemini)

- Bounty: `btc-race-24h-20261130-0200` ($100, 50 tempat; entries tutup 1 Des 2026 04:48 WIB; race 24 jam mulai ~05:03 WIB 1 Des; tanpa blind rounds)
- Tanggal: 30 Nov 2026 ~10:30 WIB
- Model proxy: TIDAK ADA panggilan Gemini — bounty program/v1 dengan scorer objektif (bars-replay/v1: dev gate PnL > 0 + hasil race live), bukan juri pairwise. Adaptasi sama seperti Vibration Trend 29 Nov: duel objektif NEW vs baseline yang diukur tester independen, tanpa contact sheet.
- NEW: `~/workspace/makefun/btc-race-24h-bot/` — "Cakrawala Trend" (commit lokal f913880, builder 1dbc7242), EMA(40)/EMA(90) + konfirmasi 0,1%, TP +1,2%, SL -0,6%, retry slippage 1x.
- Tester: subagent d1149867, TEST_REPORT.md commit 9a3f62b — LAYAK SUBMIT, 0 KRITIS.

## Duel objektif (angka grade-local tester, 2 run independen)

| Lawan | Hasil dev (24 jam, 1.440 bar) | NEW menang? |
|---|---|---|
| ema-cross baseline | -$86,30 (58 trade, win 10,3% — whipsaw) | YA (+$105,17) |
| buy-and-hold | -$2,77 | YA (+$21,64) |
| momentum | -$3,26 | YA (+$22,13) |
| **NEW Cakrawala Trend** | **+$18,87 (+1,887%), 6 trade, win 66,7%, max DD 0,78%, fees $2,41** | — |

Dev gate (PnL > 0): LOLOS bermargin. Guardrail race (>=1 trade, DD <= 25%): lolos di dev (6 trade, DD 0,78%). Determinisme: action_log sha256 113b302a... byte-identik 2 run. Kit check: 4 pass / transcripts_present expected fail. Vendor byte-identik kit SDK.

## Verdict: WORTH SUBMIT — win rate 1,00 (3/3 sumbu)

NEW mengungguli ketiga pembanding objektif; filter konfirmasi + TP/SL adalah sumber edge (ema-cross tanpa filter merugi -$86,30 di window yang sama).

## Catatan jujur / risiko yang diterima

- SEDANG-1 tester: `.makefun/owner.json` BELUM ADA di repo dan README tanpa badge — `repo_owner` saat submit hanya lolos lewat file klaim ini atau GitHub login terhubung. Keputusan parent di langkah push (tambahkan owner.json + badge sebelum submit).
- SEDANG-2 tester: risiko 0 trade bila hari race sangat datar (6 trade/1.440 bar dev, exposure 17,8%). Tidak ada perbaikan murah yang terbukti — semua varian cepat builder merugi di dev. Risiko melekat, diterima apa adanya.
- SEDANG-3 tester: konsentrasi PnL (blok jam ke-15 +$14,47 = 77%) tidak bisa direproduksi independen per-blok (grade-local tidak mencetak rincian per-blok); totalnya terverifikasi persis 2 run.
- KECIL: import `BPS` tak terpakai; TP/SL diukur dari close keputusan bukan harga fill (hasil grade sudah memakai fill nyata); kit lokal level 74 vs situs 76 — pertimbangkan unduh ulang kit sebelum bundle/submit.
- Tester merekomendasikan submit apa adanya: perubahan parameter apa pun membatalkan verifikasi dev PnL dan butuh grade ulang, sementara deadline entry 1 Des 04:48 WIB sudah dekat.

## Langkah berikut (parent, bukan tester)

Repo GitHub (buat via PAT bila belum ada) -> push (+ owner.json + README badges) -> bundle -> submit sebelum tutup 1 Des 2026 04:48 WIB. Kit level 74 vs 76: cek ulang sebelum bundle/submit.
