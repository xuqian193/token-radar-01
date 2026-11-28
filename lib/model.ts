// Token Radar's model: one sealed snapshot in, one ranked board out.
//
// The board ranks every protocol the house's own rule would call pre-token and
// standalone: the whole 40-protocol watchlist, plus the 138 pre-token protocols
// below the $50M floor that pass the same exclusion rule. What the rule keeps
// out is not deleted: live-token protocols go to the Live view, and the
// excluded pre-token protocols go to the Set-aside view with the reason each
// one was held back. A protocol is pre-token when its record carries no token
// (no market cap, no CoinGecko id, no symbol); the snapshot's live-token
// protocols are kept apart and shown at the market's own values, never mixed
// into the ranked board.
//
// Implied value follows only from the snapshot's own figures:
//
//   multiple[category] = clamp((n x median_cat + 8 x 0.214) / (n + 8), 0.05, 0.60)
//   growth_mult        = 1 + clamp(change_7d, -50, 100) / 100 x 0.75
//   maturity_mult      = 0.7 + 0.3 x min(age_days, 1095) / 1095
//   implied            = max(1, round(tvl_usd x multiple x growth_mult x maturity_mult))
//
// multiple[category] is the category's own comparable: the standard median
// mcap/TVL of the live-token protocols in the same snapshot that share the
// category (the middle value for an odd count, the average of the two middle
// values for an even count), shrunk toward the global live median (0.214)
// with weight 8, so a category with one or two live names cannot set the
// multiple on its own. The standard median is first cut to [0.02, 1.0]. A
// category with no live names takes the global median. Risk Curators takes
// the curator group instead of its own single live name (Api3, an oracle
// filed under the category, ratio 2.975): the group is Risk Curators +
// Onchain Capital Allocator + Yield Aggregator + CDP Manager.
// No protocol name is ever special-cased: the same function scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  shrinkage_k: number;
  multiple_floor: number;
  multiple_cap: number;
  median_floor: number;
  median_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.75,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1095,
  unknown_age_days: 365,
  shrinkage_k: 8,
  multiple_floor: 0.05,
  multiple_cap: 0.6,
  median_floor: 0.02,
  median_cap: 1.0,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** Categories the house rule holds out of the watchlist: a wrapped, staked or
 *  bridged product of a token that already trades, or a centralised exchange. */
export const EXCLUDED_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** Categories whose live names are pooled as the Risk Curators comparable. */
export const CURATOR_GROUP = new Set([
  'Risk Curators',
  'Onchain Capital Allocator',
  'Yield Aggregator',
  'CDP Manager',
]);

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    multiple: number;
    multiple_source: string;
    multiple_n: number;
    multiple_median: number | null;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
  /** One line of risk, from the snapshot record alone (category risk type, 7d-spike / unknown-age / chain flags). */
  risk: string;
  /** One line of confidence, from the category's live comparables (live n and median spread vs the global median). */
  confidence: string;
  /** A launch flag for a row that already trades or has no launch signal, or null. Hand-written, verified live. */
  launch_note: string | null;
}

/** One category's comparable: where its multiple comes from. */
export interface MultipleRow {
  category: string;
  source: 'category' | 'curator-group' | 'global';
  n: number;
  median: number | null;
  multiple: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  ratio: number | null;
}

/** A pre-token protocol the board holds back, with the reason why. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  multiple: number;
  multiple_source: string;
  multiple_n: number;
  multiple_median: number | null;
  growth_multiplier: number;
  maturity_multiplier: number;
  /** One line of risk, from the snapshot record alone. */
  risk: string;
  /** One line of confidence, from the category's live comparables. */
  confidence: string;
  /** A launch flag for a row that already trades or has no launch signal, or null. */
  launch_note: string | null;
}

/** Everything the dashboard needs: the board, the live set, the set-aside set, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_median: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  set_aside_size: number;
  watchlist: string[];
  rows: RadarRow[];
  live: LiveRow[];
  multiples: MultipleRow[];
  set_aside: SetAsideRow[];
  set_aside_below_floor: Record<string, number>;
  /** Hand-written farm plans by slug, as plain step strings (empty while the table is empty). */
  farmPlans: Record<string, string[]>;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Clamp `n` into [`lo`, `hi`]. */
function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A name that begins with an exchange's name. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** A whole word wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Why the house rule holds a pre-token protocol off the board, or null when it
 * may be ranked. The parent-protocol reason is not one of them: DefiLlama's
 * parent record is not among the snapshot's ten fields, so a protocol the
 * watchlist leaves out for that reason alone reads as null here, and the
 * dashboard says so in the Set-aside view instead of inventing a reason.
 */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (p.category === 'CEX') return 'centralised exchange';
  if (VERSIONED.test(p.name)) return 'versioned name';
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return `category ${p.category}`;
  if (EXCHANGE_PREFIX.test(p.name)) return 'exchange name';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped or staked name';
  return null;
}

/** Whether a protocol is one the board may rank: pre-token, and nothing in the
 *  snapshot's own fields marks it a wrapped, staked or bridged product. */
