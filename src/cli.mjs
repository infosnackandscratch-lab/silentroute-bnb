#!/usr/bin/env node
/**
 * SilentRoute-BNB CLI
 * Zero-custody Confidential Intent Router, Split Planner & Receipt Auditor for BNB Smart Chain
 */

import {
  fetchTokens,
  filterActiveTokens,
  buildQuoteRequest,
  requestQuote,
  toBaseUnits
} from "./oneclick.mjs";
import { scoreRoutePrivacy } from "./privacy.mjs";
import { buildConfidentialPlan } from "./planner.mjs";
import { auditQuote } from "./auditor.mjs";
import { SAMPLE_TOKENS, SAMPLE_LIVE_QUOTE, OFFLINE_SNAPSHOT_META } from "./fixtures.mjs";

const DEFAULT_EVM_A = "0x742d35Cc6634C0532925a3b844Bc454e4438f44e";
const DEFAULT_EVM_B = "0x8ba1f109551bD432803012645Ac136ddd64DBA72";

function parseArgs(argv) {
  const cmd = argv[0] || "help";
  const flags = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      if (v !== undefined) {
        flags[k] = v;
      } else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
        flags[k] = argv[++i];
      } else {
        flags[k] = true;
      }
    }
  }
  return { cmd, flags };
}

function findToken(tokens, spec) {
  const s = String(spec || "").toLowerCase();
  const [chain, sym] = s.includes(":") ? s.split(":") : [null, s];
  return tokens.find((t) => {
    const matchSym = t.symbol.toLowerCase() === sym;
    const matchChain = !chain || t.blockchain.toLowerCase() === chain;
    return matchSym && matchChain;
  });
}

