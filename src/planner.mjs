/**
 * SilentRoute-BNB — Zero-Custody Confidential Split-Intent Planner
 *
 * Compiles a single linkable BNB Chain swap/payment into an unlinkable multi-tranche
 * NEAR Confidential Intents execution plan with:
 *   - Non-uniform, clean-bucketed tranche sizes (breaks 1:1 amount matching)
 *   - Randomized jittered execution delays (breaks block-timestamp correlation)
 *   - Confidential INTENTS balance staging + optional distinct exit addresses
 *   - Spec-compliant 1-Click API JSON payloads (confidentiality: "advanced" | "basic")
 */

import crypto from "node:crypto";
import { buildQuoteRequest, toBaseUnits, fromBaseUnits } from "./oneclick.mjs";
import { scoreRoutePrivacy } from "./privacy.mjs";

function deterministicOrRandom(seed) {
  if (seed === undefined || seed === null) {
    return () => crypto.randomBytes(4).readUInt32BE(0) / 0xffffffff;
  }
  let state = Number(seed) >>> 0 || 1337;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

/**
 * Split a total base-unit amount into N non-uniform clean tranches that sum exactly to total.
 */
export function splitIntoTranches(totalAmountStr, decimals, trancheCount = 3, seed = null) {
  const count = Math.max(1, Math.min(5, Number(trancheCount) || 3));
  const totalBase = BigInt(toBaseUnits(totalAmountStr, decimals));
  if (totalBase <= 0n) throw new Error("Total amount must be greater than zero");
  if (count === 1) return [{ base: totalBase.toString(), formatted: fromBaseUnits(totalBase.toString(), decimals, 6) }];

  const rand = deterministicOrRandom(seed);
  // Generate skewed weights so tranches are never equal (equal splits are trivially clustered!)
  const weights = [];
  for (let i = 0; i < count; i++) {
    weights.push(0.18 + rand() * 0.65);
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);

  // Round intermediate tranches to 2 decimal places when amount is large enough for clean bucketing
  const bucketStep = decimals >= 2 ? 10n ** BigInt(decimals - 2) : 1n;
  const tranches = [];
  let allocated = 0n;

  for (let i = 0; i < count - 1; i++) {
    const shareBps = BigInt(Math.max(1000, Math.round((weights[i] / weightSum) * 10000)));
    let part = (totalBase * shareBps) / 10000n;
    if (totalBase >= bucketStep * BigInt(count * 4)) {
      const snapped = (part / bucketStep) * bucketStep;
      if (snapped > 0n) part = snapped;
    }
    if (allocated + part >= totalBase) {
      part = (totalBase - allocated) / 2n;
    }
    allocated += part;
    tranches.push(part);
  }
  tranches.push(totalBase - allocated);

  return tranches.map((b) => ({
    base: b.toString(),
    formatted: fromBaseUnits(b.toString(), decimals, 6)
  }));
}

/**
 * Generate a complete Confidential Split-Intent execution plan + before/after privacy score comparison.
 */
export function buildConfidentialPlan({
  originToken,
  destinationToken,
  amountFormatted,
  refundTo,
  recipient,
  intentsAccount = "",
  trancheCount = 3,
  confidentiality = "advanced",
  slippageTolerance = 100,
  minDelaySec = 180,
  maxDelaySec = 720,
  rebates = undefined,
  seed = null
}) {
  const rand = deterministicOrRandom(seed);
  const splits = splitIntoTranches(amountFormatted, originToken.decimals, trancheCount, seed);
  const stageToIntents = Boolean(intentsAccount);

  let cumulativeDelaySec = 0;
  const steps = splits.map((tranche, idx) => {
    if (idx > 0) {
      const jitter = Math.round(minDelaySec + rand() * (maxDelaySec - minDelaySec));
      cumulativeDelaySec += jitter;
    }
    const targetRecipient = stageToIntents ? intentsAccount : recipient;
    const targetRecipientType = stageToIntents ? "INTENTS" : "DESTINATION_CHAIN";
    const deadlineMinutes = Math.max(30, Math.ceil(cumulativeDelaySec / 60) + 30);

    const payload = buildQuoteRequest({
      originAsset: originToken.assetId,
      destinationAsset: destinationToken.assetId,
      amount: tranche.base,
      refundTo,
      recipient: targetRecipient,
      depositType: "ORIGIN_CHAIN",
      refundType: "ORIGIN_CHAIN",
      recipientType: targetRecipientType,
      slippageTolerance,
      confidentiality,
      deadlineMinutes,
      dry: true,
      rebates
    });

    return {
      trancheIndex: idx + 1,
      amountFormatted: tranche.formatted,
      amountBase: tranche.base,
      estimatedUsd: originToken.price ? Number((Number(tranche.formatted) * originToken.price).toFixed(2)) : null,
      delaySeconds: cumulativeDelaySec,
      delayLabel: cumulativeDelaySec === 0 ? "T+0m (immediate)" : `T+${Math.round(cumulativeDelaySec / 60)}m (${cumulativeDelaySec}s)`,
      stage: stageToIntents ? "Deposit BSC -> Confidential INTENTS Balance (intents.far)" : "Direct Confidential Split Route",
      quoteRequest: payload
    };
  });

  const naiveScore = scoreRoutePrivacy({
    confidentiality: "public",
    refundTo,
    recipient,
    recipientType: "DESTINATION_CHAIN",
    originChain: originToken.blockchain,
    destinationChain: destinationToken.blockchain,
    amountFormatted,
    trancheCount: 1,
    maxDelaySeconds: 0
  });

  const hardenedScore = scoreRoutePrivacy({
    confidentiality,
    refundTo,
    recipient: stageToIntents ? intentsAccount : recipient,
    recipientType: stageToIntents ? "INTENTS" : "DESTINATION_CHAIN",
    originChain: originToken.blockchain,
    destinationChain: destinationToken.blockchain,
    amountFormatted: splits[0].formatted,
    trancheCount: splits.length,
    maxDelaySeconds: cumulativeDelaySec
  });

  return {
    planId: `sr-${crypto.createHash("sha256").update(JSON.stringify({ o: originToken.assetId, d: destinationToken.assetId, a: amountFormatted, n: splits.length })).digest("hex").slice(0, 10)}`,
    origin: { symbol: originToken.symbol, blockchain: originToken.blockchain, assetId: originToken.assetId },
    destination: { symbol: destinationToken.symbol, blockchain: destinationToken.blockchain, assetId: destinationToken.assetId },
    totalAmountFormatted: amountFormatted,
    totalEstimatedUsd: originToken.price ? Number((Number(amountFormatted) * originToken.price).toFixed(2)) : null,
    confidentiality,
    stageToIntents,
    trancheCount: splits.length,
    totalWindowSeconds: cumulativeDelaySec,
    privacyLift: {
      before: naiveScore.totalScore,
      beforeGrade: naiveScore.grade,
      after: hardenedScore.totalScore,
      afterGrade: hardenedScore.grade,
      delta: hardenedScore.totalScore - naiveScore.totalScore
    },
    naiveAudit: naiveScore,
    hardenedAudit: hardenedScore,
    steps
  };
}