export function isBoardEligible(p: SnapshotProtocol): boolean {
  return isPreToken(p) && exclusionReason(p) === null;
}

/** The standard median of a sorted list, or null when it holds nothing: the middle value for odd n, the average of the two middle values for even n. */
function medianOf(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Every category's comparable multiple, computed from the snapshot's own
 * live-token rows. `globalMedian` is the median mcap/TVL over all live rows
 * with a TVL above zero.
 */
export function liveMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): { globalMedian: number; byCategory: Map<string, MultipleRow> } {
  // Comparables are live tokens with a positive market cap: fifteen live rows
  // record a zero market cap (a dead token, not a 0.00x comparable), and
  // letting them in would drag every median down.
  const live = snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
  const allRatios = live.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
  const globalMedian = medianOf(allRatios) ?? 0.2;
  const byCategory = new Map<string, MultipleRow>();

  const multipleFor = (median: number | null, n: number, source: MultipleRow['source']): { median: number | null; multiple: number } => {
    if (median === null) return { median: null, multiple: globalMedian };
    const cut = clamp(median, model.median_floor, model.median_cap);
    const multiple = clamp((n * cut + model.shrinkage_k * globalMedian) / (n + model.shrinkage_k), model.multiple_floor, model.multiple_cap);
    return { median, multiple };
  };

  const categories = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const category of categories) {
    if (category === 'Risk Curators') {
      const group = live
        .filter((p) => p.category !== null && CURATOR_GROUP.has(p.category))
        .map((p) => p.mcap_usd! / p.tvl_usd)
        .sort((a, b) => a - b);
      const { median, multiple } = multipleFor(medianOf(group), group.length, 'curator-group');
      byCategory.set(category, { category, source: 'curator-group', n: group.length, median, multiple });
      continue;
    }
    const ratios = live
      .filter((p) => p.category === category)
      .map((p) => p.mcap_usd! / p.tvl_usd)
      .sort((a, b) => a - b);
    const { median, multiple } = multipleFor(medianOf(ratios), ratios.length, ratios.length === 0 ? 'global' : 'category');
    byCategory.set(category, { category, source: ratios.length === 0 ? 'global' : 'category', n: ratios.length, median, multiple });
  }
  return { globalMedian, byCategory };
}

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  multiples: Map<string, MultipleRow>,
  model: ModelConstants,
): { implied: number; multiple: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const row = multiples.get(protocol.category ?? 'Other');
  // The multiple is rounded to 4 decimals before scoring, so the dashboard's
  // recompute from the stored multiple lands on the same integer board.json carries.
  const multiple = Math.round((row === undefined ? 0.2 : row.multiple) * 1e4) / 1e4;
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = clamp(rawGrowth, model.growth_floor, model.growth_cap);
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple * growthMult * maturityMult));
  return { implied, multiple, growthPct, growthMult, maturityMult, age };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const { globalMedian, byCategory } = liveMultiples(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: board-eligible protocols below the watchlist floor, every
  // one of them, not a top-N cut. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isBoardEligible(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, byCategory, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const row = byCategory.get(s.p.category ?? 'Other');
    // An unlisted age is 365 days, as RESEARCH.md states and the maturity
    // multiplier already assumes: the row carries 365, not null, so the
    // board, the dashboard's age display and the farm plan all agree.
    const age = s.age ?? model.unknown_age_days;
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      age_days: age,
      implied_value_usd: s.implied,
      model: {
        multiple: round4(s.multiple),
        multiple_source: row === undefined ? 'global' : row.source,
        multiple_n: row === undefined ? 0 : row.n,
        multiple_median: row === undefined || row.median === null ? null : round4(row.median),
        growth_pct: round4(s.growthPct),
        growth_multiplier: round4(s.growthMult),
        maturity_multiplier: round4(s.maturityMult),
        age_days: age,
      },
      risk: riskFor(s.p),
      confidence: confidenceFor(row, globalMedian),
      launch_note: LAUNCH_NOTES[s.p.slug] ?? null,
      farm_steps: farmSteps(s.p, age).map(stepText),
    };
  });
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** What one farm position's gas costs, from the chain it runs on. */
function gasFor(chain: string): number {
  if (chain === 'Ethereum') return 15;
  if (chain === 'Bitcoin') return 5;
  return 2;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateral')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} as collateral and keep the position open.`;
  }
  if (c.includes('basis')) {
    return `Open a $${capital} delta-neutral basis position on ${name} on ${chain}, long spot and short the future, so funding pays you instead of price moves.`;
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('aggregator') || c.includes('indexes')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('interest rate')) return `Open a $${capital} fixed-rate position on ${name} on ${chain} and hold it to term.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager') || c === 'farm') {
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  }
  if (c.includes('rwa')) return `Mint $${capital} of the yield-bearing asset through ${name} on ${chain} and hold it.`;
  if (c.includes('perpetual') || c.includes('derivative')) {
    return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedged position.`;
  }
  if (c.includes('restak') || c.includes('staking pool')) {
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  }
  if (c.includes('prediction')) return `Fund $${capital} and place one small market position on ${name}.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('stablecoin') || c.includes('dual-token')) {
    return `Mint or wrap $${capital} through ${name} on ${chain} and hold the receipt.`;
  }
  if (c.includes('payment') || c.includes('card')) {
    return `Route $${capital} of a real payment through ${name} on ${chain} and keep the receipt.`;
  }
  if (c === 'chain') {
    return `Use ${name} natively on ${chain}: fund the wallet, then run one real transaction a week on the chain itself.`;
  }
  if (c.includes('governance')) return `Lock $${capital} in ${name}'s incentives program on ${chain} and keep it staked.`;
  if (c.includes('anchor btc') || c.includes('decentralized btc')) {
    return `Deposit $${capital} of BTC through ${name} on ${chain} and hold the receipt.`;
  }
  if (c.includes('cedefi')) return `Deposit $${capital} into ${name}'s managed product on ${chain} and keep the position open.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * Launch flags, hand-written per slug and verified against live sources on
 * 2026-11-28: USDD is a live $1.49B stablecoin (DefiLlama), TAO trades at
 * about $180-187 with about a $2.18B market cap and dTAO alpha tokens have
 * been live since 2025-02-13, the Lightning Network has no native token, and
 * Noble has issued no native token. A slug absent here carries no flag.
 */
export const LAUNCH_NOTES: Record<string, string> = {
  usdd: 'Already trading: USDD is a live stablecoin of about $1.49B (DefiLlama, 28 Nov 2026), minted from TRX, sTRX and USDT collateral. The implied value is a model output on a snapshot record quirk (mcap_usd null), not a launch candidate.',
  'bittensor-dtao': 'Already trading: TAO trades at about $180-187 with about a $2.18B market cap (28 Nov 2026), and dTAO subnet alpha tokens have been live since 2025-02-13, one per subnet traded against TAO in its own on-chain pool. There is no single dTAO token to launch.',
  'lightning-network': 'No token and no points program: the Lightning Network is a Bitcoin payment network that moves BTC itself \u2014 it has no native token, no app and no launch to farm for.',
  noble: 'No launch signal: Noble is a Cosmos appchain purpose-built for native asset issuance \u2014 it brought native USDC to Cosmos via IBC \u2014 and has issued no native token; validators are paid from fees, not a token launch.',
};

/**
 * Hand-written farm plans that override the template for one slug: the
 * researcher fills this in per protocol with real vaults, chains and
 * campaigns. Empty until then, so every row still gets the template.
 */
export const CUSTOM_FARM_PLANS: Record<string, FarmStep[]> = {
  'steakhouse-financial': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$150 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Steakhouse has no token and no points program announced, so farm only for the lending yield: check the Steakhouse High Yield USDC vault on Morpho Ethereum and note its live APY, 5.04% over the last day and 6.49% over 30 days per Harvest's tracker on 28 Nov 2026.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $150 of USDC into the Steakhouse High Yield USDC vault on Ethereum and keep the vault shares; the vault lends USDC against a wide range of collateral, including the USDC PT-reUSD market on Ethereum.", cost: "$150 of capital and about $15 of gas", time: "15 minutes" },
    { text: "Once a week open the Morpho vault page and record the share price, the APY and any MORPHO rewards, so you know whether the yield still beats plain Aave USDC.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one weekly snapshot, and do not chase the smaller Base vaults unless their APY is clearly higher after gas.", cost: "the $150 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, check Steakhouse's own announcements for any new points program or token, and claim only from a link the protocol itself publishes.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a vault market the curator added loses its peg or freezes, as xUSD did in the Stream Finance loss of Nov 2025, exit that vault at once and log the loss.", cost: "exit gas only", time: "10 minutes" },
  ],
  veda: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus gas for Ink, Veda's largest chain by TVL.", cost: "$150 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Veda has no token and no Veda-run points season open today, and its old Veda Points never promised a conversion, so only deposit into a partner vault whose own rewards you can see.", cost: "nothing to check", time: "30 minutes" },
    { text: "Deposit the $150 into a live Veda-powered vault through its partner front end, such as ether.fi Liquid on Optimism or Kraken DeFi Earn, and keep the vault share token.", cost: "$150 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, the share price and any partner points, such as ether.fi membership points, in one log line with the date.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: Veda Points, when they ran, paid on dollars times days held, so short stays earn almost nothing even if a season reopens.", cost: "the $150 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, open the partner's own points page from its official site and claim only from the link it publishes, never from a message or a search ad.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Veda's TVL is concentrated in Kraken's Ink vaults, so if one partner's vault dominates your position, split the next deposit across a second partner vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  gauntlet: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus gas for Base, where the Gauntlet USDC Prime vault lives.", cost: "$150 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Gauntlet has no token and runs no points program of its own, so the farm is the vault yield plus any live third-party campaign, never a Gauntlet airdrop.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $150 into the Gauntlet USDC Prime vault on Base through app.morpho.org, about $401M in deposits paying near 5% APY in mid-Nov 2026, and keep the shares.", cost: "$150 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Check Merkl each week for live ARB incentives on Gauntlet vaults, such as the Arbitrum DRIP Season 2 USDG campaign, and claim only the rewards Merkl itself lists.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and compare the Base vault's APY with the OKX X Layer Gauntlet vault, which opened 18 Nov 2026 with bonus USDC rewards.", cost: "the $150 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, read the vault's market list and fee on the Morpho page again, since the curator can add markets and change the fee under a timelock.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: MORPHO incentives were wound down in 2026, so if the vault's APY falls to plain Aave levels, move the $150 to the best-paying Gauntlet vault on another chain.", cost: "exit gas only", time: "10 minutes" },
  ],
  usdd: [
    { text: "This is not a launch farm: USDD already trades as a live stablecoin of about $1.49B, so there is no token to farm and no points program to join.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh Tron wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDT plus a little TRX for Tron energy and fees.", cost: "$150 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Swap the $150 of USDT for USDD 1:1 through USDD's Peg Stability Module, then stake it for sUSDD, which paid a 4% current APY on 15 Sep 2026 against a 6.79% trailing average.", cost: "$150 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Each week record the sUSDD rate on USDD's own dashboard and the JustLend USDD supply rate, near 4% in Oct 2026, and take the better of the two for the next week.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and watch the peg and the collateral ratio, about 148% on 15 Sep 2026, because the savings rate is only worth it while USDD holds $1.", cost: "the $150 stays staked", time: "30 days" },
    { text: "To exit, unstake sUSDD back to USDD on USDD's own site, then swap back to USDT through the PSM at 1:1, and never pay anyone to claim or unlock the position.", cost: "about $2 of fees", time: "10 minutes" },
    { text: "Rotation rule: about two-thirds of USDD supply was minted by the protocol's own Smart Allocator, not users, so if the savings rate falls below JustLend's USDT rate, move to USDT.", cost: "exit fees only", time: "10 minutes" },
  ],
  upshift: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$100 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Upshift Points Season 2 is live in the app, but no Upshift token or TGE has been confirmed, so treat the points as speculative and the vault yield as the real return.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 into one Upshift vault on Ethereum through app.upshift.finance, such as a Sentora USDC vault, and keep the ERC-4626 receipt token.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week check the app's Points page and leaderboard, log the points earned and the vault APY, and note the vault's withdrawal window before you need the money.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: points accrue on dollars times days held, and some Upshift vaults take 24 hours to 4 days to return funds after a withdrawal request.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a bigger points rate, check the Doma Sentora Frontier vault on Ethereum, which pays 8 Frontier Points a day per $1 plus 5x Upshift Points, with a 4-day withdrawal period.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: if a vault's points multiplier drops or its withdrawal window lengthens, move the $100 to a vault with a shorter exit and a published multiplier.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bittensor-dtao': [
    { text: "There is no single dTAO token to launch: TAO already trades near $180 and dTAO subnet alpha tokens have been live since 13 Feb 2025, one per subnet.", cost: "nothing to check", time: "10 minutes" },
    { text: "Install Talisman or SubWallet, back up the seed offline, and buy $100 of TAO on an exchange, then withdraw it to your own wallet on the Bittensor network, not as wTAO on Ethereum.", cost: "$100 of capital and exchange withdrawal fees", time: "20 minutes" },
    { text: "Stake the TAO on the root network, subnet 0, to start: your stake stays in TAO, earns about 4.61% a year as of 28 Nov 2026, and avoids alpha price risk.", cost: "$100 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Pick one subnet to study on taostats, checking its alpha price, emissions, total stake and real activity, and only move part of the stake into its alpha token if you can state its thesis in one sentence.", cost: "about $2 of fees to move stake", time: "30 minutes a week" },
    { text: "Hold at least 60 days: daily TAO issuance halved from 7,200 to 3,600 in Dec 2025, so emissions are thinner and short stays earn little after swap fees.", cost: "the $100 stays staked", time: "60 days" },
    { text: "To exit a subnet stake, unstake back through the pool in small pieces and set a price limit, since large exits suffer slippage in the alpha pool.", cost: "about $2 of fees", time: "15 minutes" },
    { text: "Rotation rule: your alpha balance can grow while its TAO value falls, so if a subnet's alpha price drops against TAO for two weeks running, move back to root staking.", cost: "exit fees only", time: "10 minutes" },
  ],
  onre: [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "OnRe points are live at 1 point per ONyc per day, but OnRe has announced no token and its docs say points have no monetary value and no entitlement to anything.", cost: "nothing to check", time: "20 minutes" },
    { text: "Mint about 85 ONyc with the $100 of USDC on OnRe's own Solana app, at a NAV near $1.17, and hold it for the roughly 11% APY reinsurance yield, not for a promised airdrop.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For more points per ONyc, move the ONyc into Kamino, which paid 10x points in mid-Nov 2026, or hold srONyc on Exponent for about 7.7% with a loss cushion, instead of plain holding at 1x.", cost: "about $2 of gas to move", time: "15 minutes a week" },
    { text: "Hold at least 30 days and log the NAV and the points each week, since points count per ONyc held, not per dollar, and the NAV drifts with premiums earned.", cost: "the $100 stays in ONyc", time: "30 days" },
    { text: "To exit, redeem ONyc through OnRe's own app, which charges at least 0.20% and needs a verified wallet, or sell ONyc on Solana and accept the market price.", cost: "at least 0.20% to redeem", time: "15 minutes" },
    { text: "Rotation rule: junior jrONyc takes losses first at about 15.7%, so if you want yield without that risk, stay in senior srONyc or plain ONyc and skip the leveraged loops.", cost: "exit gas only", time: "10 minutes" },
  ],
  'hive-protocol': [
    { text: "Hive Protocol has no token of its own and no points program I could verify: it is a BTC staking service on B² Network that pays rewards in $B2, the chain's own token.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of BTC plus a little for B² gas, checking first that the service is available where you live.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Stake the $100 of BTC through Hive Protocol's own site on B² Network to help safeguard the chain, and record the $B2 reward rate and any lock or vesting terms before you confirm.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the BTC staked, the $B2 earned and Hive's TVL, which fell about 26% over 30 days to Nov 2026, so you can see whether the service is shrinking.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the stake spans more than one reward cycle, and keep the position small because the reward terms and vesting are not published in detail.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Before unstaking, read Hive's own unstaking rules on its site, since BTC staking services can queue withdrawals, and claim $B2 only from the protocol's own page.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if Hive's TVL keeps falling month after month or $B2 rewards stop being paid, unstake the BTC and move it to a larger, better-documented BTC staking venue.", cost: "exit gas only", time: "10 minutes" },
  ],
  opentrade: [
    { text: "OpenTrade has no token and no points program I could verify: it is a business-to-business yield service that sells T-bill yield to fintechs, not a farm for retail.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little AVAX for gas on Avalanche, OpenTrade's largest chain.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into a live OpenTrade-powered vault, such as the WOO X RWA Earn flexible vault paying about 3.2% APR on USDC, with daily interest and instant redemption.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APR, the interest paid and the redemption time, and check that the yield still tracks the T-bill rate rather than a promotional bonus.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: T-bill yield accrues slowly, so a short stay earns almost nothing, and the value here is the steady rate, not a token launch.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a second route, check the Nest vaults on Plume, which run on OpenTrade's infrastructure and are backed by WisdomTree tokenized funds such as WTGXX.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the yield is only as good as the off-chain T-bills and the custodian behind them, so if the vault's backing or manager changes, withdraw and re-check before redepositing.", cost: "exit gas only", time: "10 minutes" },
  ],
  'nonce-capital': [
    { text: "Nonce Capital has no token and no points program I could verify: it is a young risk curator, listed on DefiLlama on 30 Sep 2026, that manages vaults for others.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$100 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into a Nonce-curated vault on Morpho or through an ether.fi Liquid vault it curates, reading the vault's market list, caps and fee on the Morpho page first.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record the vault's share price, APY and the share of deposits that is withdrawable now, since Morpho vaults can lend out most of their cash.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: Nonce is only weeks old as a listed curator, so a longer window gives its allocations and its timelocks time to show how they behave.", cost: "the $100 stays in the vault", time: "60 days" },
    { text: "Before withdrawing, check whether the vault's curator has raised any market cap under its 3 to 14 day timelock, and claim any rewards only from the protocol's own page.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a market the vault lends to loses its peg, as xUSD did in the Stream Finance loss of Nov 2025, exit that vault at once rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  symbiotic: [
    { text: "Symbiotic has no token: it runs Symbiotic Points instead, live since Jun 2024 and now in Season 2, with no published conversion, supply or vesting.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$100 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into a Core V2 vault on app.symbiotic.fi, choosing a vault whose collateral and operator you have read, and keep the vault receipt token.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record your Symbiotic Points, the vault's TVL allocated to adapters and the yield, since the docs pay points per hour at 0.001 times the allocated TVL.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: points accrue by the hour on capital left in place, and Symbiotic's TVL fell from a $2.7B peak in Dec 2024 to about $239M by Nov 2026, so watch for further outflows.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, open Symbiotic's own Points page from its official site and check the season rules, and never pay to claim or follow a claim link from a message.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: points carry no contractual promise of a token, so if the vault's yield drops near zero and no token news arrives, treat it as a plain yield position and rotate out.", cost: "exit gas only", time: "10 minutes" },
  ],
  'plume-vaults': [
    { text: "Note the split first: the PLUME token already trades, so Plume Vaults has no new token to launch; the farm is the vault yield, not a Plume airdrop.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas, bridging to Plume if you use its native vaults.", cost: "$100 of capital and about $15 of gas", time: "15 minutes" },
    { text: "Deposit the $100 into one Plume Vault, such as nOPAL at about 10.9% APY or FACTOR at about 11.9% APY, and keep the nTOKEN receipt, which rises as yield flows in.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, the nTOKEN price and the underlying assets, such as Brazilian credit card receivables or T-bills, so you know what the yield rests on.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and check the redemption terms before you need the money, since some Nest vaults redeem same-day and others are delayed by liquidity.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For extra yield, check the Morpho lending markets and Pendle fixed-rate pools that accept Plume vault tokens, but only after reading their own pages for rates and risks.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the vaults lend against real-world borrowers, so if a vault's APY falls toward the T-bill rate, move to the vault with the best risk-adjusted yield and re-check its backing.", cost: "exit gas only", time: "10 minutes" },
  ],
  r25: [
    { text: "R25 has no token and no points program I could verify: it is vault infrastructure for RWA yield, and its products are the rcUSD token and its yield version rcUSDp.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of stablecoins plus gas for Pharos, where about 96% of R25's TVL sits.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into an R25 vault on Pharos through the protocol's own app, such as the Axil Prime Credit strategy, and keep the vault receipt token.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "On Sui instead, mint rcUSD and stake it for rcUSDp, the yield-bearing receipt backed by tokenized money market funds, and record the staking rate the app shows.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Hold at least 45 days and log the vault NAV and the yield each week, since R25 publishes no fee schedule and no per-vault returns, so your own log is the only record.", cost: "the $100 stays in the vault", time: "45 days" },
    { text: "Before withdrawing, read the vault's own redemption terms on R25's site, since curator vaults can settle redemptions on a delay, and claim only from the protocol's own page.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: DefiLlama lists no audits for R25, so keep the position small, and if any audit or security review appears, read it before adding a second deposit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'lightning-network': [
    { text: "The Lightning Network has no token, no points program and no app to farm: it is a Bitcoin payment network that moves BTC itself, so there is no launch here.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a Lightning node on your own machine, for example with LND, back up the seed and channel backups offline, and fund it with $100 of BTC plus on-chain fees.", cost: "$100 of capital and about $5 of fees", time: "1 hour to set up" },
    { text: "Open two or three channels to well-connected nodes, splitting the $100 across them, and keep the node online so it can route payments and earn fees.", cost: "about $5 of on-chain fees", time: "30 minutes" },
    { text: "Each week record the routing fees earned, the channel balances and any force-closes, since fee income is usually tiny and the point is learning the network, not profit.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold the channels open for at least 30 days so routing history builds up, and rebalance a channel only when one side is nearly empty and the fee is worth it.", cost: "the $100 stays in channels", time: "30 days" },
    { text: "To exit, close the channels cooperatively from your own node software, wait for the on-chain settlement, and never hand your seed or channel backup to anyone.", cost: "about $5 of on-chain fees", time: "30 minutes" },
    { text: "Rotation rule: routing fees rarely cover the capital and the uptime, so if a channel earns nothing for a month, close it and open one to a busier node instead.", cost: "exit fees only", time: "10 minutes" },
  ],
  rockawayx: [
    { text: "RockawayX has no token and no points program of its own I could verify: it is an investment firm that curates vaults for others, so the farm is the vault yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into the RockawayX RWA Vault on Kamino, which spreads USDC across OnRe reinsurance, Huma credit, Figure home equity loans and Solstice strategies.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, near 4.8% in 2026, and its allocation, since most of it has sat in the OnRe market, and check the Kamino page for any USDC incentives.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 45 days: the vault's yield comes from real-world credit that accrues slowly, and short stays earn almost nothing after Solana fees and spreads.", cost: "the $100 stays in the vault", time: "45 days" },
    { text: "For a SOL version, check the onycSOL vault on Exponent, managed by RockawayX, which targets 7 to 8% a year in SOL terms with a $10M deposit cap from Nov 2026.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: onycSOL borrows stablecoins against liquid staking tokens, so a sharp SOL drop can push it toward liquidation; if SOL falls hard, exit the leveraged vault first.", cost: "exit gas only", time: "10 minutes" },
  ],
  hyperithm: [
    { text: "Hyperithm has no token and no points program I could verify: it is a Tokyo and Seoul asset manager founded in 2018 that curates Morpho vaults.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$100 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into the Hyperithm USDC Apex vault on Morpho Ethereum, which paid about 5.44% net APY with a 10% performance fee and a 3-day timelock in Nov 2026.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, its allocation and its size, since the Apex vault is small, near $800k, and chases new collaterals such as mHyperBTC and mHYPER.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one allocation change, and do not add funds while the vault's liquid balance is only a small share of deposits.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a second route, check the Hyperithm cbBTC Apex vault on Monad, near $3.4M in deposits, and compare its net rate with the Ethereum vault before moving anything.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the Apex strategy adds untested collateral fast, so if a new market's oracle or liquidity looks thin, exit that vault rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  saturn: [
    { text: "The Saturn Foundation announced on 24 Nov that Season 2 Orbital Points end 28 Nov at 23:59 UTC and Season 3 Titan Points start 29 Nov, so join Season 3 fresh: registration for Seasons 1 and 2 closed on 16 Nov, so a new wallet cannot enter Season 2 anyway. Saturn's docs still show the original 8 Dec end date.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet, and check you are not in an excluded region.", cost: "$100 of capital and about $15 of gas", time: "15 minutes" },
    { text: "Swap the $100 of USDC for USDat 1:1 on Saturn's own app, then stake it for sUSDat, the yield-bearing version that carries Strategy's STRC dividend flow at about 10 to 11% a year.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record your Titan Points, the sUSDat rate and the USDat peg on Saturn's own points page, since the STRN token is confirmed but its claim mechanics are not yet announced.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 45 days: up to 5% of STRN supply was set aside for Season 2 holders, Season 3 terms are still to come, and unstaking sUSDat takes 3 to 7 days.", cost: "the $100 stays staked", time: "45 days" },
    { text: "For a higher points rate, check Pendle's yt-USDat, which earns 30x Orbital Points a day in Season 2, but remember yield tokens decay to zero at maturity, so size it small.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: sUSDat's yield rests on Strategy's STRC preferred stock, so if STRC's dividend is cut or the peg slips, unstake at once and hold plain USDat instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  lofty: [
    { text: "Lofty has no platform token and no points program I could verify: it is a marketplace selling $50 tokens in single rental houses, not a token farm.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open a Lofty account, pass its checks, and fund a fresh Algorand wallet with $100 plus a little ALGO for fees, keeping the seed offline and the funds separate.", cost: "$100 of capital and about $2 of fees", time: "20 minutes" },
    { text: "Buy two $50 tokens in one rental house on Lofty's marketplace, choosing a property whose rent history and occupancy you have read, and keep the tokens in your own wallet; Lofty charges 2.5% to buy.", cost: "$100 of capital plus 2.5% to buy", time: "20 minutes" },
    { text: "Each week record the daily rent paid in USDC, the property's occupancy and any marketplace offers, since Lofty's stated 9.2% average yield is disputed by independent reviews.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: rent accrues daily, but Lofty charges 2.5% to buy and 3% to sell, so a patient round trip eats about seven months of rent at the stated 9.2% yield, about ten months with one instant market order, and over a year if both sides are instant.", cost: "the $100 stays in tokens", time: "30 days" },
    { text: "Before selling, check the property's order book on Lofty's own marketplace, since thin properties can have no buyer at your price and the tokens are not title to the house.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Lofty's retail structure is untested with regulators and California took a consent order against it in 2022, so keep the position small and never treat tokens as owning real estate.", cost: "exit fees only", time: "10 minutes" },
  ],
  'tori-finance': [
    { text: "Tori Finance runs Cores points, live since 23 Jun 2026, but no token has been promised for them, so farm only with money you would hold in strUSD for its yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$50 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Swap the $50 of USDC for trUSD 1:1 on Tori's own app, then stake it for strUSD, which accrues yield from a delta-neutral book of basis trades and money market placements.", cost: "$50 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record your Cores, the strUSD exchange rate and the advertised APY, near 15% against Ethena's 3.5%, and ask whether that gap is skill or risk, since the book is off-chain.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: the pre-deposit phase has ended, the vault is now the Ecosystem Vault with a soft lock-up, and strUSD unstaking takes seven days.", cost: "the $50 stays staked", time: "60 days" },
    { text: "Check the deposit cap in the app before adding funds, since the round was capped near $50M and nearly full, and never lock Pendle YT-strUSD, which cannot be withdrawn once locked.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the yield book is run off-chain, and founder Samed Düzçay is publicly named, so the risk is the off-chain book, not an anonymous team: if the strUSD rate stops rising or a loss is reported on-chain, exit at once and log it.", cost: "exit gas only", time: "10 minutes" },
  ],
  lagoon: [
    { text: "Lagoon has no token and no points program I could verify: it is vault infrastructure that lets curators launch ERC-7540 vaults, so judge each vault, not Lagoon.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $15 of ETH for gas on Ethereum mainnet.", cost: "$100 of capital and about $15 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into one public Lagoon vault, such as a market-neutral vault from Tulipa Capital, Gami or 9Summits, and read that vault's strategy, fees and curator first.", cost: "$100 of capital and about $15 of gas", time: "20 minutes" },
    { text: "Each week record the vault's NAV, its net APR, listed near 3 to 10.4% across Lagoon vaults, and any pending redemption requests, since withdrawals settle at NAV on the curator's schedule.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: Lagoon vaults are asynchronous, so a deposit request settles later at the vault's NAV, and a short stay can straddle two valuations.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, submit the redemption request on Lagoon's own app and note the settlement time, since the curator, not the contract, decides when it pays out.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Lagoon publishes no fee schedule for its own platform, so if a vault's fees or NAV reporting go unclear, withdraw and move to a vault with published terms.", cost: "exit gas only", time: "10 minutes" },
  ],
};

/** The category's risk type, from the category name alone. */
function categoryRisk(category: string | null): string {
  const c = (category ?? '').toLowerCase();
  if (c.includes('stablecoin') || c.includes('cdp')) return 'Depeg risk: the peg can break and the collateral can fall short';
  if (c.includes('curator') || c.includes('allocator') || c.includes('aggregator') || c.includes('indexes')) return 'Counterparty/curator risk: returns depend on the manager\u2019s picks';
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity manager') || c.includes('leveraged farm') || c === 'farm') return 'Impermanent-loss risk: the pool can move against the position';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) return 'Liquidation/oracle risk: leverage and price feeds can liquidate the position';
  if (c.includes('restak') || c.includes('staking pool')) return 'Slashing/counterparty risk: staked assets can be slashed or locked';
  return 'Smart-contract risk: the code can fail or be exploited';
}

/**
 * One line of risk for a row, from the snapshot record alone: the category
 * risk type, plus flags for a 7d spike (the +100% cap binds), an unknown age
 * (no listed date) and single-chain vs multi-chain exposure.
 */
function riskFor(p: SnapshotProtocol): string {
  const parts = [categoryRisk(p.category)];
  if (p.change_7d !== null && p.change_7d > 100) parts.push(`7d growth +${p.change_7d.toFixed(1)}% is capped at +100% \u2014 a small-base spike, not a trend`);
  if (p.listed_at === null) parts.push('age unknown \u2014 listed date absent');
  parts.push(p.chains.length <= 1 ? 'single-chain exposure' : 'multi-chain');
  return parts.join('; ');
}

/**
 * One line of confidence for a row, from its comparable: high when the
 * category has at least 5 live names and its median sits within 2x of the
 * global median, low when it has at most 1 live name, no median, or a median
 * more than 3x from the global median, medium otherwise.
 */
function confidenceFor(row: MultipleRow | undefined, globalMedian: number): string {
  const g = globalMedian.toFixed(3);
  if (row === undefined || row.median === null || row.n === 0) return `low \u2014 no live comparable in this category (global median ${g}x)`;
  const spread = Math.abs(row.median - globalMedian) / globalMedian;
  const level = row.n >= 5 && spread <= 1 ? 'high' : row.n <= 1 || spread > 3 ? 'low' : 'medium';
  return `${level} \u2014 ${row.n} live comparable${row.n === 1 ? '' : 's'}, category median ${row.median.toFixed(3)}x vs global ${g}x`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age), never from a hand-written list of names, unless a hand-written plan
 * for the slug sits in CUSTOM_FARM_PLANS. Farming in 2026 is points
 * programs that run for months with sybil screens, so the plan is built
 * around sustained, varied, weekly activity on one wallet, a cost-per-point
 * log, and claiming only from the protocol's own published link.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const custom = CUSTOM_FARM_PLANS[p.slug];
  if (custom !== undefined) return custom;
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const gas = gasFor(chain);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: chain === 'Ethereum' ? 'about $15 of gas for the first transaction' : chain === 'Bitcoin' ? 'about $5 of gas for the first transaction' : 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: `Open ${p.name}'s own docs and points page first, and learn how points are earned, whether they decay or reset each season, and what a farm can plausibly expect.`,
      cost: 'nothing but the hour',
      time: '30 to 60 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and vary the action so the activity reads as real use rather than a burst inside 48 hours.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity spans more than one snapshot, and log each week's cost per point.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points page from its official site and claim only from the link it publishes, never pay to claim, and never follow a claim link from a message.`,
      cost: 'no fee to check',
      time: '10 minutes',
    },
    {
      text: `If a week's gas and fees keep costing more than the points are plausibly worth, rotate out, unwind in steps, and keep the farm log so the position can be repeated.`,
      cost: 'exit gas only',
      time: '10 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      ratio: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/**
 * The pre-token protocols at or above the floor that the board holds back, with
 * the reason each one reads from the snapshot's own fields. Twenty of them
 * carry no visible reason: the house rule held them back on DefiLlama's parent
 * record, a field this snapshot does not carry, and the dashboard says exactly
 * that instead of inventing a reason.
 */
