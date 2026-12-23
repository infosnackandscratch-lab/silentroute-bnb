import test from "node:test";
import assert from "node:assert/strict";
import {
  toBaseUnits,
  fromBaseUnits,
  isDeprecatedToken,
  filterActiveTokens,
  buildQuoteRequest,
  requestQuote,
  scoreRoutePrivacy,
  splitIntoTranches,
  buildConfidentialPlan,
  auditQuote,
  SAMPLE_TOKENS,
  SAMPLE_LIVE_QUOTE
} from "../src/index.mjs";

test("toBaseUnits and fromBaseUnits preserve exact BigInt precision", () => {
  assert.equal(toBaseUnits("0.1", 18), "100000000000000000");
  assert.equal(toBaseUnits("12.345678", 6), "12345678");
  assert.equal(fromBaseUnits("100000000000000000", 18), "0.1");
  assert.equal(fromBaseUnits("44577141", 6), "44.577141");
  assert.throws(() => toBaseUnits("-5", 18));
  assert.throws(() => toBaseUnits("1.1234567", 6));
});

test("isDeprecatedToken flags legacy nep245 BSC assets and keeps active nep141 assets", () => {
  const legacy = { assetId: "nep245:v2_1.omni.hot.tg:56_11111111111111111111", symbol: "BNB(DEPRECATED)", blockchain: "bsc" };
  const active = { assetId: "nep141:bnb.omdep.near", symbol: "BNB", blockchain: "bsc" };
  assert.equal(isDeprecatedToken(legacy), true);
  assert.equal(isDeprecatedToken(active), false);
  const filtered = filterActiveTokens([legacy, active], "bsc");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].assetId, active.assetId);
});

test("buildQuoteRequest validates confidentiality modes and rebates sum to 100", () => {
  const req = buildQuoteRequest({
    originAsset: "nep141:bnb.omdep.near",
    destinationAsset: "nep141:eth-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.omft.near",
    amount: "100000000000000000",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipient: "nulltrace-vault.near",
    recipientType: "INTENTS",
    confidentiality: "advanced",
    rebates: [
      { recipient: "treasury.near", share: 70 },
      { recipient: "ops.near", share: 30 }
    ]
  });
  assert.equal(req.dry, true);
  assert.equal(req.confidentiality, "advanced");
  assert.equal(req.rebates.length, 2);

  assert.throws(() =>
    buildQuoteRequest({
      originAsset: "a",
      destinationAsset: "b",
      amount: "1",
      refundTo: "x",
      recipient: "y",
      confidentiality: "invalid-mode"
    })
  );

  assert.throws(() =>
    buildQuoteRequest({
      originAsset: "a",
      destinationAsset: "b",
      amount: "1",
      refundTo: "x",
      recipient: "y",
      confidentiality: "basic",
      rebates: [{ recipient: "a.near", share: 50 }]
    })
  );
});

test("requestQuote handles HTTP 401 on confidential mode and falls back cleanly to public baseline", async () => {
  let calls = 0;
  const mockFetch = async (_url, opts) => {
    calls++;
    const body = JSON.parse(opts.body);
    if (body.confidentiality === "advanced") {
      return {
        status: 401,
        ok: false,
        text: async () => JSON.stringify({ message: "User authentication is required for confidential intent quotes" })
      };
    }
    return {
      status: 201,
      ok: true,
      text: async () => JSON.stringify(SAMPLE_LIVE_QUOTE)
    };
  };

  const req = buildQuoteRequest({
    originAsset: "nep141:bnb.omdep.near",
    destinationAsset: "nep141:eth-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.omft.near",
    amount: "100000000000000000",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipient: "0x8ba1f109551bD432803012645Ac136ddd64DBA72",
    confidentiality: "advanced"
  });

  const res = await requestQuote(req, { fallbackToPublic: true, fetchImpl: mockFetch, jwt: "" });
  assert.equal(calls, 2);
  assert.equal(res.ok, true);
  assert.equal(res.authRequired, true);
  assert.equal(res.fallbackUsed, true);
  assert.equal(res.requestedMode, "advanced");
  assert.equal(res.confidentialPayload.confidentiality, "advanced");
});

