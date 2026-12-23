# SilentRoute-BNB

**Zero-custody Confidential Intent Router, Anti-Correlation Split Planner & Cryptographic Receipt Auditor for BNB Smart Chain — powered by NEAR Confidential Intents.**

Built by **NullTrace Labs** for the **BNB Privacy Hackathon — NEAR Intents (Confidential Intents) Track ($10,000 USD)** (Nomination: **Confidential DeFi & Payments**).

- **Live Web App (GitHub Pages):** `https://infosnackandscratch-lab.github.io/silentroute-bnb/`
- **Playable Demo Video:** `https://infosnackandscratch-lab.github.io/silentroute-bnb/demo.html`
- **Zero Custody / Zero Keys:** Private keys never touch SilentRoute-BNB. All API calls default to read-only `dry: true` previews.

---

## Why SilentRoute-BNB Exists (The Threat Model)

**NEAR Confidential Intents** shields balances, swaps, and transfers on `intents.far` (a permissioned NEAR shard with no public RPC), keeping intermediate intent activity off the public NEAR chain.

However, as NEAR Intents' own security documentation explicitly warns:
> *Cross-chain deposits and withdrawals are public on their own chains and can be matched by amount and timing.*

When a BNB Smart Chain treasury, DAO contributor, or DeFi user moves BNB/USDT/USDC through a single cross-chain intent:
1. **Amount Fingerprinting** — An exact input (e.g. `0.137429 BNB`) produces a unique output dollar value that is trivially matched 1:1 across chains.
2. **Timing Correlation** — A single atomic swap settling in ~40 seconds links the BNB Chain deposit block to the destination withdrawal block.
3. **Address Reuse** — Setting `refundTo === recipient` creates deterministic on-chain linkage.
4. **Legacy Asset Pitfalls** — 1-Click lists both deprecated `nep245` BSC bridge tokens and active `nep141:bnb*.omdep.near` assets.

**SilentRoute-BNB closes this last-mile correlation gap** by combining live NEAR Intents 1-Click API integration with a 5-factor anti-correlation privacy scorer, a multi-tranche Confidential Split-Intent compiler, and an Ed25519 quote auditor.

---

## Architecture

```mermaid
flowchart LR
    U[BNB Chain User / Treasury] --> CLI[SilentRoute-BNB CLI & Web App]
    CLI -->|GET /v0/tokens| OC[NEAR Intents 1-Click API]
    CLI -->|POST /v0/quote dry=true| OC
    OC -->|235 Tokens / 9 Active BSC / Signed Ed25519 Quote| AUD[Cryptographic Quote Auditor]
    AUD --> SCR[5-Factor Anti-Correlation Scorer]
    SCR --> PLN[Confidential Split-Intent Planner]
    PLN -->|Tranche 1..N: Non-uniform amounts + Jittered delays| CONF[NEAR Confidential Intents intents.far]
    CONF -->|Staged INTENTS Balance or Shielded Exit| EXIT[Unlinkable Cross-Chain Settlement]
```

---

## What Is Ready Today (Verified Live)

| Capability | Status | Live Verification |
|---|---|---|
| Live NEAR Intents 1-Click Token Discovery | **Working Live** | `GET https://1click.chaindefuser.com/v0/tokens` → **200 OK** (235 tokens, 39 chains, 9 active BSC assets, auto-filters 7 deprecated `nep245` BSC entries) |
| Live Dry-Run Quote & Ed25519 Audit | **Working Live** | `POST https://1click.chaindefuser.com/v0/quote` → **201 Created** (verified `0.1 BNB → 44.546536 ETH:USDC`, 108 bps spread, valid `ed25519:` signature) |
| NEAR Confidential Intents (`basic` / `advanced`) | **Spec-Verified** | Supports `NEAR_INTENTS_JWT` Bearer auth for live `basic`/`advanced` quotes + graceful HTTP 401 guard with live `public` pricing baseline + confidential `rebates` validation |
| 5-Factor Anti-Correlation Privacy Scorer | **Working Live** | Scores Confidentiality Tier, Address Unlinkability, Amount Entropy, Timing Decorrelation, and Destination Anonymity Set (0–100) |
| Multi-Tranche Split-Intent Planner | **Working Live** | Exact BigInt conservation across 2–5 non-uniform clean tranches with randomized jittered delays and `INTENTS` staging (lifts privacy score from **42/100 → 99/100**) |
| Zero-Backend Interactive Web App | **Working Live** | Self-contained `docs/index.html` ready for GitHub Pages with live 1-Click API fetch + clearly labeled offline fallback |

---

## Quickstart (Zero Dependencies — Node.js >= 20)

```bash
# 1. Run deterministic unit test suite (8 tests, zero network required)
npm test

# 2. Run live read-only smoke test against https://1click.chaindefuser.com
npm run smoke

# 3. List active (non-deprecated) BNB Smart Chain assets on NEAR Intents
node src/cli.mjs tokens --chain bsc

# 4. Fetch a live dry-run quote + cryptographic audit
node src/cli.mjs quote --from bsc:BNB --to eth:USDC --amount 0.1 --mode advanced

# 5. Compile a 3-tranche Confidential Split-Intent plan
node src/cli.mjs plan --from bsc:BNB --to eth:USDC --amount 0.5 --tranches 3 --intents-account nulltrace-vault.near --mode advanced
```

To fetch authenticated `basic` or `advanced` confidential quotes directly from 1-Click, set `NEAR_INTENTS_JWT=<your-jwt>` in your environment. Without a JWT, SilentRoute-BNB automatically verifies the 401 confidential guard, fetches live `public` baseline pricing, and outputs the ready-to-submit `advanced` confidential JSON payload.

---

## Project Structure

- `src/oneclick.mjs` — Live NEAR Intents 1-Click API client, BigInt unit converters, deprecated `nep245` BSC asset filter, `rebates` & `confidentiality` validator.
- `src/privacy.mjs` — 5-factor Anti-Correlation Privacy Risk Scorer (0–100).
- `src/planner.mjs` — Multi-tranche Confidential Split-Intent compiler with randomized jittered scheduling.
- `src/auditor.mjs` — 6-point Cryptographic Quote & Receipt Auditor (Ed25519 signature, USD spread bps, slippage floor, deadline safety, active asset check).
- `src/cli.mjs` — Zero-dependency CLI (`tokens`, `quote`, `plan`, `smoke`).
- `docs/index.html` & `docs/demo.html` — GitHub Pages interactive web app and playable demo video page.
- `test/silentroute.test.mjs` — 8 deterministic `node:test` unit tests.

---

## License

MIT License — Copyright (c) 2026 **NullTrace Labs**.