async function loadTokens(offline) {
  if (offline) {
    return { tokens: SAMPLE_TOKENS, isOffline: true };
  }
  try {
    const raw = await fetchTokens();
    return { tokens: filterActiveTokens(raw), isOffline: false, totalRaw: raw.length };
  } catch (err) {
    console.error(`[warn] Live API unavailable (${err.message}) — falling back to OFFLINE SAMPLE SNAPSHOT (${OFFLINE_SNAPSHOT_META.capturedAt})`);
    return { tokens: SAMPLE_TOKENS, isOffline: true };
  }
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2));
  const jsonOut = Boolean(flags.json);
  const offline = Boolean(flags.offline);

  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    console.log(`SilentRoute-BNB v1.0.0 — Confidential Intent Router & Privacy Auditor for BNB Chain
Built by NullTrace Labs | Powered by NEAR Confidential Intents (1-Click API)

Commands:
  tokens [--chain bsc] [--offline] [--json]
      List active (non-deprecated) NEAR Intents tokens on BNB Chain or all chains.

  quote [--from bsc:BNB] [--to eth:USDC] [--amount 0.1] [--mode advanced|basic|public] [--json]
      Fetch a live dry-run 1-Click quote + run full cryptographic & spread audit.
      (Uses NEAR_INTENTS_JWT for basic/advanced, or falls back to live public baseline.)

  plan  [--from bsc:BNB] [--to eth:USDC] [--amount 0.5] [--tranches 3] [--intents-account vault.near] [--mode advanced] [--json]
      Compile an anti-correlation multi-tranche Confidential Split-Intent plan with before/after privacy scores.

  smoke
      Run end-to-end live read-only verification against 1click.chaindefuser.com (zero funds, zero keys).
`);
    return;
  }

  if (cmd === "tokens") {
    const { tokens, isOffline } = await loadTokens(offline);
    const list = flags.chain ? tokens.filter((t) => t.blockchain.toLowerCase() === String(flags.chain).toLowerCase()) : tokens;
    if (jsonOut) {
      console.log(JSON.stringify({ isOffline, count: list.length, tokens: list }, null, 2));
      return;
    }
    console.log(`SilentRoute-BNB | Active Tokens (${isOffline ? "OFFLINE SAMPLE" : "LIVE 1CLICK API"}) — ${list.length} shown`);
    for (const t of list.slice(0, 25)) {
      console.log(`  [${t.blockchain.toUpperCase().padEnd(6)}] ${t.symbol.padEnd(8)} $${Number(t.price || 0).toFixed(4).padStart(10)}  ${t.assetId}`);
    }
    return;
  }

  if (cmd === "quote") {
    const { tokens, isOffline } = await loadTokens(offline);
    const origin = findToken(tokens, flags.from || "bsc:BNB");
    const dest = findToken(tokens, flags.to || "eth:USDC");
    if (!origin || !dest) {
      throw new Error(`Unknown token pair: from=${flags.from || "bsc:BNB"} to=${flags.to || "eth:USDC"}`);
    }
    const amountStr = String(flags.amount || "0.1");
    const mode = String(flags.mode || "advanced");
    const refundTo = String(flags.refund || DEFAULT_EVM_A);
    const recipient = String(flags.recipient || DEFAULT_EVM_B);

    let quoteRes;
    if (isOffline) {
      quoteRes = { ok: true, mode: "public", fallbackUsed: true, authRequired: false, response: SAMPLE_LIVE_QUOTE };
    } else {
      const req = buildQuoteRequest({
        originAsset: origin.assetId,
        destinationAsset: dest.assetId,
        amount: toBaseUnits(amountStr, origin.decimals),
        refundTo,
        recipient,
        confidentiality: mode,
        dry: true
      });
      quoteRes = await requestQuote(req, { fallbackToPublic: true });
    }

    const audit = quoteRes.ok ? auditQuote(quoteRes.response, { originToken: origin, destinationToken: dest }) : null;
    const privacy = scoreRoutePrivacy({
      confidentiality: mode,
      refundTo,
      recipient,
      originChain: origin.blockchain,
      destinationChain: dest.blockchain,
      amountFormatted: amountStr,
      trancheCount: 1,
      maxDelaySeconds: 0
    });

    if (jsonOut) {
      console.log(JSON.stringify({ isOffline, quote: quoteRes, audit, privacy }, null, 2));
      return;
    }

    console.log(`SilentRoute-BNB | Quote & Audit (${isOffline ? "OFFLINE SAMPLE" : "LIVE 1CLICK API"})`);
    console.log(`Route:   ${amountStr} ${origin.blockchain.toUpperCase()}:${origin.symbol} -> ${dest.blockchain.toUpperCase()}:${dest.symbol}`);
    if (quoteRes.authRequired && quoteRes.fallbackUsed) {
      console.log(`Notice:  Requested '${quoteRes.requestedMode}' requires NEAR_INTENTS_JWT (HTTP 401). Showing live 'public' baseline pricing + ready-to-auth confidential payload.`);
    }
    if (quoteRes.ok && quoteRes.response?.quote) {
      const q = quoteRes.response.quote;
      console.log(`Pricing: ${q.amountInFormatted} ${origin.symbol} ($${Number(q.amountInUsd).toFixed(2)}) -> ${q.amountOutFormatted} ${dest.symbol} ($${Number(q.amountOutUsd).toFixed(2)}) | ETA: ${q.timeEstimate}s`);
      console.log(`Audit:   ${audit.verdict} (${audit.passed}/${audit.total} checks) | Spread: ${audit.spreadBps} bps`);
      console.log(`Privacy: ${privacy.totalScore}/100 — ${privacy.grade} (single-tranche)`);
    } else {
      console.log(`Quote failed (HTTP ${quoteRes.status}): ${JSON.stringify(quoteRes.response)}`);
    }
    return;
  }

  if (cmd === "plan") {
    const { tokens, isOffline } = await loadTokens(offline);
    const origin = findToken(tokens, flags.from || "bsc:BNB");
    const dest = findToken(tokens, flags.to || "eth:USDC");
    if (!origin || !dest) {
      throw new Error(`Unknown token pair: from=${flags.from || "bsc:BNB"} to=${flags.to || "eth:USDC"}`);
    }
    const plan = buildConfidentialPlan({
      originToken: origin,
      destinationToken: dest,
      amountFormatted: String(flags.amount || "0.5"),
      refundTo: String(flags.refund || DEFAULT_EVM_A),
      recipient: String(flags.recipient || DEFAULT_EVM_B),
      intentsAccount: String(flags["intents-account"] || "nulltrace-vault.near"),
      trancheCount: Number(flags.tranches || 3),
      confidentiality: String(flags.mode || "advanced"),
      seed: flags.seed ? Number(flags.seed) : null
    });

    if (jsonOut) {
      console.log(JSON.stringify({ isOffline, plan }, null, 2));
      return;
    }

    console.log(`SilentRoute-BNB | Confidential Split-Intent Plan [${plan.planId}]`);
    console.log(`Route:   ${plan.totalAmountFormatted} ${origin.blockchain.toUpperCase()}:${origin.symbol} ($${plan.totalEstimatedUsd}) -> ${dest.blockchain.toUpperCase()}:${dest.symbol}`);
    console.log(`Mode:    NEAR Confidential Intents (${plan.confidentiality}) | Staged to INTENTS: ${plan.stageToIntents ? "YES" : "NO"}`);
    console.log(`Privacy: ${plan.privacyLift.before}/100 (${plan.privacyLift.beforeGrade})  ==>  ${plan.privacyLift.after}/100 (${plan.privacyLift.afterGrade})  [+${plan.privacyLift.delta} pts]`);
    console.log(`Tranches (${plan.trancheCount}, window ${Math.round(plan.totalWindowSeconds / 60)}m):`);
    for (const s of plan.steps) {
      console.log(`  #${s.trancheIndex} | ${s.amountFormatted.padStart(10)} ${origin.symbol} ($${String(s.estimatedUsd ?? "?").padStart(6)}) | ${s.delayLabel.padEnd(20)} | ${s.stage}`);
    }
    return;
  }

  if (cmd === "smoke") {
    console.log("=== SilentRoute-BNB Live Read-Only Smoke Test ===");
    const rawTokens = await fetchTokens();
    const activeBsc = filterActiveTokens(rawTokens, "bsc");
    const chains = new Set(rawTokens.map((t) => t.blockchain));
    console.log(`[1/3] GET /v0/tokens OK: ${rawTokens.length} total tokens, ${chains.size} blockchains, ${activeBsc.length} active BSC assets`);

    const bnb = activeBsc.find((t) => t.symbol === "BNB");
    const ethUsdc = filterActiveTokens(rawTokens, "eth").find((t) => t.symbol === "USDC");
    const req = buildQuoteRequest({
      originAsset: bnb.assetId,
      destinationAsset: ethUsdc.assetId,
      amount: toBaseUnits("0.1", bnb.decimals),
      refundTo: DEFAULT_EVM_A,
      recipient: DEFAULT_EVM_B,
      confidentiality: "advanced",
      dry: true
    });
    const quoteRes = await requestQuote(req, { fallbackToPublic: true });
    if (!quoteRes.ok) {
      throw new Error(`Live quote failed with HTTP ${quoteRes.status}`);
    }
    const audit = auditQuote(quoteRes.response, { originToken: bnb, destinationToken: ethUsdc });
    console.log(`[2/3] POST /v0/quote OK (HTTP ${quoteRes.status}): 0.1 BNB -> ${quoteRes.response.quote.amountOutFormatted} ETH:USDC | Audit: ${audit.verdict} (${audit.passed}/${audit.total}) | Spread: ${audit.spreadBps} bps`);
    console.log(`      Confidential 'advanced' auth check: ${quoteRes.authRequired ? "Verified HTTP 401 guard (requires NEAR_INTENTS_JWT)" : "Authenticated live"}`);

    const plan = buildConfidentialPlan({
      originToken: bnb,
      destinationToken: ethUsdc,
      amountFormatted: "0.5",
      refundTo: DEFAULT_EVM_A,
      recipient: DEFAULT_EVM_B,
      intentsAccount: "nulltrace-vault.near",
      trancheCount: 3,
      confidentiality: "advanced",
      seed: 42
    });
    console.log(`[3/3] Split-Intent Plan OK [${plan.planId}]: Privacy ${plan.privacyLift.before} -> ${plan.privacyLift.after}/100 (+${plan.privacyLift.delta} pts) across ${plan.trancheCount} tranches`);
    console.log("=== ALL LIVE SMOKE CHECKS PASSED ===");
    return;
  }

  throw new Error(`Unknown command "${cmd}". Run with --help.`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
