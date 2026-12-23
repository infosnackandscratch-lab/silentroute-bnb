/**
 * SilentRoute-BNB — 5-Factor Anti-Correlation Privacy Risk Scorer (0-100)
 *
 * Addresses the exact threat model documented in NEAR Confidential Intents:
 * While balances, swaps, and transfers on intents.far stay off the public NEAR chain,
 * cross-chain deposits on BNB Chain and withdrawals on destination chains remain public
 * and can be correlated by amount, timing, address reuse, and asset fingerprinting.
 */

const SHIELDED_CHAINS = new Set(["zec", "aleo", "miden", "dash"]);
const HIGH_LIQUIDITY_CHAINS = new Set(["eth", "sol", "base", "arb", "btc", "near", "bsc"]);

/**
 * Compute amount fingerprint score (0-20).
 * Unique exact decimal amounts (e.g. 0.137429 BNB) are trivially linkable across chains.
 * Clean round/common bucketed amounts blend into crowd liquidity.
 */
function scoreAmountEntropy(amountFormatted, trancheCount) {
  const s = String(amountFormatted || "0").trim();
  const frac = (s.split(".")[1] || "").replace(/0+$/, "");
  if (trancheCount >= 3 && frac.length <= 2) {
    return { score: 19, level: "low-risk", note: `Split into ${trancheCount} clean bucketed tranches — strong crowd-blending.` };
  }
  if (trancheCount >= 2 && frac.length <= 2) {
    return { score: 15, level: "moderate", note: `Split into ${trancheCount} clean tranches — reduces exact amount correlation.` };
  }
  if (frac.length <= 1) {
    return { score: 11, level: "moderate", note: "Single round amount — blends better than odd decimals, but still 1:1 matchable." };
  }
  if (frac.length <= 3) {
    return { score: 6, level: "high-risk", note: `Amount "${s}" has ${frac.length} non-zero decimals — moderate amount-fingerprint leak.` };
  }
  return { score: 2, level: "critical", note: `Amount "${s}" has ${frac.length} non-zero decimals — trivially linkable across chains.` };
}

/**
 * Score a BNB Chain -> NEAR Intents route from 0 (fully linkable) to 100 (hardened confidential flow).
 */