test("scoreRoutePrivacy distinguishes leaky public same-address swap from hardened confidential INTENTS plan", () => {
  const leaky = scoreRoutePrivacy({
    confidentiality: "public",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipient: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipientType: "DESTINATION_CHAIN",
    originChain: "bsc",
    destinationChain: "bsc",
    amountFormatted: "0.137429",
    trancheCount: 1,
    maxDelaySeconds: 0
  });

  const hardened = scoreRoutePrivacy({
    confidentiality: "advanced",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipient: "nulltrace-vault.near",
    recipientType: "INTENTS",
    originChain: "bsc",
    destinationChain: "eth",
    amountFormatted: "0.18",
    trancheCount: 3,
    maxDelaySeconds: 720
  });

  assert.ok(leaky.totalScore < 25, `Expected leaky score < 25, got ${leaky.totalScore}`);
  assert.ok(hardened.totalScore >= 95, `Expected hardened score >= 95, got ${hardened.totalScore}`);
  assert.ok(leaky.recommendations.length >= 3);
});

test("splitIntoTranches conserves exact base units across non-uniform tranches", () => {
  const splits = splitIntoTranches("1.25", 18, 4, 99);
  assert.equal(splits.length, 4);
  const sum = splits.reduce((acc, s) => acc + BigInt(s.base), 0n);
  assert.equal(sum.toString(), toBaseUnits("1.25", 18));
  // Ensure tranches are non-uniform
  const uniqueSizes = new Set(splits.map((s) => s.base));
  assert.ok(uniqueSizes.size >= 2);
});

test("buildConfidentialPlan produces strong privacy lift and valid dry-run payloads", () => {
  const bnb = SAMPLE_TOKENS.find((t) => t.blockchain === "bsc" && t.symbol === "BNB");
  const ethUsdc = SAMPLE_TOKENS.find((t) => t.blockchain === "eth" && t.symbol === "USDC");
  const plan = buildConfidentialPlan({
    originToken: bnb,
    destinationToken: ethUsdc,
    amountFormatted: "0.75",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipient: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    intentsAccount: "nulltrace-vault.near",
    trancheCount: 3,
    confidentiality: "advanced",
    seed: 7
  });

  assert.equal(plan.steps.length, 3);
  assert.ok(plan.privacyLift.delta >= 60, `Expected privacy lift >= 60, got ${plan.privacyLift.delta}`);
  assert.equal(plan.steps[0].delaySeconds, 0);
  assert.ok(plan.steps[2].delaySeconds > plan.steps[1].delaySeconds);
  assert.equal(plan.steps[0].quoteRequest.confidentiality, "advanced");
  assert.equal(plan.steps[0].quoteRequest.recipientType, "INTENTS");
});

test("auditQuote passes valid Ed25519 quote and flags deprecated BSC assets or broken signatures", () => {
  const good = auditQuote(SAMPLE_LIVE_QUOTE);
  assert.equal(good.verdict, "PASS");
  assert.ok(good.spreadBps !== null && good.spreadBps < 200);

  const badSig = auditQuote({ ...SAMPLE_LIVE_QUOTE, signature: "unsigned" });
  assert.equal(badSig.verdict, "FAIL");

  const deprecatedQuote = {
    ...SAMPLE_LIVE_QUOTE,
    quoteRequest: {
      ...SAMPLE_LIVE_QUOTE.quoteRequest,
      originAsset: "nep245:v2_1.omni.hot.tg:56_11111111111111111111"
    }
  };
  const depAudit = auditQuote(deprecatedQuote);
  assert.equal(depAudit.verdict, "FAIL");
});
