/**
 * SilentRoute-BNB — Offline Fallback Snapshot
 * CLEARLY LABELED SAMPLE DATA captured from live 1click.chaindefuser.com on 2026-12-23T10:24:07Z.
 * Used only when --offline is passed or when live API is unreachable.
 */

export const OFFLINE_SNAPSHOT_META = {
  isOfflineSample: true,
  capturedAt: "2026-12-23T10:24:07Z",
  source: "https://1click.chaindefuser.com/v0/tokens & /v0/quote"
};

export const SAMPLE_TOKENS = [
  { assetId: "nep141:bnb.omdep.near", decimals: 18, blockchain: "bsc", symbol: "BNB", price: 450.37 },
  { assetId: "nep141:bnb-0x55d398326f99059ff775485246999027b3197955.omdep.near", decimals: 18, blockchain: "bsc", symbol: "USDT", price: 0.99908 },
  { assetId: "nep141:bnb-0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d.omdep.near", decimals: 18, blockchain: "bsc", symbol: "USDC", price: 0.999481 },
  { assetId: "nep141:bnb-0x1fa4a73a3f0133f0025378af00236f3abdee5d63.omdep.near", decimals: 18, blockchain: "bsc", symbol: "NEAR", price: 2.17 },
  { assetId: "nep141:eth-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.omft.near", decimals: 6, blockchain: "eth", symbol: "USDC", price: 0.999481 },
  { assetId: "nep141:zec.omft.near", decimals: 8, blockchain: "zec", symbol: "ZEC", price: 711.46 },
  { assetId: "nep141:aleo.omft.near", decimals: 6, blockchain: "aleo", symbol: "ALEO", price: 0.01814597 },
  { assetId: "nep141:miden-0x5cb79d29507d3ad17bb6dc60279e89.omft.near", decimals: 6, blockchain: "miden", symbol: "USDT", price: 0.99908 }
];

export const SAMPLE_LIVE_QUOTE = {
  quote: {
    amountIn: "100000000000000000",
    amountInFormatted: "0.1",
    amountInUsd: "45.028000000000",
    minAmountIn: "100000000000000000",
    amountOut: "44577141",
    amountOutFormatted: "44.577141",
    amountOutUsd: "44.554406658090",
    minAmountOut: "44131369",
    timeEstimate: 42,
    refundFee: "22208403667127",
    withdrawFee: "300000"
  },
  quoteRequest: {
    dry: true,
    depositMode: "SIMPLE",
    swapType: "EXACT_INPUT",
    slippageTolerance: 100,
    originAsset: "nep141:bnb.omdep.near",
    depositType: "ORIGIN_CHAIN",
    destinationAsset: "nep141:eth-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.omft.near",
    amount: "100000000000000000",
    refundTo: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    refundType: "ORIGIN_CHAIN",
    recipient: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    recipientType: "DESTINATION_CHAIN",
    deadline: "2027-01-16T00:00:00.000Z",
    confidentiality: "public",
    quoteWaitingTimeMs: 0,
    insured: false,
    appFees: []
  },
  signature: "ed25519:2bydZXTotbdEBg3bPNqV8qH4GytveEVX7qNKQJihbEWffrhWv9SzXcGyjEkm8BK48MGGdHQ2HTBJ66zkUw4JK496",
  timestamp: "2026-12-23T10:24:07.659Z",
  correlationId: "fe2d7837-32c2-4615-9e02-fcb2e91df917"
};
