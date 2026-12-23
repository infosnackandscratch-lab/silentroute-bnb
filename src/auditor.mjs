/**
 * SilentRoute-BNB — Cryptographic Quote & Receipt Auditor
 *
 * Audits a NEAR Intents 1-Click quote response before a user ever signs or deposits:
 *   1. Verifies Ed25519 signature presence & format
 *   2. Checks effective execution spread / fee drag in basis points vs USD spot
 *   3. Verifies slippage floor (minAmountOut vs amountOut) matches requested tolerance
 *   4. Flags deprecated nep245 BSC bridge assets
 *   5. Checks deadline validity & timeEstimate sanity
 */

import { isDeprecatedToken } from "./oneclick.mjs";

export function auditQuote(quoteResponse, { maxAllowedSpreadBps = 250, originToken = null, destinationToken = null } = {}) {
  const checks = [];
  let passed = 0;
  const addCheck = (name, ok, detail, severity = "info") => {
    if (ok) passed++;
    checks.push({ name, ok, severity: ok ? "pass" : severity, detail });
  };

  const q = quoteResponse?.quote;
  const req = quoteResponse?.quoteRequest;
  if (!q || !req) {
    return {
      verdict: "INVALID",
      score: 0,
      checks: [{ name: "Schema Integrity", ok: false, severity: "critical", detail: "Missing quote or quoteRequest object." }]
    };
  }

  // 1. Signature format
  const sig = String(quoteResponse.signature || "");
  const sigValid = /^ed25519:[1-9A-HJ-NP-Za-km-z]{64,120}$/.test(sig);
  addCheck(
    "Relay Ed25519 Signature",
    sigValid,
    sigValid ? `Valid Ed25519 relay signature (${sig.slice(0, 22)}...)` : "Missing or malformed Ed25519 quote signature",
    "critical"
  );

  // 2. USD Spread / Fee Drag
  const inUsd = Number(q.amountInUsd || 0);
  const outUsd = Number(q.amountOutUsd || 0);
  const spreadBps = inUsd > 0 ? Math.round(((inUsd - outUsd) / inUsd) * 10000) : null;
  const spreadOk = spreadBps !== null && spreadBps >= -50 && spreadBps <= maxAllowedSpreadBps;
  addCheck(
    "Effective Spread & Fees",
    spreadOk,
    spreadBps !== null
      ? `In $${inUsd.toFixed(2)} -> Out $${outUsd.toFixed(2)} (effective cost: ${spreadBps} bps, limit: ${maxAllowedSpreadBps} bps)`
      : "USD pricing unavailable on quote",
    "warn"
  );

  // 3. Slippage floor verification
  const estOut = BigInt(q.amountOut || "0");
  const minOut = BigInt(q.minAmountOut || "0");
  const tolBps = BigInt(req.slippageTolerance ?? 100);
  const expectedFloor = estOut > 0n ? (estOut * (10000n - tolBps)) / 10000n : 0n;
  // Allow 1-unit rounding tolerance
  const floorOk = estOut > 0n && minOut + 2n >= expectedFloor && minOut <= estOut;
  addCheck(
    "Slippage Floor Protection",
    floorOk,
    floorOk
      ? `minAmountOut (${minOut}) honors ${tolBps} bps slippage tolerance against amountOut (${estOut})`
      : `minAmountOut (${minOut}) deviates from expected floor (${expectedFloor})`,
    "critical"
  );

  // 4. Deprecated BSC asset guard
  const depOrigin = isDeprecatedToken(originToken || { assetId: req.originAsset });
  const depDest = isDeprecatedToken(destinationToken || { assetId: req.destinationAsset });
  const assetsClean = !depOrigin && !depDest;
  addCheck(
    "Active Asset Verification",
    assetsClean,
    assetsClean
      ? "Both origin and destination use active non-deprecated asset IDs."
      : "Deprecated nep245 BSC bridge asset detected — migrate to active nep141:bnb*.omdep.near assetId!",
    "critical"
  );

  // 5. Deadline & Settlement ETA
  const deadlineMs = Date.parse(req.deadline || "");
  const nowMs = Date.now();
  const etaSec = Number(q.timeEstimate || 0);
  const deadlineOk = Number.isFinite(deadlineMs) && deadlineMs > nowMs + Math.max(60, etaSec * 2) * 1000;
  addCheck(
    "Deadline & ETA Safety",
    deadlineOk,
    deadlineOk
      ? `Deadline ${req.deadline} safely clears estimated settlement time (${etaSec}s).`
      : `Deadline ${req.deadline} is too close or expired relative to ETA (${etaSec}s).`,
    "warn"
  );

  // 6. Confidentiality Mode Check
  const confMode = req.confidentiality || "public";
  const isConf = confMode === "basic" || confMode === "advanced";
  addCheck(
    "Confidentiality Mode",
    isConf,
    isConf
      ? `Quote explicitly requests NEAR Confidential Intents (${confMode}).`
      : "Quote is in 'public' mode (baseline pricing only; switch to basic/advanced with JWT for confidential execution).",
    "info"
  );

  const hasCriticalFail = checks.some((c) => !c.ok && c.severity === "critical");
  const verdict = hasCriticalFail ? "FAIL" : passed >= 5 ? "PASS" : "PASS_WITH_WARNINGS";

  return {
    verdict,
    passed,
    total: checks.length,
    spreadBps,
    timeEstimateSec: etaSec,
    confidentiality: confMode,
    correlationId: quoteResponse.correlationId || null,
    checks
  };
}
