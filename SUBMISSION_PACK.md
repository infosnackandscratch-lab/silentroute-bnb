# HackQuest Submission Pack — SilentRoute-BNB

**Hackathon:** BNB Privacy Hackathon (HackQuest)
**Track:** NEAR Intents — Confidential Intents ($10,000 USD)
**Nomination:** Confidential DeFi / Confidential Payments
**Deadline:** Jan 16, 2027 00:59 CET (Jan 15, 2027 23:59 UTC)
**Team / Builder:** NullTrace Labs (`infosnackandscratch-lab`)

---

## Copy-Paste HackQuest Fields

- **Project Name:** `SilentRoute-BNB`
- **Tagline (1 line):** Zero-custody Confidential Intent Router, Anti-Correlation Split Planner & Receipt Auditor for BNB Smart Chain powered by NEAR Confidential Intents.
- **Project Codebase:** `https://github.com/infosnackandscratch-lab/silentroute-bnb`
- **App Website:** `https://infosnackandscratch-lab.github.io/silentroute-bnb/`
- **Video Pitch:** `https://infosnackandscratch-lab.github.io/silentroute-bnb/demo.html` (MP4: `docs/silentroute-bnb-demo.mp4`)
- **X Post Link:** *(Publish the draft below manually after user approval, then paste URL)*

### Full Description (HackQuest)
SilentRoute-BNB solves the last-mile correlation leak on BNB Smart Chain when using NEAR Confidential Intents.

While NEAR Confidential Intents shields balances, swaps, and transfers on the `intents.far` private shard, cross-chain deposits on BNB Chain and withdrawals on destination chains remain public and can be linked by amount fingerprinting, block-timestamp correlation, and address reuse.

SilentRoute-BNB provides a zero-custody CLI, SDK, and interactive web app that:
1. Connects live to the NEAR Intents 1-Click API (`1click.chaindefuser.com/v0/tokens` & `/v0/quote`), discovering 235 tokens across 39 chains and automatically filtering deprecated `nep245` BSC bridge tokens in favor of active `nep141:bnb*.omdep.near` assets.
2. Scores any BNB Chain intent route (0–100) across 5 anti-correlation factors: Confidentiality Tier (`public`/`basic`/`advanced`), Address Unlinkability, Amount Fingerprint Entropy, Timing Decorrelation, and Destination Anonymity Set.
3. Compiles single leaky swaps into non-uniform, clean-bucketed multi-tranche Confidential Split-Intent plans staged into `INTENTS` confidential balances with randomized jittered delays (lifting privacy from 42/100 to 99/100).
4. Cryptographically audits live 1-Click quotes before signing (verifying Ed25519 relay signature format, effective USD spread in bps, `minAmountOut` slippage floor, and deadline safety).

Zero private keys ever touch SilentRoute-BNB, and all tests (8/8 unit tests + live read-only 1-Click API smoke test) pass out of the box with zero external dependencies.

---

## X Post Draft (NOT POSTED — Requires User Approval)

> Built **SilentRoute-BNB** for the #BNBPrivacyHackathon (NEAR Intents — Confidential Intents track)!
>
> NEAR Confidential Intents keeps swaps off public NEAR on `intents.far` — SilentRoute-BNB hardens the public BNB Chain edges against amount, timing & address correlation:
> - Live 1-Click API quotes & active BSC token filter
> - 5-factor Anti-Correlation Privacy Scorer (42 → 99/100)
> - Zero-custody multi-tranche Confidential Split-Intent Planner
> - Ed25519 Quote & Spread Auditor
>
> Try it live: https://infosnackandscratch-lab.github.io/silentroute-bnb/
> Code: https://github.com/infosnackandscratch-lab/silentroute-bnb
>
> @BNBCHAIN @NEARProtocol @hackquest_