export function setAsideRows(snapshot: Snapshot): SetAsideRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && p.tvl_usd >= snapshot.floor_usd && !snapshot.watchlist.includes(p.slug))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      reason: exclusionReason(p) ?? 'held by the house rule on DefiLlama\u2019s parent record, a field this snapshot does not carry',
    }));
}

/** Counts of the below-floor pre-token protocols the board holds back, by reason. */
export function setAsideBelowFloor(snapshot: Snapshot): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of snapshot.protocols) {
    if (!isPreToken(p) || p.tvl_usd >= snapshot.floor_usd) continue;
    const reason = exclusionReason(p);
    if (reason === null) continue;
    counts[reason] = (counts[reason] ?? 0) + 1;
  }
  return counts;
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    multiple: row.model.multiple,
    multiple_source: row.model.multiple_source,
    multiple_n: row.model.multiple_n,
    multiple_median: row.model.multiple_median,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    risk: row.risk,
    confidence: row.confidence,
    launch_note: row.launch_note,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const { globalMedian, byCategory } = liveMultiples(snapshot, model);
  const setAside = setAsideRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const multiples = [...byCategory.values()]
    .filter((m) => board.some((r) => (r.category ?? 'Other') === m.category))
    .sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_median: round4(globalMedian),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    set_aside_size: setAside.length,
    watchlist: snapshot.watchlist,
    rows: board.map(radarRow),
    live,
    multiples,
    set_aside: setAside,
    set_aside_below_floor: setAsideBelowFloor(snapshot),
    farmPlans: Object.fromEntries(Object.entries(CUSTOM_FARM_PLANS).map(([slug, steps]) => [slug, steps.map(stepText)])),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  if (board.length < 100) return `the board holds ${board.length} rows, fewer than the gate's 100`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