export function scoreRoutePrivacy({
  confidentiality = "public",
  refundTo = "",
  recipient = "",
  recipientType = "DESTINATION_CHAIN",
  originChain = "bsc",
  destinationChain = "bsc",
  amountFormatted = "0.1",
  trancheCount = 1,
  maxDelaySeconds = 0
}) {
  const findings = [];
  const recommendations = [];

  // 1. Confidentiality Tier (0-30)
  let tierScore = 4;
  if (confidentiality === "advanced") {
    tierScore = 30;
    findings.push({ factor: "Confidentiality Tier", score: 30, max: 30, status: "pass", detail: "Uses NEAR Confidential Intents (advanced) on intents.far private shard." });
  } else if (confidentiality === "basic") {
    tierScore = 22;
    findings.push({ factor: "Confidentiality Tier", score: 22, max: 30, status: "good", detail: "Uses NEAR Confidential Intents (basic) — hides intermediate intent state off public NEAR." });
    recommendations.push("Upgrade confidentiality from 'basic' to 'advanced' for maximum Confidential Intents protection.");
  } else {
    tierScore = 4;
    findings.push({ factor: "Confidentiality Tier", score: 4, max: 30, status: "fail", detail: "Public intent mode exposes full swap routing & settlement on public NEAR ledger." });
    recommendations.push("Switch confidentiality to 'basic' or 'advanced' to route through NEAR Confidential Intents (intents.far).");
  }

  // 2. Address Unlinkability (0-25)
  const normRefund = String(refundTo || "").trim().toLowerCase();
  const normRecipient = String(recipient || "").trim().toLowerCase();
  let addrScore = 0;
  if (recipientType === "INTENTS") {
    addrScore = 25;
    findings.push({ factor: "Address Unlinkability", score: 25, max: 25, status: "pass", detail: "Settles into a NEAR Intents confidential balance first — no immediate destination-chain withdrawal." });
  } else if (normRefund && normRecipient && normRefund === normRecipient) {
    addrScore = 2;
    findings.push({ factor: "Address Unlinkability", score: 2, max: 25, status: "fail", detail: "refundTo and recipient are identical — deterministic 100% on-chain address linkage." });
    recommendations.push("Use a fresh unlinkable recipient address or stage funds into recipientType='INTENTS' confidential balance.");
  } else if (normRecipient) {
    addrScore = 18;
    findings.push({ factor: "Address Unlinkability", score: 18, max: 25, status: "good", detail: "Distinct refund and recipient addresses prevent direct address-reuse linkage." });
    recommendations.push("For strongest unlinkability, settle to recipientType='INTENTS' first, then withdraw later.");
  } else {
    addrScore = 10;
    findings.push({ factor: "Address Unlinkability", score: 10, max: 25, status: "warn", detail: "Recipient address not specified." });
  }

  // 3. Amount Fingerprint Entropy (0-20)
  const amt = scoreAmountEntropy(amountFormatted, trancheCount);
  findings.push({
    factor: "Amount Fingerprint",
    score: amt.score,
    max: 20,
    status: amt.score >= 15 ? "pass" : amt.score >= 10 ? "warn" : "fail",
    detail: amt.note
  });
  if (amt.score < 15) {
    recommendations.push("Split into 2-4 randomized non-uniform bucketed tranches to break deposit/withdrawal amount matching.");
  }

  // 4. Timing Correlation Window (0-15)
  let timingScore = 2;
  if (recipientType === "INTENTS" && trancheCount >= 2 && maxDelaySeconds >= 300) {
    timingScore = 15;
    findings.push({ factor: "Timing Decorrelation", score: 15, max: 15, status: "pass", detail: `Staged INTENTS settlement with ${trancheCount} tranches across ${Math.round(maxDelaySeconds / 60)}m randomized window.` });
  } else if (trancheCount >= 2 && maxDelaySeconds >= 180) {
    timingScore = 12;
    findings.push({ factor: "Timing Decorrelation", score: 12, max: 15, status: "good", detail: `Multi-tranche execution staggered over ${Math.round(maxDelaySeconds / 60)}m breaks instant deposit-to-exit timing.` });
  } else if (recipientType === "INTENTS") {
    timingScore = 10;
    findings.push({ factor: "Timing Decorrelation", score: 10, max: 15, status: "good", detail: "Holding in confidential INTENTS balance decouples deposit timestamp from withdrawal timestamp." });
    recommendations.push("Wait a randomized delay (10-45 min) before withdrawing from your confidential INTENTS balance.");
  } else {
    timingScore = 2;
    findings.push({ factor: "Timing Decorrelation", score: 2, max: 15, status: "fail", detail: "Single atomic cross-chain swap (~40s) is easily matched by block timestamp correlation." });
    recommendations.push("Enable Split-Intent Planner to stagger tranches with randomized jitter (3-25 minutes).");
  }

  // 5. Destination Anonymity Set (0-10)
  const dest = String(destinationChain || "").toLowerCase();
  const orig = String(originChain || "").toLowerCase();
  let destScore = 5;
  if (recipientType === "INTENTS" || SHIELDED_CHAINS.has(dest)) {
    destScore = 10;
    findings.push({
      factor: "Destination Anonymity Set",
      score: 10,
      max: 10,
      status: "pass",
      detail: recipientType === "INTENTS"
        ? "Destination stays inside NEAR Confidential Intents private shard."
        : `Destination chain (${dest.toUpperCase()}) supports native privacy/shielded settlement.`
    });
  } else if (orig !== dest && HIGH_LIQUIDITY_CHAINS.has(dest)) {
    destScore = 7;
    findings.push({ factor: "Destination Anonymity Set", score: 7, max: 10, status: "good", detail: `Cross-chain hop (${orig.toUpperCase()} -> ${dest.toUpperCase()}) adds high-liquidity crowd cover.` });
  } else if (orig === dest) {
    destScore = 4;
    findings.push({ factor: "Destination Anonymity Set", score: 4, max: 10, status: "warn", detail: "Same-chain BSC round-trip narrows the observer's search space to one chain." });
    recommendations.push("Consider staging via confidential INTENTS balance or exiting to a shielded/cross-chain asset.");
  } else {
    destScore = 5;
    findings.push({ factor: "Destination Anonymity Set", score: 5, max: 10, status: "warn", detail: `Destination chain (${dest.toUpperCase()}) has a smaller public liquidity set.` });
  }

  const totalScore = Math.min(100, tierScore + addrScore + amt.score + timingScore + destScore);
  const grade =
    totalScore >= 85 ? "A (Hardened)" :
    totalScore >= 70 ? "B (Strong)" :
    totalScore >= 50 ? "C (Moderate)" :
    totalScore >= 30 ? "D (Leaky)" :
    "F (Exposed)";

  return {
    totalScore,
    grade,
    breakdown: {
      confidentialityTier: tierScore,
      addressUnlinkability: addrScore,
      amountFingerprint: amt.score,
      timingDecorrelation: timingScore,
      destinationAnonymitySet: destScore
    },
    findings,
    recommendations,
    threatModelNote:
      "NEAR Confidential Intents keeps intents.far balances and swaps off the public NEAR chain (access-controlled validator set, not ZK). SilentRoute-BNB hardens the public BNB Chain deposit & exit edges against amount, timing, and address correlation."
  };
}
