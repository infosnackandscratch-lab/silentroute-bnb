/**
 * SilentRoute-BNB — NEAR Intents 1-Click API Client (Read-Only / Dry-Run Safe)
 * Official base URL: https://1click.chaindefuser.com
 * Zero private keys ever leave the user's machine.
 */

export const ONECLICK_BASE_URL = "https://1click.chaindefuser.com";
export const VALID_CONFIDENTIALITY_MODES = ["public", "basic", "advanced"];

/**
 * Convert human decimal amount (e.g. "0.25") to base-unit integer string safely without float precision loss.
 */
export function toBaseUnits(amountStr, decimals) {
  const cleaned = String(amountStr).trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error(`Invalid decimal amount: "${amountStr}"`);
  }
  const [whole, frac = ""] = cleaned.split(".");
  if (frac.length > decimals) {
    throw new Error(`Amount "${amountStr}" exceeds token precision (${decimals} decimals)`);
  }
  const padded = frac.padEnd(decimals, "0");
  const combined = (whole + padded).replace(/^0+(?=\d)/, "");
  return combined || "0";
}

/**
 * Convert base-unit integer string to human decimal string.
 */
export function fromBaseUnits(rawStr, decimals, maxDisplayDecimals = 6) {
  const raw = BigInt(rawStr);
  const divisor = 10n ** BigInt(decimals);
  const whole = raw / divisor;
  const rem = raw % divisor;
  if (rem === 0n) return whole.toString();
  const frac = rem.toString().padStart(decimals, "0").slice(0, maxDisplayDecimals).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

/**
 * Detect deprecated nep245 BSC bridge tokens so users only route active nep141/1cs_v1 assets.
 */
export function isDeprecatedToken(token) {
  if (!token) return false;
  return (
    String(token.symbol || "").toUpperCase().includes("DEPRECATED") ||
    String(token.assetId || "").startsWith("nep245:v2_1.omni.hot.tg:56_")
  );
}

/**
 * Fetch live supported tokens from NEAR Intents 1-Click API.
 */
export async function fetchTokens({ baseUrl = ONECLICK_BASE_URL, timeoutMs = 15000, fetchImpl = fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${baseUrl}/v0/tokens`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`1Click /v0/tokens returned HTTP ${res.status}`);
    }
    const tokens = await res.json();
    return Array.isArray(tokens) ? tokens : [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Filter active (non-deprecated) tokens, optionally by blockchain (e.g. "bsc").
 */
export function filterActiveTokens(tokens, blockchain = null) {
  return tokens.filter((t) => {
    if (isDeprecatedToken(t)) return false;
    if (blockchain && String(t.blockchain).toLowerCase() !== String(blockchain).toLowerCase()) {
      return false;
    }
    return true;
  });
}

/**
 * Build a spec-compliant NEAR Intents 1-Click /v0/quote request body.
 * Defaults to dry=true so no deposit address or live execution is triggered unless explicitly requested.
 */
export function buildQuoteRequest({
  originAsset,
  destinationAsset,
  amount,
  refundTo,
  recipient,
  depositType = "ORIGIN_CHAIN",
  refundType = "ORIGIN_CHAIN",
  recipientType = "DESTINATION_CHAIN",
  swapType = "EXACT_INPUT",
  slippageTolerance = 100,
  confidentiality = "advanced",
  deadlineMinutes = 30,
  dry = true,
  referral = "silentroute-bnb",
  rebates = undefined
}) {
  if (!VALID_CONFIDENTIALITY_MODES.includes(confidentiality)) {
    throw new Error(`Invalid confidentiality mode "${confidentiality}". Expected one of: ${VALID_CONFIDENTIALITY_MODES.join(", ")}`);
  }
  const deadline = new Date(Date.now() + deadlineMinutes * 60 * 1000).toISOString();
  const body = {
    dry: Boolean(dry),
    swapType,
    slippageTolerance,
    originAsset,
    depositType,
    destinationAsset,
    amount: String(amount),
    refundTo,
    refundType,
    recipient,
    recipientType,
    deadline,
    confidentiality,
    referral
  };
  if (Array.isArray(rebates) && rebates.length > 0) {
    const totalShare = rebates.reduce((acc, r) => acc + Number(r.share || 0), 0);
    if (rebates.length > 3 || totalShare !== 100) {
      throw new Error("Rebates must contain 1-3 recipients whose shares sum to exactly 100");
    }
    body.rebates = rebates;
  }
  return body;
}

/**
 * Request a live quote from 1Click /v0/quote.
 * Note: "public" works with zero API key; "basic" and "advanced" require a Bearer JWT (NEAR_INTENTS_JWT).
 * When jwt is omitted and confidentiality != "public", returns { authRequired: true, request } cleanly
 * or falls back to a public baseline quote if fallbackToPublic=true.
 */
export async function requestQuote(
  quoteRequest,
  {
    baseUrl = ONECLICK_BASE_URL,
    jwt = process.env.NEAR_INTENTS_JWT || "",
    timeoutMs = 15000,
    fallbackToPublic = false,
    fetchImpl = fetch
  } = {}
) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json"
  };
  if (jwt) {
    headers.Authorization = jwt.startsWith("Bearer ") ? jwt : `Bearer ${jwt}`;
  }

  const exec = async (payload) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${baseUrl}/v0/quote`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
      return { status: res.status, ok: res.ok, data };
    } finally {
      clearTimeout(timer);
    }
  };

  const primary = await exec(quoteRequest);
  if (primary.ok) {
    return {
      ok: true,
      mode: quoteRequest.confidentiality || "public",
      authRequired: false,
      fallbackUsed: false,
      status: primary.status,
      request: quoteRequest,
      response: primary.data
    };
  }

  if (primary.status === 401 && quoteRequest.confidentiality !== "public" && fallbackToPublic) {
    const publicReq = { ...quoteRequest, confidentiality: "public" };
    const pub = await exec(publicReq);
    return {
      ok: pub.ok,
      mode: "public",
      requestedMode: quoteRequest.confidentiality,
      authRequired: true,
      fallbackUsed: true,
      status: pub.status,
      authMessage: primary.data?.message || "User authentication is required for confidential intent quotes",
      confidentialPayload: quoteRequest,
      request: publicReq,
      response: pub.data
    };
  }

  return {
    ok: false,
    mode: quoteRequest.confidentiality || "public",
    authRequired: primary.status === 401,
    fallbackUsed: false,
    status: primary.status,
    request: quoteRequest,
    response: primary.data
  };
}
