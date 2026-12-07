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
  /** One line of verdict: the row's biggest contribution factor, from snapshot fields and model outputs. */
  verdict: string;
  /** The starter's flat-0.25x baseline, same inputs: implied value under RESEARCH.md §3.1's formula. */
  naive_implied: number;
  /** The row's rank under the flat baseline (1 is strongest), for the divergence table. */
  naive_rank: number;
  /** naive_rank minus rank: positive means this model ranks the row higher than the flat baseline. */
  rank_delta_vs_naive: number;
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
  /** One line of verdict: the row's biggest contribution factor. */
  verdict: string;
  /** The starter's flat-0.25x baseline implied value, same inputs. */
  naive_implied: number;
  /** The row's rank under the flat baseline (1 is strongest). */
  naive_rank: number;
  /** naive_rank minus rank: positive means this model ranks the row higher than the flat baseline. */
  rank_delta_vs_naive: number;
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
  /** Live-token protocols in the snapshot: every protocol that records a token, whether or not it is a comparable. */
  live_total: number;
  /** Live-token protocols with a positive market cap and TVL: the comparables the multiples are shrunk from. */
  comparable_count: number;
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

/**
 * The starter's flat-0.25x baseline (RESEARCH.md §3.1, constants verbatim):
 * implied = TVL x 0.25 x (1 + clamp(7d, -60, 120) / 100 x 0.5)
 *           x (0.6 + min(age, 1095) / 1095 x 0.4).
 * A null 7d counts as 0 and the age is the board's resolved age (365 where
 * listed_at is null) — the same conventions the model itself uses, so the
 * two rankings differ only in the multiple and the weights, never in the
 * inputs. Used only for the divergence table; it never scores the board.
 */
export function naiveImplied(tvlUsd: number, change7d: number | null, ageDaysResolved: number): number {
  const growth = 1 + (clamp(change7d ?? 0, -60, 120) / 100) * 0.5;
  const maturity = 0.6 + (Math.min(ageDaysResolved, 1095) / 1095) * 0.4;
  return tvlUsd * 0.25 * growth * maturity;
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
  // The flat-baseline ranking over the same rows, for the divergence table:
  // same TVL, 7d and resolved age, only the starter's formula differs.
  const naiveRanked = scored
    .map((s) => ({ slug: s.p.slug, naive: naiveImplied(s.p.tvl_usd, s.p.change_7d, s.age ?? model.unknown_age_days) }))
    .sort((a, b) => b.naive - a.naive || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const naiveRank = new Map(naiveRanked.map((n, i) => [n.slug, i + 1] as const));
  const naiveBySlug = new Map(naiveRanked.map((n) => [n.slug, n.naive] as const));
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
      risk: riskLine(s.p, age),
      confidence: confidenceLine(row, globalMedian, age, s.p.change_7d),
      verdict: verdictFor(s.p, s.implied, round4(s.multiple), round4(s.growthPct), round4(s.growthMult), round4(s.maturityMult), s.age, row, globalMedian),
      naive_implied: Math.round(naiveBySlug.get(s.p.slug)!),
      naive_rank: naiveRank.get(s.p.slug)!,
      rank_delta_vs_naive: naiveRank.get(s.p.slug)! - (i + 1),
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
  if (chain === 'Ethereum') return 1;
  if (chain === 'Bitcoin') return 1;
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
    const vaultName = name.replace(/ vaults?$/i, '');
    return `Deposit $${capital} into a ${vaultName} vault on ${chain} and keep the vault shares.`;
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
 * Launch flags, hand-written per slug and verified against live sources:
 * 162 rows carry a flag (the 4 original notes from 2026-11-28 plus 157 new
 * ones researched 2026-12-06, plus Plume Vaults, whose own plan states
 * PLUME already trades). USDD is a live $1.331B stablecoin (DefiLlama,
 * 6 Dec 2026), TAO trades at about $147-157 with about a $1.72-1.85B market
 * cap and dTAO alpha tokens have been live since 2025-02-13, the Lightning
 * Network has no native token, and Noble has issued no native token. A slug
 * absent here carries no flag.
 */
export const LAUNCH_NOTES: Record<string, string> = {
  usdd: 'Already trading: USDD is a live stablecoin of about $1.331B (DefiLlama, 6 Dec 2026), minted from TRX, sTRX and USDT collateral. The implied value is a model output on a snapshot record quirk (mcap_usd null), not a launch candidate.',
  'bittensor-dtao': 'Already trading: TAO trades at about $147-157 with about a $1.72-1.85B market cap (6 Dec 2026), and dTAO subnet alpha tokens have been live since 2025-02-13, one per subnet traded against TAO in its own on-chain pool. There is no single dTAO token to launch.',
  'lightning-network': 'No token and no points program: the Lightning Network is a Bitcoin payment network that moves BTC itself \u2014 it has no native token, no app and no launch to farm for.',
  noble: "Points live, no token plan: Noble is a chain built to issue other people's assets such as native USDC via IBC, its validators are paid from fees, and no token plan has been published. Noble Points Season 2 is live through the USDN Points Vault, about 1 point a day per $100 of USDN, with a fixed 2% allocation for Season 2 holders, but points are not a token launch.",
  'plume-vaults': 'Already trading: the PLUME token already trades, so Plume Vaults has no new token to launch; the farm is the vault yield, not a Plume airdrop.',
  'k3-capital': "No launch signal: K3 is an institutional asset manager running Morpho vaults as a service line, with no token and no points program found.",
  'axis': "Possible but unconfirmed: Axis raised $5M in Dec 2025 led by Galaxy Digital and runs a fast-growing yield product, but it has announced no token and no points program.",
  'b14g': "Uncertain: the b14g Point Program was live for BTC depositors before a 31 Oct 2026 security incident, and whether it has resumed is unconfirmed on 6 Dec 2026; no token has been announced, and a 58.5% TVL fall in 30 days weakens the case.",
  'valos': "No launch signal: Valos is a permissioned institutional private-credit vault run by a Finnish issuer, with no token and no points program.",
  'curvance': "Possible but unproven: CVE is documented as the governance token with veCVE fee sharing, yet Curvance's own terms say no token has been issued and Bytes points are live but carry no published conversion.",
  'clearstar': "No launch signal: Clearstar is a Swiss risk advisory firm whose vaults are client products, with no token and no points program of its own.",
  'ember': "Weak signal: Ember's FAQ says vault tokens are receipts rather than a protocol token, and no token or points program has been announced, though a Binance RWA Earn campaign is live.",
  'doppler-finance': "Already trading, no launch signal: XDP launched 28 Sep 2026 on Base with about a $13M market cap, so the token exists and the farm is yield plus Season 3 points.",
  'galaxy-curation': "No launch signal: Galaxy Digital is already public on Nasdaq, and its curation arm is an institutional product line with no token and no points.",
  'tydro': "Strongest signal in this batch: Kraken announced the INK token in Jul 2025 with a 1 billion supply and an airdrop through Kraken Drops, but no date or points conversion has been set.",
  'aegis-yusd': "Clearest confirmed launch in this batch: Aegis Points Season 2, which started 17 Nov 2026, is the final phase before the AEG TGE with 6% of supply set aside for the season.",
  'shift-defi': "Unconfirmed: Shift has no token and no points program of its own, and the only airdrop angle is Extended-related points on its extUSD vault.",
  'infinifi': "Already trading, no launch signal: INFI's TGE was 17 Nov 2026 on Ethereum and Base with listings on Gate, OKX, Kraken and KuCoin, so the farm is Season 3 points paying INFI.",
  'armitage-by-wintermute': "No launch signal: Armitage is Wintermute's curation arm on Morpho, a private trading firm's product line with no token and no points program.",
  'manta-cedefi': "No new token: MANTA already trades and the CeDeFi MANTA reward rounds ended with the 10th and final round in Apr 2026, so CeDeFi now pays yield only.",
  'liminal-basis': "Pure speculation: Liminal has no token and no points program, and the team warns that $LIM claim pages are scams, so the farm is basis yield only.",
  'apex-omni': "Already trading, no first launch: APEX has traded since 2022, and APE Season 1 points feed a future airdrop allocation rather than a first TGE.",
  'reti-pooling': "No launch signal: Réti is infrastructure for Algorand consensus with no token and no points, and the return is ALGO itself.",
  'yuzu-money': "Possible but unconfirmed: $YUZU is described in the docs and the site mentions a Points program, but no TGE, supply or conversion has been published.",
  'drakewell': "No launch signal: Drakewell is an institutional structured-product issuer with no token and no points, and retail users cannot mint its products directly.",
  'decibel': "Real launch signal, no date: the roadmap puts the DCBL token in Q4 2026 and beyond with a significant share reserved for Amps holders, but no date or conversion rate has been set.",
  'keyrock': "No launch signal: Keyrock is an established trading and investment group whose Morpho vault is a product line, with no token and no points program.",
  'project-x': "Possible but unscheduled: PRJX is in the roadmap with 12% of supply earmarked for an airdrop, but the points program was retired for direct USDC rewards and no TGE date exists.",
  'exponent-yield-exchange': "Unconfirmed: Exponent has announced no token and no airdrop, though its $7.1M funding round included token warrants, so a future token is plausible but not scheduled.",
  'mezo-earn': "Already trading, no launch signal: MEZO trades at about $0.0018 with near $0.9M market cap, down about 99% from its Apr 2026 high, so the farm is BTC yield, not a launch.",
  'arrakis-modular': "Stale signal: $SPICE was announced years ago with no launch date and no points program, so the launch case has gone cold and the farm is LP fees.",
  'firelight': "Unconfirmed: Firelight Points exist for early participants but no token and no conversion have been announced, so the value is cover premiums, not a launch.",
  'vishwa': "No launch signal: Vishwa is B2B infrastructure for AI agents with no token, no points program and no retail app, and its TVL reflects institutional vaults.",
  'flux-finance': "No launch signal: Flux has no native token, governance runs through ONDO which already trades, and no points program exists.",
  'gami-labs': "No launch signal: Gami Labs is an institutional asset manager with no token and no points program.",
  'noon': "Real signal, unconfirmed timing: NOON is designed for users with 65-80% of supply to them and no VC allocation, and points convert monthly, but the Q2 2025 TGE passed with no live trading confirmed.",
  'xrpl-dex': "No token to launch: the XRPL DEX is a native feature of the XRP Ledger, XRP already trades, and the farm is LP fees only.",
  'gmx-solana': "Unlikely now: GMTrade merged back into GMX in Oct 2026 and GMX already trades, so a separate GMTrade token is unlikely even though GT points continue with no TGE date.",
  '3f': "Plausible but unconfirmed: 3F raised $4.75M through SAFEs with 1:1 token warrants, but the app is still in private beta with no token, ticker or points program.",
  'phoenix-perp': "No launch signal: Phoenix has no token and no points program, and its live rewards are USDC rebates on funding, so there is no launch to farm.",
  'risex': "Real but unconfirmed signal: the docs promise a future token distribution with 100% of Season 1 points going to users, but no token, ticker or conversion has been announced.",
  'project-0': "Real signal, slipped timing: the token plan is published with 20% of supply to the community, but the TGE target slipped from 2025 with no new date.",
  'current': "Possible but unconfirmed: a points program is live on Current, but no token, ticker or conversion has been announced.",
  'tulipa-capital': "No launch signal: Tulipa Capital is a risk-curation firm with no token and no points program, and its vaults are a service.",
  'plasma-one': "XPL already trades (about $0.025 to $0.09, down about 95% from its $1.68 all-time high), so there is no token left to launch: the farm is card cashback and vault yield, not a launch.",
  makina: "MAK has a live points program (Season 3 announced May 2026, 25M MAK earmarked) but no TGE date, so a launch is plausible yet unscheduled.",
  'xion-finance': "The row is unverifiable (its DefiLlama page returns a 404 and XION chain DeFi TVL is only about $3,207) while the XION token already trades, so there is no launch signal here.",
  'felix-vaults': "Felix Points have run since Apr 2025 with no token announced and Polymarket pricing a 2026 token at only about 9.8%, so a launch is possible but far from likely.",
  're7-labs': "Re7 is a curator with no token and no points program, so a launch is unlikely: it earns fees from vaults, not from issuing a token.",
  'bitlayer-ybtc-family': "BTR already launched and trades (about $0.033 to $0.041 after an Apr 2026 TGE), so there is no new token to launch: YBTC is a pegged asset, not a launch vehicle.",
  'vfat.io': "vfat.io has no token and no points program of its own, so a launch is unlikely: it is a tool for finding other protocols' farms.",
  'origami-finance': "OGMI already exists as a thin micro-cap fee-share token and Ori points Season 3 is active, so the points may convert but no new token launch is expected.",
  'plasma-saving-vaults': "There is no token to launch: the vaults pay yield plus unpublished XPL rewards, and XPL itself already trades.",
  'agni-finance': "Agni has no token listed and only an unconfirmed claim of AGI LP rewards, so a launch is speculative at best.",
  lulo: "Lulo has no token and no points program, only a referral scheme, so a launch is unlikely unless the team announces one.",
  'hylo-protocol': "Hylo XP Season 1 is running with no token, TGE or airdrop announced, so a launch is possible but entirely unscheduled.",
  nuva: "NUVA Points are live with no published conversion and a potential 2026 listing mentioned but unconfirmed, so a launch is plausible yet unverified.",
  'ultrayield-curator': "UltraYield is a hedge-fund curator with no token, no points, no audits and no team page, so a launch is unlikely.",
  bisonfi: "BisonFi has no website, app, token or team at all, so there is nothing to launch: it is a prop AMM reachable only via Jupiter.",
  'marginfi-lending': "MRGN points are live 1:1 on Project 0 but the token slipped past its promised 2025 date with no new TGE date, so a launch is likely eventually but not soon.",
  'theo-network-thbill': "Theo Points Season 2 is live but no native token is announced, so a launch is possible yet unscheduled: thBILL is a T-bill product, not a launch vehicle.",
  'mystic-finance-lending': "Mystic has no token and no points of its own, so a launch is unlikely: the only airdrop angle is indirect, via Citrea's $CTR campaign.",
  communityv3: "No token can ever launch: the factory owner is burned, so the protocol fee can never turn on and LPs keep 100% of fees by design.",
  'chain-fusion': "Chain Fusion is an ICP protocol feature, not a product, and ICP already trades, so there is no launch to farm for.",
  'zoo-finance': "Zoo has no token announced and no points program, though its $10M raise and novel future-rights vaults make a future token plausible but unscheduled.",
  'bouncebit-prime': "BB already trades (migrated to BNB Chain after the L1 retired post-exploit), so there is no new launch: Prime is a vault line, not a token.",
  'anemoy-capital': "Anemoy is a professional fund with $500K minimums and no token or points, so a launch is very unlikely: retail access is only via wrappers.",
  'tempo-stablecoin-dex': "Tempo has no native token by design (fees are paid in any TIP-20 stablecoin), so a launch is ruled out by the chain's own design.",
  'manifest-trade': "Manifest has no token, no points and no audits, so a launch is unlikely: it is an order book whose value is trading fees.",
  'd2-finance': "D2 has no verified token (an unverified D2 coin on Arbitrum is not official), so a launch is possible but unconfirmed.",
  'august-digital': "August is a Morpho curator with no token and no points program, so a launch is unlikely: it earns curation fees.",
  'templar-lending': "Templar Points are live with no token announced, so a launch is plausible but unscheduled: points are the only launch signal.",
  'reya-perps': "REYA is confirmed (8B supply, 45% community, CoinList sale done) with RCP Season 2 distributing 3% of supply, so a TGE is likely: only the date is missing.",
  'neutral-trade': "NT Points Season 2 is active with no token announced, so a launch is plausible but unscheduled.",
  fstswap: "FIST already trades ($0.2341, $43M market cap, fully circulating since 2022), so there is no new launch: the farm is LP fees plus FIST emissions.",
  'sygnum-fiusd-liquidity-fund': "FIUSD itself is the token, a permissioned security token already live, so there is no new launch and no retail farm.",
  'stellar-dex': "Stellar DEX is a protocol-level order book, not a product, and XLM already trades, so there is no launch to farm for.",
  'predict-fun': "PREDICT is announced (1B supply, 7% Season 1 airdrop) but its TGE was delayed twice with no new date, so a launch is likely but its timing is unreliable.",
  'estate-protocol': "Estate has no verified protocol token (the ESTATE symbol tracks no coins), so a launch is unconfirmed: the product is fractional property, not a token.",
  'katana-pre-launch': "KAT already launched Mar 18 2026 and trades near $0.0022 (down about 92% from its high), so the pre-launch farm is over and there is no new launch.",
  'avant-aveth': "AVANT's TGE was postponed to mid-Sep 2026 with no launch confirmation found by Dec 6, so its status is unverified, and the Solana AVANT token is an unrelated wash-traded copy.",
  'felix-cdp': "Felix Points have run since Apr 2025 with no token announced, so a CDP launch is possible but unlikely soon: same protocol as rank 64, different route.",
  'rif-on-chain': "RIF has traded since Nov 9 2018, so there is no new token to launch: USDRIF and RIFP are product tokens, not a launch.",
  '3jane-lending': "3Jane has no token and no points program, so a launch is unlikely: it is an uncollateralized credit protocol, not a points farm.",
  'y10k-capital': "Y10K is a curator with no token and no points program, so a launch is unlikely: its business is pre-deposit campaigns for other chains.",
  'hyperbeat-earn': "BEAT's airdrop is confirmed via Foundation terms, but no TGE date has been announced as of 6 Dec 2026, and the Hearts points program ended on 4 Nov 2025 with all 51M Hearts distributed, so new deposits earn no points; the $0.038 BEAT on price trackers is Audiera's token, not Hyperbeat's.",
  'adrastea-validator': "ADRA is described as a governance token distributed in boost epochs, but its trading status is unconfirmed, so a launch is possible yet unverified.",
  'native-credit-pool': "Native has no token and no points program, so a launch is unlikely: it is a market-maker lending pool.",
  defindex: "DeFindex has no token and no points program and is mostly B2B infrastructure, so a launch is unlikely.",
  fira: "There is no FIRA token by design: Fira is owned by Usual DAO and governed by USUAL, which already trades, so a launch is ruled out.",
  paimon: "Paimon Points are live and gate Launchpad tiers, but no Paimon governance token is announced, so a launch is plausible yet unscheduled.",
  'rocksolid-network': "RockSolid has no token and no confirmed points program, so a launch is unlikely: the MegaETH vault's points are MegaETH's, not RockSolid's.",
  'gamma-research': "Gamma is a curator with no token and no points program, so a launch is unlikely: and it is a different project from the GAMMA token.",
  'steer-protocol': "Steer Points are live (1x per USD per day, up to 2x with boosters) with no token announced, so a launch is plausible but unscheduled.",
  agua: "Agua's app, points and token could not be verified at all, so a launch is unverified: the row may be a data artifact.",
  goose: "GOOSE exists as an emissions and governance token but its trading status is muddled by same-ticker meme coins, so there is no clean new launch to farm for.",
  antarctic: "AX Points Season 1 is live with a confirmed airdrop and no tokenomics or date published, so a launch is likely eventually but unscheduled.",
  'ultrayield-vaults': "UltraYield Vaults has no token and no points program, so a launch is unlikely: same parent as rank 74, different row.",
  'bucket-cdp': "BUCK and BKT already exist, so there is no new launch: the speculative angle is the future BUT token tied to Bucket Points.",
  'strata-markets': "Strata Season 0 points are live with no published conversion and no token announced, so a launch is possible but entirely speculative.",
  'perena-vaults': "Petals Season 1 is active with no token or TGE announced, so a launch is plausible but unscheduled.",
  waterline: "Waterline is a Morpho curator with no token and no points program, so a launch is unlikely.",
  growihf: "GrowiHF has no token and only an unconfirmed points and membership mention, so a launch is unlikely: the adjacent $HEAT token belongs to Hibachi, whose points program already ended.",
  'tessera-v': "Tessera V has no website, app, token or team, so there is nothing to launch: it is a prop AMM reachable only via Jupiter.",
  'flowdesk': 'No launch signal: Flowdesk is a regulated market maker that began curating two Morpho vaults on Ethereum in 2026, with no token and no points program announced.',
  'binaryx-platform': 'Launch status unverified: the Polygon real-estate platform distributes marketplace fees to BNRX holders per one article, but no BNRX trading venue could be found and it must not be confused with the BNB Chain GameFi token BNX.',
  'metalx-swap': 'No launch signal: MetalX Swap is a zero-gas AMM on the XPR Network with no token of its own and no points program; XMD and XMT belong to the wider Metal ecosystem, not to the swap.',
  'syntropia': 'Possible but undated: Syntropia plans a $SIA governance token with oSIA rewards at TGE and about 50 percent of supply for LPs, but no TGE date has been announced and its homepage showed 0.00 percent APYs.',
  'exponent-strategy-vaults': 'No launch signal: Exponent Finance has announced no token, TGE or airdrop as of November 2026, and farms only through live vault yields and Rewards Hub campaigns.',
  'bulk': 'Possible but undated: BULK pays AURA points at 1M a week with a reported 30 percent community allocation and full unlock at TGE, but there is no TGE date, conversion rate or snapshot.',
  'byreal': 'No launch signal: the Bybit-incubated Solana DEX has no token and no confirmed airdrop, and its xPoints for xStocks activity come with no official statement that they convert to a token.',
  'katana-dex': 'No launch signal: Katana is Sky Mavis’s Ronin DEX with no token of its own, and KAT belongs to the separate Katana L2, so LP farms pay RON, not a Katana token.',
  'abstract': 'No token, chain closing: Igloo posted on 6 October 2026 that Abstract is winding down, publicly ruled out a token, and the chain shuts down on 15 December 2026.',
  'turboflow-perps': 'Possible but unconfirmed: TurboFlow points are live for trading, referrals and campaigns, but the program states they are not cash, tokens or a guaranteed future benefit, and no token or TGE has been confirmed.',
  'exponent-risk-tranching': 'No launch signal: this is the same Exponent Finance protocol as the strategy vaults, with no token announced, and the farm is the senior and junior tranche yield.',
  'nemo-trading': 'No launch signal: NEMO Trading runs managed market-neutral vaults on Upshift with no token and no points program; its USDC Prime vault is a yield product, not a launch candidate.',
  'syncswap': 'Confirmed but undated: SYNC will launch with a 100M supply and 100 percent of the airdrop to the community with no VCs, but there is still no TGE date or token contract as of December 2026.',
  'hakutora': 'No launch signal: Hakutora is a Morpho risk curator with no token and no points program, farming only for lending yield plus any Merkl MORPHO rewards.',
  'monolith-market': 'No launch signal: Monolith Market is a permissionless stablecoin factory on Ethereum with no token and no points program, and its audits are private.',
  't3tris-finance': 'No launch signal: t3tris is zero-fee vault infrastructure on Arbitrum and Robinhood Chain with no token, and about 96.7 percent of its TVL sits in two lead curators.',
  'hertzflow': 'Unlikely: HertzFlow Merits Season 3 runs 19 October to 14 December 2026 with no token, TGE or airdrop announced, the Merits Shop was empty, and TVL collapsed from a $7.42M high to about $0.59M.',
  'yieldfi': 'Confirmed but undated: YieldCrumbs points convert to a YieldFi governance token at TGE and one tracker calls the airdrop confirmed, but no allocation details or TGE date have been published.',
  '9summits': 'No launch signal: 9Summits is an on-chain risk curator with no token and no points program, and one of its Morpho vaults paid about 25 percent APY with about 86 percent of it from emissions.',
  'icarus-cl': 'Unverified: Icarus CL is a concentrated-liquidity hub on the RISE chain with no Icarus token or points program found, and it must not be confused with the separate RISEx perp DEX and its RISE Points program.',
  'strato-cdp': 'Imminent: STRATO’s native token TGE is expected in Q4 2026 with a 100M maximum supply and a 55.2 percent community allocation, and the current ERC-20 STRATO is redeemable 1:1 at TGE.',
  'fluxion-network': 'Possible but unconfirmed: Fluxion Points and xPoints are live for trading and liquidity in tokenized stocks on Mantle, but Fluxion has announced no token of its own.',
  'superearn': 'Unverified: SuperEarn pays yield in EarnUSDT on Kaia with 0 percent protocol fees, but its points or membership program is only described in snippets and the planned S-Bill staking is not live.',
  'stellar-amm': 'Already trading: XLM has traded since 2014, so there is no new token to launch; the farm is Stellar AMM liquidity fees plus AQUA emissions on Aquarius pools.',
  'kava-mint': 'Already trading and closed: KAVA has traded since its 2019 IEO, and governance zeroed the CDP debt limits, ending new USDX issuance, so only existing positions remain; Kava Lend was exploited on 2026-11-14 (about 55M KAVA drained) with no announced fix, so no new Kava Lend deposits.',
  'bima-cdp': 'No launch signal: BIMA has no governance token, and its USBD stablecoin has pivoted to collar loans where borrowers pay with upside above a call strike instead of cash interest.',
  'snuggle': 'No launch signal: Snuggle is an automated concentrated-liquidity manager with no token and no points program, charging a 15 percent performance fee on earnings only.',
  'qearn': 'Already trading: QUBIC already trades as the Qubic L1 native coin, and QEarn only locks QUBIC for a share of a 100B weekly emission pool, with no separate Qearn token.',
  'set-protocol': 'Dead: Set Labs announced that neither Set Protocol V2 nor the TokenSets interface will continue under development, and no Set token ever launched, so only legacy Sets remain to exit.',
  'defa-by-invoicemate': 'No launch signal: InvoiceMate has no token listed, advertises 8 to 18 percent APY on receivables cycles, and describes its mainnet as private with an audit marked Coming Soon.',
  'syntetika': 'Unverified: Syntetika’s hBTC vault pays yield plus Merkl rewards of up to 10 percent APR, but a $SYNT token is mentioned by only one directory and is unconfirmed.',
  'temple': 'No launch signal: Temple is the largest spot order-book DEX on Canton with no token and no retail points program (its leaderboard pays Canton Coin to institutional market makers only), and the TL token on CantonCap is an unrelated micro-cap.',
  'vault-street': 'Already trading: RESOLV already trades at about $0.011 with about a $6M market cap, and Vault Street is the Resolv pivot after the March 2026 USR hack that stole at least 11,400 ETH.',
  'vesu': 'Unverified: Vesu is a permissionless Starknet lender with no token listed, a points program mentioned only in passing by reviewers, and no audits listed.',
  'subfrost': 'Possible but undated: Subfrost’s Permafrost Preseason points convert to FUEL, the planned governance token, with a 180-day vesting, but no TGE has been announced and the protocol is unaudited.',
  'bend': 'No launch signal: Bend is a Berachain native lender with no token, and its farm is WBERA incentives earned by borrowing HONEY against WBTC or WETH since BGT was deprecated in July 2026, while BERA and HONEY already trade.',
  'boros': 'No launch signal by design: Boros is Pendle’s funding-rate derivatives layer with no new token, sending 80 percent of fees to vePENDLE holders while PENDLE already trades.',
  'vena-finance': 'No launch signal: Vena is Fluent’s native money market with no token, unpublished rates, fees and liquidation rules, and no audits listed; BLEND is Fluent’s chain token, not Vena’s.',
  'stablehodl': 'No launch signal: StableHodl has no token of its own and pays rewards in HLUSD, while its Boosted Points were tied to the HeLa $HELA TGE airdrop from the 2024 to 2025 era and no live program could be verified.',
  'btcfi-cdp': 'No launch signal: BTCFi CDP has no token of its own, BFC is Bifrost’s chain token and already trades, and BtcUSD’s market cap on Bifrost fell to about $71.6k in December 2026.',
  'goonfi': 'No launch signal: GoonFi is a Solana Prop AMM with no token and no points program announced, and the GOONFI pump.fun tokens are unverified with a Solflare Danger flag.',
  'tau-labs': 'No launch signal: TAU Labs is a vault curator and consultancy with no token and no points program, and its fees, strategy details, team and audits are all unpublished.',
  'valantis-sthype-restaking': 'Possible but unconfirmed: Valantis Points are live with weekly snapshots for holding stHYPE and using Valantis pools, but no Valantis token or TGE has been announced, while HYPE already trades.',
  'sharpbyte-capital': 'No launch signal: SharpByte Capital is a yield fund curating Morpho vaults on Monad with no token and no points program, farming only for vault yield plus WMON incentives.',
  'aftermath-aflp': 'Possible but undated: Aftermath’s own docs state there is no token, but a points program began on 8 December 2025 in bi-weekly epochs paying liquid SUI, and the team has confirmed a token may launch with no timeline.',
  'mezzanine': 'Possible but unconfirmed: Mezzanine points are live on its Hastra Optimizer senior and junior vaults, but no token or conversion has been announced and withdrawals take up to two weeks per epoch.',
  'mev-capital': 'No launch signal: MEV Capital is a fund curating Morpho vaults with no token and no points program, and one of its vaults took about $650,000 of bad debt in the Stream Finance xUSD collapse of November 2025, per Tiger Research.',
  'swan-dao': 'Already trading: SWAN already trades at about $0.34 with a fixed 10M supply, and the farm is SWAN emissions paid to sSwanUSD stakers over four years plus a 100,000 SWAN launch airdrop.',
  'block-analitica': 'No launch signal: Block Analitica is a risk advisory firm with no token and no user-facing product, and its only farmable route is the Moonwell Flagship USDC vault it curates with B.Protocol.',
  'flying-tulip-ftusd': 'Already trading: FT already trades as a LayerZero omnichain token with 100 percent of tokens unlocked, and the farm is ftUSD staking yield plus FT Rewards convertible to FT.',
  'granite': 'No launch signal: Granite is a Stacks sBTC lender with no token and no live points program, farming only its unusually cheap USDCx borrow rate near 1.65 percent APR.',
  'pangolins': 'No launch signal: Pangolins is a non-custodial Morpho risk curator with no token and no points program, and about 86 percent of its USDC vault sits in a single cbBTC market.',
  'nucleus': 'No launch signal: Nucleus is a yield provider for networks with no token and no points program found, and Plume Nest Points belong to the separate Nest protocol.',
  'anthias-labs': 'No launch signal: Anthias Labs is a risk advisory firm with no token and no user-facing product, and its only farmable route is the Moonwell Frontier cbBTC vault paying a 0.16 percent net APY.',
  'loopscale-curation': 'No Loopscale token by merger design: Loopscale Points still accrue and are promised to convert later in 2026 after the Orca merger into Formation, but the asset, ratio and date are all unconfirmed.',
  'alphagrowth': 'No launch signal: AlphaGrowth is a growth consultancy and risk curator with no token and no points program, farming only through its Euler vaults on Base and Monad.',
  'damm-capital': 'No launch signal: DAMM Capital curates tokenized non-custodial funds on Lagoon vaults with no token and no points program, and publishes no fee schedule.',
  'monarq': 'No launch signal: Monarq is a FalconX-backed asset manager curating the MXRPY vault on Flare with no token and no points program, farming only XRP-denominated yield.',
};

/**
 * Hand-written farm plans that override the template for one slug: the
 * researcher fills this in per protocol with real vaults, chains and
 * campaigns. Empty until then, so every row still gets the template.
 */
export const CUSTOM_FARM_PLANS: Record<string, FarmStep[]> = {
  'steakhouse-financial': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus about $1 of ETH for gas on Ethereum mainnet.", cost: "$150 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Steakhouse has no token and no points program announced, so farm only for the lending yield: check the Steakhouse High Yield USDC vault on Morpho Ethereum, the larger vault, and note its live APY, 6.68% over the last day and 5.86% over 30 days per Harvest's tracker on 5 Dec 2026; the board's first chain is Base, where Steakhouse runs smaller vaults.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $150 of USDC into the Steakhouse High Yield USDC vault on Ethereum and keep the vault shares; the vault lends USDC against a wide range of collateral, including the USDC PT-reUSD market on Ethereum. That market, PT-reUSD-10DEC2026, matures on 10 Dec 2026, so its share of the vault falls away days after this check: re-check the market list before depositing.", cost: "$150 of capital and about $1 of gas", time: "15 minutes" },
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
    { text: "This is not a launch farm: USDD already trades as a live stablecoin of about $1.331B, so there is no token to farm and no points program to join.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh Tron wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDT plus a little TRX for Tron energy and fees.", cost: "$150 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Swap the $150 of USDT for USDD 1:1 through USDD's Peg Stability Module, then stake it for sUSDD, which paid a 4% current APY on 15 Sep 2026 against a 6.79% trailing average.", cost: "$150 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Each week record the sUSDD rate on USDD's own dashboard and the JustLend USDD supply rate, near 4% in Oct 2026, and take the better of the two for the next week.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and watch the peg and the collateral ratio, about 135% (as of 20 Nov 2026), because the savings rate is only worth it while USDD holds $1.", cost: "the $150 stays staked", time: "30 days" },
    { text: "To exit, unstake sUSDD back to USDD on USDD's own site, then swap back to USDT through the PSM at 1:1, and never pay anyone to claim or unlock the position.", cost: "about $2 of fees", time: "10 minutes" },
    { text: "Rotation rule: about two-thirds of USDD supply was minted by the protocol's own Smart Allocator, not users, so if the savings rate falls below JustLend's USDT rate, move to USDT.", cost: "exit fees only", time: "10 minutes" },
  ],
  upshift: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Upshift's vaults run.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Upshift Points Season 2 is live in the app, but no Upshift token or TGE has been confirmed, so treat the points as speculative and the vault yield as the real return.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 into one Upshift vault on Ethereum through app.upshift.finance, such as a Sentora USDC vault, and keep the ERC-4626 receipt token.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week check the app's Points page and leaderboard, log the points earned and the vault APY, and note the vault's withdrawal window before you need the money.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: points accrue on dollars times days held, and some Upshift vaults take 24 hours to 4 days to return funds after a withdrawal request.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a bigger points rate, check the Doma Sentora Frontier vault on Ethereum, which pays 8 Frontier Points a day per $1 plus 5x Upshift Points, with a 4-day withdrawal period.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: if a vault's points multiplier drops or its withdrawal window lengthens, move the $100 to a vault with a shorter exit and a published multiplier.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bittensor-dtao': [
    { text: "There is no single dTAO token to launch: TAO already trades near $150 and dTAO subnet alpha tokens have been live since 13 Feb 2025, one per subnet.", cost: "nothing to check", time: "10 minutes" },
    { text: "Install Talisman or SubWallet, back up the seed offline, and buy $100 of TAO on an exchange, then withdraw it to your own wallet on the Bittensor network, not as wTAO on Ethereum.", cost: "$100 of capital and exchange withdrawal fees", time: "20 minutes" },
    { text: "Stake the TAO on the root network, subnet 0, to start: your stake stays in TAO, earns about 5.08% a year as of 6 Dec 2026, and avoids alpha price risk.", cost: "$100 of capital and about $2 of fees", time: "15 minutes" },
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
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Nonce curates Morpho vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into a Nonce-curated vault on Morpho or through an ether.fi Liquid vault it curates, reading the vault's market list, caps and fee on the Morpho page first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's share price, APY and the share of deposits that is withdrawable now, since Morpho vaults can lend out most of their cash.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: Nonce is only weeks old as a listed curator, so a longer window gives its allocations and its timelocks time to show how they behave.", cost: "the $100 stays in the vault", time: "60 days" },
    { text: "Before withdrawing, check whether the vault's curator has raised any market cap under its 3 to 14 day timelock, and claim any rewards only from the protocol's own page.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a market the vault lends to loses its peg, as xUSD did in the Stream Finance loss of Nov 2025, exit that vault at once rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  symbiotic: [
    { text: "Symbiotic has no token: it runs Symbiotic Points instead, live since Jun 2024 and now in Season 2, with no published conversion, supply or vesting.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Symbiotic runs its Core V2 vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into a Core V2 vault on app.symbiotic.fi, choosing a vault whose collateral and operator you have read, and keep the vault receipt token.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record your Symbiotic Points, the vault's TVL allocated to adapters and the yield, since the docs pay points per hour at 0.001 times the allocated TVL.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: points accrue by the hour on capital left in place, and Symbiotic's TVL fell from a roughly $2.5B peak in Dec 2024 to about $176.8M by 6 Dec 2026 (the board's snapshot TVL, from 14 Nov 2026, is $253.9M), so watch for further outflows.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, open Symbiotic's own Points page from its official site and check the season rules, and never pay to claim or follow a claim link from a message.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: points carry no contractual promise of a token, so if the vault's yield drops near zero and no token news arrives, treat it as a plain yield position and rotate out.", cost: "exit gas only", time: "10 minutes" },
  ],
  'plume-vaults': [
    { text: "Note the split first: the PLUME token already trades, so Plume Vaults has no new token to launch; the farm is the vault yield, not a Plume airdrop.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas, bridging to Plume if you use its native vaults.", cost: "$100 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Deposit the $100 into one Plume Vault, such as nOPAL at about 10.9% APY or FACTOR at about 11.9% APY, and keep the nTOKEN receipt, which rises as yield flows in.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, the nTOKEN price and the underlying assets, such as Brazilian credit card receivables or T-bills, so you know what the yield rests on.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and check the redemption terms before you need the money, since most Nest vaults usually redeem in 1 to 4 days, and FACTOR has several redemption windows.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For extra yield, check the Morpho lending markets and Pendle fixed-rate pools that accept Plume vault tokens, but only after reading their own pages for rates and risks.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the vaults lend against real-world borrowers, so if a vault's APY falls toward the T-bill rate, move to the vault with the best risk-adjusted yield and re-check its backing.", cost: "exit gas only", time: "10 minutes" },
  ],
  r25: [
    { text: "R25 has no token and no points program I could verify: it is vault infrastructure for RWA yield, and its products are the rcUSD token and its yield version rcUSDp.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of stablecoins plus gas for Pharos, where about 96% of R25's TVL sits. R25's terms exclude residents of the US, China including Hong Kong, and sanctioned countries, so check you are eligible first.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into an R25 vault on Pharos through the protocol's own app, such as the Axil Prime Credit strategy, and keep the vault receipt token.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "On Sui instead, mint rcUSD and stake it for rcUSDp, the yield-bearing receipt backed by tokenized money market funds, and record the staking rate the app shows.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Hold at least 45 days and log the vault NAV and the yield each week, since R25 publishes no fee schedule and no per-vault returns, so your own log is the only record.", cost: "the $100 stays in the vault", time: "45 days" },
    { text: "Before withdrawing, read the vault's own redemption terms on R25's site, since curator vaults can settle redemptions on a delay, and claim only from the protocol's own page.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: DefiLlama's protocol page lists no audits for R25, though R25's own site carries Sui and Polygon audit reports, so read those before adding a second deposit, and keep the position small.", cost: "exit gas only", time: "10 minutes" },
  ],
  'lightning-network': [
    { text: "The Lightning Network has no token, no points program and no app to farm: it is a Bitcoin payment network that moves BTC itself, so there is no launch here.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a Lightning node on your own machine, for example with LND, back up the seed and channel backups offline, and fund it with $100 of BTC plus on-chain fees.", cost: "$100 of capital and about $1 of fees", time: "1 hour to set up" },
    { text: "Open two or three channels to well-connected nodes, splitting the $100 across them, and keep the node online so it can route payments and earn fees.", cost: "about $1 of on-chain fees", time: "30 minutes" },
    { text: "Each week record the routing fees earned, the channel balances and any force-closes, since fee income is usually tiny and the point is learning the network, not profit.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold the channels open for at least 30 days so routing history builds up, and rebalance a channel only when one side is nearly empty and the fee is worth it.", cost: "the $100 stays in channels", time: "30 days" },
    { text: "To exit, close the channels cooperatively from your own node software, wait for the on-chain settlement, and never hand your seed or channel backup to anyone.", cost: "about $1 of on-chain fees", time: "30 minutes" },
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
    { text: "Hyperithm has no token and no points program I could verify: it is a Tokyo and Seoul asset manager that curates Morpho vaults.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Hyperithm curates Morpho vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into the Hyperithm USDC Apex vault on Morpho Ethereum, which paid about 5.44% net APY with a 10% performance fee and a 3-day timelock in Nov 2026.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY, its allocation and its size, since the Apex vault is small, near $800k on 30 Nov 2026, and chases new collaterals such as mHyperBTC and mHYPER.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one allocation change, and do not add funds while the vault's liquid balance is only a small share of deposits.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a second route, check the Hyperithm cbBTC Apex vault on Monad, $2.24M in deposits (3 Dec 2026), and compare its net rate with the Ethereum vault before moving anything.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the Apex strategy adds untested collateral fast, so if a new market's oracle or liquidity looks thin, exit that vault rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  saturn: [
    { text: "The Saturn Foundation announced on 24 Nov that Season 2 Orbital Points end 28 Nov at 23:59 UTC and Season 3 Titan Points start 29 Nov, so join Season 3 fresh: registration for Seasons 1 and 2 closed on 16 Nov, so a new wallet cannot enter Season 2 anyway.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, and check you are not in an excluded region.", cost: "$100 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Swap the $100 of USDC for USDat 1:1 on Saturn's own app, then stake it for sUSDat, the yield-bearing version that carries Strategy's STRC dividend flow at about 11.5 to 12% a year.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record your Titan Points, the sUSDat rate and the USDat peg on Saturn's own points page. Saturn's docs say points cannot convert into STRN and do not determine any allocation, while the Foundation's Season 3 announcement offers up to 5% of STRN for Titan Points: treat the STRN leg as announced but unconfirmed until claim mechanics appear.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 45 days: Season 2 offered up to 5% of STRN for Orbital Points and Season 3 offers up to 5% for Titan Points, plus a 20% Titan Points bonus for Season 1 and 2 holders with over 10M points. Exiting sUSDat is an async queue, request then operator processing then claim, targeting same-day to next-day with no binding deadline; the old 3 to 7 day figure was pre-V2 guidance, and a Curve sale is a separate, depth-limited exit at market price.", cost: "the $100 stays staked", time: "45 days" },
    { text: "For a higher points rate, check Pendle's yt-USDat, which earns 30x Titan Points a day in Season 3, but remember yield tokens decay to zero at maturity, so size it small.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: sUSDat's yield rests on Strategy's STRC preferred stock, so if STRC's dividend is cut or the peg slips, request the sUSDat unstake at once and hold plain USDat instead, remembering the exit is a queue, not instant.", cost: "exit gas only", time: "10 minutes" },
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
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Swap the $50 of USDC for trUSD 1:1 on Tori's own app, then stake it for strUSD, which accrues yield from a delta-neutral book of basis trades and money market placements.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record your Cores, the strUSD exchange rate and the advertised APY, about 12% against Ethena's about 5%, and ask whether that gap is skill or risk, since the book is off-chain.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: the pre-deposit phase has ended, the vault is now the Ecosystem Vault with a soft lock-up, and strUSD unstaking takes seven days.", cost: "the $50 stays staked", time: "60 days" },
    { text: "Check the deposit cap in the app before adding funds, since the round was capped near $50M and nearly full, and never lock Pendle YT-strUSD, which cannot be withdrawn once locked.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the yield book is run off-chain, and founder Samed Düzçay is publicly named, so the risk is the off-chain book, not an anonymous team: if the strUSD rate stops rising or a loss is reported on-chain, exit at once and log it.", cost: "exit gas only", time: "10 minutes" },
  ],
  lagoon: [
    { text: "Lagoon has no token and no points program I could verify: it is vault infrastructure that lets curators launch ERC-7540 vaults, so judge each vault, not Lagoon.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Lagoon hosts ERC-7540 vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Deposit the $100 into one public Lagoon vault, such as a market-neutral vault from Tulipa Capital, Gami or 9Summits, and read that vault's strategy, fees and curator first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's NAV, its net APR, listed near 3 to 12.3% across Lagoon vaults, with 9Summits vaults showing 12.31%, and any pending redemption requests, since withdrawals settle at NAV on the curator's schedule.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: Lagoon vaults are asynchronous, so a deposit request settles later at the vault's NAV, and a short stay can straddle two valuations.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, submit the redemption request on Lagoon's own app and note the settlement time, since the curator, not the contract, decides when it pays out.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Lagoon publishes no fee schedule for its own platform, so if a vault's fees or NAV reporting go unclear, withdraw and move to a vault with published terms.", cost: "exit gas only", time: "10 minutes" },
  ],
  'k3-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus gas for HyperEVM, where K3's largest public vault sits.", cost: "$150 of capital and about $2 of gas", time: "10 minutes" },
    { text: "K3 Capital has no token and no points program of its own, so farm only for vault yield: open the Morpho app and find the K3 USDC Vault V2 on HyperEVM, about $1.2M in deposits with a 5% performance fee in Nov 2026.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $150 of USDC into the K3 USDC Vault V2 on HyperEVM and keep the vault shares; the vault is small, so check its withdrawable liquidity on the Morpho page before you confirm.", cost: "$150 of capital and about $2 of gas", time: "15 minutes" },
    { text: "For a second route, check the K3 vault on Monad that lends to Galaxy, opened 27 Jul 2026 and opened to deposits from Ethereum via Chainlink on 8 Oct 2026, and compare its net APY with the HyperEVM vault.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault's share price, APY and the share of deposits withdrawable now, since Morpho vaults can lend out most of their cash.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and do not add funds while the vault's liquid balance is only a small share of deposits.", cost: "the $150 stays in the vault", time: "30 days" },
    { text: "Rotation rule: K3 is a curator, so your return rests on its market picks; if it adds a market whose collateral or oracle looks thin, exit that vault rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  'axis': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Axis runs its USDx arbitrage engine.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Axis is the quantitative yield protocol behind USDx, a synthetic dollar backed by a cross-venue arbitrage engine; it has no token and no points program I could verify, so farm for the yield, not a launch.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open the Axis app from the link on DefiLlama's Axis page, mint USDx with USDC or buy it on a DEX, then stake it for sUSDx, the yield-bearing vault that paid about 16.2% APY in Nov 2026.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the sUSDx rate, the USDx peg and any backing attestation Axis publishes, since the backing sits at centralised venues and the protocol has no reserve fund.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: the 16% rate is far above the T-bill, and DefiLlama's own note says the premium pays for an off-chain trading book with discretionary rewards, so watch whether the rate holds.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Before withdrawing, check whether Axis has announced a token or points program, and claim only from a link the protocol itself publishes, never from a message or a search ad.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: sUSDx holders get discretionary rewards rather than the book's returns passed straight through, so if the rate falls toward the T-bill rate, move the $100 to a plain lending vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'b14g': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of BTC plus about $1 for Bitcoin network fees.", cost: "$100 of capital and about $1 of fees", time: "10 minutes" },
    { text: "Open b14g.xyz and read the b14g Point Program rules first: points were live for BTC depositors before the 31 Oct 2026 incident, and whether the program has resumed is unconfirmed on 6 Dec 2026, so treat the points as speculative and the staking yield as the real return.", cost: "nothing to check", time: "20 minutes" },
    { text: "Stake the $100 of BTC through b14g's dual-staking vaults, choosing the Babylon Genesis route over the Core route, since b14g reported about 97 million CORE staked through its platform was withdrawn without authorisation.", cost: "$100 of capital and about $1 of fees", time: "20 minutes" },
    { text: "Each week record your b14g Points, the BTC staked and the dual-staking rewards earned, and check b14g's announcements for any change to the Point Program.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: BTC staking through b14g is timelocked on the Bitcoin network, and points accrue on dollars times days held, so short stays earn almost nothing.", cost: "the $100 stays staked", time: "60 days" },
    { text: "Before unstaking, read b14g's own unstaking rules on its site, since the platform's TVL fell 58.5% in the 30 days to 6 Dec 2026 and a security incident was recorded on 31 Oct 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if b14g's TVL keeps falling month after month or a second incident lands on the Core side, unstake the BTC and move it to plain Babylon staking instead.", cost: "exit fees only", time: "10 minutes" },
  ],
  'noble': [
    { text: "Noble Points Season 2 is live through the USDN Points Vault: deposit USDN to earn 1 point per $100 per day, with a fixed 2% allocation for Season 2 holders, ending when the Hyperliquid vault launches, so farm the points, not the chain.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a Keplr wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC on a Cosmos chain you already use, plus a little for IBC fees.", cost: "$100 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Bridge the $100 of USDC to Noble through IBC, for example from Osmosis or the Cosmos Hub, then swap it for USDN, the yield-bearing dollar you deposit in the Points Vault.", cost: "$100 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Deposit the USDN into the Noble Points Vault and record the points each day, since Season 2 pays 1 point per $100 of USDN per day and the allocation is a projection until the season ends.", cost: "about $2 of IBC fees", time: "10 minutes a week" },
    { text: "Check the Noble Points Vault size on both sources before adding more: DefiLlama's Noble chain page showed $0 in TVL on 6 Dec 2026, but Noble's own Medium post put the Points Vault at roughly $27.89M, so the two disagree and only the vault's own page can confirm your deposit.", cost: "no fee to check", time: "10 minutes" },
    { text: "Hold the USDN in the Points Vault for at least 30 days: points accrue per day on dollars held, but you give up USDN's roughly 4.2% yield while staked for points, so size the deposit by what the 2% allocation is worth to you.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: Season 2 ends when the Hyperliquid vault launches, so if the vault goes live and the points convert, claim only from Noble's own page; if the season ends with no conversion terms, move the funds to a protocol with a live points program.", cost: "exit fees only", time: "10 minutes" },
  ],
  'valos': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of AUSD plus a little MON for gas on Monad.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Valos is an institutional private-credit manager, not a retail farm: its vUSD vault on Monad lends AUSD to institutional crypto counterparties such as market makers and prime brokers, and access is permissioned, so check valos.io for eligibility and any KYC step first.", cost: "nothing to check", time: "20 minutes" },
    { text: "If you are eligible, deposit the $100 of AUSD into the Valos vUSD ERC-4626 vault on Monad and keep the vUSD shares; the vault NAV runs near 1.0285 AUSD per vUSD and the native yield is about 6.55%.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vUSD share price, the APY and the vault's size, since Valos has only about 444 users and its $106M sits with a handful of institutional borrowers.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: private-credit yield accrues slowly, and the value here is the steady rate from loan receivables, not a token launch.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, read the vault's own redemption terms on Valos's site, since permissioned RWA vaults can settle redemptions on a delay.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the vault lends to named counterparties, so if Valos reports a borrower default or a loan receivable is written down, exit at once rather than waiting for the NAV to recover.", cost: "exit gas only", time: "10 minutes" },
  ],
  'curvance': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little MON for gas on Monad.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open the Curvance app on Monad and check your Bytes points balance: Bytes are live for depositing stablecoins, BTC, MON and liquid derivatives, but Curvance's own terms say no CVE token has been issued, so points are not a confirmed allocation.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 of USDC into a Curvance lending market or Earn Vault on Monad and keep the receipt; avoid the eBTC market, which was paused in May 2026 with its WBTC lenders still unable to redeem.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your Bytes, the market APY and the utilisation, since lending runs about 90% utilised and high utilisation can strand withdrawals.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one weekly snapshot, and check the Emergency Council's actions each week: since 30 Sep 2026 it has run the protocol through no-delay powers instead of the 5-day timelock.", cost: "the $100 stays supplied", time: "30 days" },
    { text: "Before withdrawing, open Curvance's own points page from its official site and check the Bytes rules, and never pay to claim or follow a claim link from a message.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the council keeps bypassing the timelock or another market is paused with lenders stuck, withdraw the $100 and move it to Aave on Monad instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'clearstar': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $150 of USDC plus gas for Base, where Clearstar's largest public vault sits.", cost: "$150 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Clearstar has no token and no points program of its own: it is a Swiss risk advisory firm that curates vaults for others, so the farm is the vault yield, and any points come from the underlying protocol, not Clearstar.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $150 into the Clearstar USDC Reactor on Base through app.morpho.org, about $219k in deposits paying near 3.2% instant APY with an 18% performance fee, and keep the vault shares.", cost: "$150 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For an XRP route instead, check EarnXRP on Flare via Upshift, a Clearstar-curated FXRP vault paying about 1.6% a year in XRP terms, with queued withdrawals processed within 72 hours.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault's share price, APY and the share of deposits withdrawable now, and check whether the vault still earns the OpenEden points its Morpho page mentions.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and compare the Reactor's net APY with the Clearstar cbAssets vault on Base, about $34M, which supplies most of the USDC behind Coinbase's Solana-backed loans.", cost: "the $150 stays in the vault", time: "30 days" },
    { text: "Rotation rule: the Reactor's 18% performance fee is steep for a 3% vault, so if its net APY falls below a plain Morpho USDC vault, move the $150 there.", cost: "exit gas only", time: "10 minutes" },
  ],
  'ember': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SUI for gas on Sui, where Ember runs its curated Earn vaults.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Ember has no token and no points program I could verify: its FAQ says vault tokens are receipts, not an Ember protocol token, so farm for the vault yield and for the live Binance campaign, not an Ember airdrop.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into the Ember Earn vault on Sui and keep the eEARN receipt token; it targets about 10% a year and withdrawals take about 3 days.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a bonus route, check Binance Wallet's RWA Earn hub: Phase 1 runs 1 Dec 2026 to 29 Jan 2027 with a 300,000 USDC pool for Ember's Bitwise-curated PPLUS vault, minimum 100 USDC, non-US persons only.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault's share price, the APY and the underlying assets, since Ember's vaults are run by named curators such as Bitwise, R25 and Vishwa and their strategies differ.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and check the redemption terms before you need the money, since the Bitwise PPLUS vault uses up to 5x leverage across tokenized credit assets.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: leveraged credit vaults amplify losses as well as yield, so if credit spreads widen or the PPLUS share price falls two weeks running, exit to plain eEARN.", cost: "exit gas only", time: "10 minutes" },
  ],
  'doppler-finance': [
    { text: "This is not a launch farm: XDP already trades, launched 28 Sep 2026 on Base with about a $13M market cap, so there is no Doppler token left to farm for.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of XRP for the XRP vault, or $100 of RLUSD for the stablecoin vault.", cost: "$100 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Deposit the $100 into Doppler's XRP vault on the XRP Ledger for about 3.2% APR, or the RLUSD vault for about 8% APR, through Doppler's own app; custody sits with Fireblocks, BitGo, Copper and Ceffu.", cost: "$100 of capital and about $2 of fees", time: "20 minutes" },
    { text: "Doppler Points Season 3 is live: you earn 0.01 DP per hour per $1 deposited, and XDP staking went live on Base on 16 Oct 2026, so check the points page and the staking page each week.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and log the yield and the points each week, since withdrawals take 7 days to process through Doppler's batching system.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "To exit, request a withdrawal on Doppler's own app and wait the 7-day window; never pay anyone to speed it up or unlock the position.", cost: "no fee to withdraw", time: "7 days to settle" },
    { text: "Rotation rule: Doppler is CeDeFi, so the yield depends on off-chain execution and custodians; if a custodian is named in bad news or the vault's proof of reserves stops updating, withdraw at once.", cost: "exit fees only", time: "10 minutes" },
  ],
  'galaxy-curation': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of PYUSD plus gas for StableChain, where Galaxy's highest-yield vault sits.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Galaxy Curation is the vault arm of Galaxy Digital, a Nasdaq-listed company, so there is no Galaxy token to launch: farm the vault yield, and skip the Galaxy USDC vault on Morpho, which pays only about 0.25% APY on $105M.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of PYUSD into the StableEarn Prime PYUSD vault on StableChain through Morpho, launched 25 Nov 2026 with about $61M at opening and near 9.3% APY, with weETH as the sole collateral for borrowers.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY and how much of it is token rewards, since about 7.1 of the 9.3 points at launch came from incentives, not lending interest.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check the weETH collateral health each week, since a sharp ETH fall can liquidate the borrowers behind your yield.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, read the vault's market list and fee on the Morpho page again, and check curation.galaxy.com for any new vault configuration.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the token rewards end and the APY falls toward plain PYUSD lending rates, move the $100 to the best-paying Galaxy vault on another chain.", cost: "exit gas only", time: "10 minutes" },
  ],
  'tydro': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little ETH for gas to bridge to Ink.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "TydroInkPoints are live with a weekly pool that renews every few days: in Season 2, 11 to 18 Nov 2026 paid 76,150 points across wETH, USDT0, USDC and USDg supply and borrowing, with boosts up to 1.5x.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.tydro.com, supply the $100 of USDC or wETH to Tydro's Aave v3 white-label markets on Ink, and borrow a small amount against it if you want the borrow-side points too.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week check your TydroInkPoints and your $INK rewards, and claim the points on Merkl at app.merkl.xyz, since Tydro does not claim them inside its own app.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: Kraken announced the INK token on 24 Jul 2025 with a 1 billion supply and an airdrop through Kraken Drops, but has given no date or points conversion, so points are a long bet.", cost: "the $100 stays supplied", time: "30 days" },
    { text: "Each week check the borrow caps too: Tydro's markets froze in late Oct 2026, were restored on 30 Oct, and the USDC borrow cap sits at $75M, so a freeze can strand a position.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if a weekly pool stops renewing or the points stop being claimable on Merkl, withdraw and move the $100 to Aave on Ink instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'aegis-yusd': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Aegis runs its YUSD basis vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Aegis Points Season 2 started 17 Nov 2026 and is the final phase before the AEG token launch, with 6% of AEG supply set aside for this season, so this is the clearest confirmed launch in the 21-60 batch.", cost: "nothing to check", time: "20 minutes" },
    { text: "Buy $100 of YUSD, the BTC-backed delta-neutral stablecoin, on a DEX, then stake it for sYUSD at app.aegis.im/yield, which earns 0.5 points a day per $1 and about 8-12% a year in yield.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a points boost, buy Pendle YT-sYUSD instead of staking, which pays about 5 points a day per $1, but remember a YT decays to zero at maturity, so size it small and know the expiry.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record your Aegis Points, the YUSD peg and the sYUSD rate, and check Aegis's own points page for the Season 2 end date, since the season ends at TGE.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one weekly snapshot, and check the basis: YUSD hedges spot BTC with COIN-M perpetual shorts, so if funding turns negative the yield can fall.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: if the YUSD peg slips or the delta-neutral hedge is reported to lose money, exit to USDC at once, since a stablecoin depeg costs more than any points are worth.", cost: "exit gas only", time: "10 minutes" },
  ],
  'shift-defi': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, the only chain Shift runs on.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Shift Protocol runs market-neutral vaults on Ethereum only and has no token and no points program of its own, so farm the vault yield and any Extended points on its extUSD vault, not a Shift launch.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.shiftprotocol.xyz and read the vault descriptions, then deposit the $100 into the extUSD vault, a hedged BTC basis vault with 1-3x leverage, or the ltPARA vault, a wrapper on Paradex's Gigavault.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's share price and APY, and check whether the extUSD position is still eligible for Extended-related points, since that is the only airdrop angle here.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days, and read the withdrawal lifecycle before you need the money: Shift vaults process withdrawals through a request, executor and timelock flow, not an instant redeem.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before adding funds, note the TVL: Shift grew from about $98k on 23 Sep 2026 to $77.67M by 5 Dec 2026, a 700x jump in ten weeks, so the strategy has barely been tested at this size.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if withdrawals start queueing for days or the TVL reverses sharply, exit early and move the $100 to a longer-running basis vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'infinifi': [
    { text: "This is not a launch farm: INFI already trades, with its TGE on 17 Nov 2026 at 15:30 UTC on Ethereum and Base and listings on Gate, OKX, Kraken and KuCoin, so there is no first launch left to farm.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Infinifi mints iUSD.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Open app.infinifi.xyz and mint $100 of iUSD with USDC, then stake it for siUSD, which paid about 6.63% a year over the last 7 days, or lock it as liUSD for about 10.29% over 13 weeks.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Season 3 points are live: each weekly Chapter pays 336,000 points, about 12,000 per 6 hours, and Season 3 ends with its own INFI distribution plus a bonus for unclaimed Season 1 and 2 points.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "For a points boost, buy Pendle YT-iUSD, which pays about 4.5x points, but remember a YT decays to zero at maturity, so size it small and know the expiry date.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Hold at least 30 days and log the points and the siUSD rate each week, since infiniFi runs a fractional-reserve model and its redemption queue is the first thing to watch.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: if the redemption queue lengthens, the iUSD peg slips, or the siUSD rate falls toward plain USDC lending, exit to USDC at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'armitage-by-wintermute': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Armitage curates Morpho vaults.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Armitage is Wintermute's curation arm on Morpho, launched in May 2026 with its first vaults on 22 Apr 2026, and it has no token and no points program, so farm the vault yield only.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 into the Wintermute USDC Select vault on Morpho, about $40M at near 5.2% APY with a 0% fee, and keep the vault shares.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a higher-yield route, check the Pendle Ecosystem USDC vault, about $24M at near 7.6% APY with a 5% fee and small PENDLE rewards, launched 4 Aug 2026 and funded through the Pendle app since 2 Dec 2026.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault's APY, share price and the collateral behind its loans, since the Select tier lends against Pendle principal tokens and yield-bearing stablecoins, not just blue chips.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check Wintermute's own Armitage docs for any new vault or any change to the Prime and Select tiers.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: if a Pendle principal-token market behind the vault depegs or a market is paused, exit that vault rather than waiting for the curator to unwind it.", cost: "exit gas only", time: "10 minutes" },
  ],
  'manta-cedefi': [
    { text: "This is not a points farm any more: Manta CeDeFi's MANTA reward rounds ended with the 10th and final round, snapshot 7 Apr 2026 and claims closed 8 May 2026, so farm for yield only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDT, USDC, WBTC or ETH plus a little gas for Manta Pacific.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Bridge the $100 to Manta Pacific and deposit it into Manta CeDeFi at cedefi.manta.network, receiving mTokens such as mETH or mUSD in return.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the mToken's exchange rate and the yield credited, since CeDeFi earns from CeFi and RWA strategies run off-chain, not from on-chain lending.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position earns a full month of yield, and check CeDeFi's own page for any new reward round before assuming one exists.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before withdrawing, read CeDeFi's own redemption terms on its site, since CeDeFi deposits are not instant-redeem like a lending market.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the CeDeFi yield falls below plain staking or lending on Manta Pacific, withdraw the $100 and move it there.", cost: "exit gas only", time: "10 minutes" },
  ],
  'liminal-basis': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $2 of gas to bridge to HyperEVM.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Liminal Money has no token and no points program: the team warns that any $LIM vote or claim is a scam, so farm the basis yield only and never connect your wallet to a Liminal token claim.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open liminal.money/app and mint $100 of limUSD, the yield-bearing stablecoin, or xHYPE, the leveraged HYPE basis token, on HyperEVM.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the token's NAV and the funding direction on HYPE, since basis yield turns negative when perpetual funding flips and the vault pays it out instead of earning it.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: xTokens charge a 10% performance fee plus 1% management, so short stays lose most of the yield to fees; limUSD's own fee split was not separately confirmed in the sources checked.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "For a larger route, check Liminal's Customized strategies, which charge 10% of gross funding plus 1 basis point per trade, but self-custody sub-accounts need $100k of executed volume, so they are not for a $100 farm.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if HYPE funding stays negative for two weeks running, move the $100 from xHYPE into limUSD or xLEND until funding turns positive again.", cost: "exit gas only", time: "10 minutes" },
  ],
  'apex-omni': [
    { text: "This is not a first launch: APEX already trades since 2022, listed on the Bybit Launchpad with a 500 million max supply after burns, so farm the points season, not a TGE.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDT plus a little gas for Arbitrum or Base.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open omni.apex.exchange, deposit the $100 of USDT as margin, and trade small perpetual positions: APE Season 1 pays 69 million Ape Points over 12 weeks, about 5.75 million a week, scored on perp volume.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week check your Ape Points on the points page and note the boosters: Mantle deposits, APEX staking, balance size, early participation and other perp DEX history all raise your rate.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold through the 12-week season if you trade anyway, but do not churn volume for points alone: trading fees on a $100 account can cost more than the points are worth.", cost: "the $100 stays as margin", time: "12 weeks" },
    { text: "Before the season ends, check ApeX's own announcement for how Season 1 points convert, since one guide says the old points programme stopped in November while the OKX post says Season 1 is live.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if ApeX confirms Season 1 is over or the conversion is cancelled, stop trading for points and move the $100 to a perp DEX with a live season.", cost: "exit gas only", time: "10 minutes" },
  ],
  'reti-pooling': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of ALGO plus a little for Algorand fees, which run under a cent per transaction.", cost: "$100 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Réti Open Pooling has no token and no points program: it is infrastructure that lets you stake ALGO through a validator pool, and the return is ALGO itself at about 4.5% a year.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Réti staking dashboard at reti.nodely.io and compare validators by commission and uptime, since the protocol charges no fee and the validator's commission is what you pay.", cost: "no fee to check", time: "20 minutes" },
    { text: "Delegate the $100 of ALGO to the pool of your chosen validator; the minimum can be as low as 10 ALGO, far below the 30,000 ALGO a solo validator needs.", cost: "$100 of capital and about $2 of fees", time: "15 minutes" },
    { text: "Each week record the ALGO rewards credited and the validator's uptime, since a validator that misses blocks earns less and the Foundation bonus decays 1% every million blocks.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days: there is no lockup and no unbonding, so you can leave any time, but the rewards compound slowly and short stays earn almost nothing.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: if your validator raises its commission or its uptime slips, redelegate the $100 to a better validator rather than staying out of loyalty.", cost: "about $2 of fees", time: "10 minutes" },
  ],
  'yuzu-money': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $2 of gas for Plasma or Monad.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Yuzu Money issues yzUSD, an overcollateralised stablecoin, and its docs describe a $YUZU governance token, but no live $YUZU token was found trading and the site mentions a Points program without public details, so treat the launch as unconfirmed.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.yuzu.money and check eligibility first: minting yzUSD is only for accredited or qualified investors, with KYC, KYB and AML checks, so if you are not eligible, buy syzUSD on a secondary market instead of minting.", cost: "no fee to check", time: "15 minutes" },
    { text: "Deposit the $100 into syzUSD, the senior staked tranche paying about 7.3-8.1% a year, and avoid yzPP, the junior tranche paying about 14.5% because it takes losses first.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the syzUSD share price, the APY and the yzUSD peg, and check Yuzu's own points page for any terms, since no conversion rate has been published.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and plan the exit in advance: redemptions go through a queue that takes 1-3 days, so do not rely on same-day withdrawal.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: if yzUSD depegs, the redemption queue lengthens, or the team stays anonymous with no token terms, exit through the secondary market at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'drakewell': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little gas for Arbitrum, where Drakewell's largest pool sits at about $11.7M.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Drakewell, formerly JUSD Finance until its 10 Nov 2026 rebrand, has no token and no points program: it sells institutional structured products, and direct minting and burning are whitelisted for institutions only.", cost: "nothing to check", time: "15 minutes" },
    { text: "Check eligibility on drakewell.fi first: if you are not whitelisted you cannot mint, and your only retail route is buying USDdw, the fixed-yield token, on Uniswap.", cost: "no fee to check", time: "15 minutes" },
    { text: "Buy $100 of USDdw on Uniswap on Arbitrum and hold it for the fixed yield, which DefiLlama's pools page averages near 11.9% a year.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the USDdw price, the yield paid and the size of the Uniswap pool, since a thin pool can move the price when you sell.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and read Drakewell's own SPYdw terms if you look at it: SPYdw is a hedged S&P 500 token whose collateral yield buys 1-year SPY call options, with the collateral itself as the floor.", cost: "the $100 stays held", time: "30 days" },
    { text: "Rotation rule: Drakewell is not offered to US persons and its products are structured, so if the USDdw price slips below its fixed-yield value or the pool thins out, sell on Uniswap at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'decibel': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little APT for gas on Aptos.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Decibel is a perpetuals DEX incubated by Aptos Labs, and its Amps Season 1 is live: Amps are the primary input for token distribution at the DCBL TGE, which the roadmap puts in Q4 2026 and beyond, with no date set.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.decibel.trade and deposit the $100 of USDC, then either trade small perps or deposit to the DLP vault, which earns Amps on the amount held times the time held.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your Amps, your trading streak and your referral code status, since Amps pay out daily across trading, streaks, referrals and the DLP vault, and trading scores on activity rather than size.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold through the season and keep a daily streak if you can, since longer holds and moderate leverage score better than one big trade, and referrers earn 10% of their referrals' Amps.", cost: "the $100 stays deposited", time: "30 days" },
    { text: "Before the season ends, read Decibel's own terms again: Amps have no monetary value, can be reset or cancelled, and the token part of the distribution may be paid in cash, USDC or USDT.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Amps are worth nothing until a TGE happens, so if Decibel pushes the token past Q4 2026 with no new date, size trades for trading, not for points.", cost: "exit gas only", time: "10 minutes" },
  ],
  'keyrock': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas to bridge to Arc, where Keyrock's vault lives.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Keyrock Prime USDC is a Morpho Vault V2 deployment on Arc, about $75.4M at near 2.29% a year over the last 7 days, with a 0% performance fee and a 1.00% a year management fee; Keyrock has no token and no points program.", cost: "nothing to check", time: "20 minutes" },
    { text: "Bridge the $100 of USDC to Arc and deposit it into the Keyrock Prime USDC vault through the Morpho app, keeping the vault shares.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's APY and share price, and check the live rate on the Morpho page before you trust it: one read showed -0.51% instant APY against +2.29% over 7 days, so the rate moves.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check the collateral behind the loans, which includes blue-chip assets such as cirBTC.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Before adding funds, read the vault's market list and fee on the Morpho page again, since Keyrock is the first live Vaults V2 deployment and its terms can change.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: a 1% management fee on a 2.3% gross yield leaves little, so if the net APY falls below 1.5%, move the $100 to a higher-yield Morpho vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'project-x': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little gas to bridge to HyperEVM.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Project X is a community-run Uniswap v4 fork on HyperEVM with no VC backing, and its old points program, 1 million points a day, has been retired in favour of direct USDC rewards, so farm the rewards, not points.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open prjx.exchange, swap the $100 into a core pool such as HYPE/USDC, and provide liquidity to it, since most of the old points went to LPs and the USDC rewards follow the same pools.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week open the Portfolio section on prjx.exchange and claim any USDC rewards, and record the pool's fee income, since 86% of the V3 trading fees go to LPs.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check the PRJX roadmap each week: 12% of supply is earmarked for an airdrop, but no TGE date has been confirmed.", cost: "the $100 stays in the pool", time: "30 days" },
    { text: "Before adding funds, note that Project X is audited by Zellic in Dec 2024 and Spearbit in Mar 2025, and that holding kHYPE gives a 25 basis point fee rebate on trades.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the direct USDC rewards stop and no PRJX date appears, the farm is just LP fees, so move the $100 to the highest-fee pool on HyperEVM instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'exponent-yield-exchange': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana, where Exponent runs its PT/YT yield markets.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Exponent Finance splits yield-bearing tokens into a fixed-rate PT and a variable-rate YT, and it has no token and no confirmed airdrop, so farm the fixed rate and the partner campaigns in its Rewards Hub, not an Exponent launch.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.exponent.finance and the Rewards Hub, pick a live campaign such as OnRe Yield Plus or the xStocks xPoints campaign, and buy $100 of PT for a fixed rate, for example PT-CHADx maturing 26 Feb 2027.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a points boost instead, buy YT-CHADx, which pays 2x xPoints on the campaign, but remember a YT decays to zero at maturity, so size it small and know the expiry date.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the PT's implied APY, the campaign's end date and your partner points, since the campaigns pay the incentives and Exponent itself pays none.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold to the PT's maturity or exit through the AMM, and check the risk each week: about half the book is backed by the off-chain NAV of ONyc, and 11 programs are upgradeable with none frozen.", cost: "the $100 stays in the PT", time: "until maturity" },
    { text: "Rotation rule: the PT rate on some markets is paid by YT buyers chasing campaign points, so if a campaign ends, the PT yield can fall and you should move to a live campaign.", cost: "exit gas only", time: "10 minutes" },
  ],
  'mezo-earn': [
    { text: "This is not a launch farm: MEZO already trades at about $0.0018 with near $0.9M market cap, down about 69% in 30 days and about 99% from its Apr 2026 high, listed on Coinbase, KuCoin, Kraken and Gate.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of BTC plus about $1 for Bitcoin network fees to bridge to Mezo.", cost: "$100 of capital and about $1 of fees", time: "10 minutes" },
    { text: "Open mezo.org and lock the $100 of BTC for veBTC, for 1 to 28 days, which earns BTC-denominated fees from swaps, MUSD lending interest and bridging, paid out each weekly epoch.", cost: "$100 of capital and about $1 of fees", time: "20 minutes" },
    { text: "Vote each epoch, since epochs run weekly from Thursday 00:00 UTC and votes do not carry over, and claim your BTC fees weekly on the Mezo Earn page.", cost: "no fee to claim", time: "10 minutes a week" },
    { text: "Hold at least 28 days to cover four epochs, and check the Prime Access event first: it was capped at 50 BTC with APR above 40% falling to 4% at capacity, and its docs are a year old, so it may already be full.", cost: "the $100 stays locked", time: "28 days" },
    { text: "For a boost, lock MEZO for veMEZO, 1 week to 4 years, which raises your veBTC earnings up to 5x, but MEZO fell 69% in 30 days, so keep any MEZO position small.", cost: "about $2 of gas", time: "10 minutes" },
    { text: "Rotation rule: if the BTC fee yield falls below plain BTC lending or the MUSD peg slips from near $0.987, unlock the BTC and move it on.", cost: "exit fees only", time: "10 minutes" },
  ],
  'arrakis-modular': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of ETH and $100 of a stablecoin, since Arrakis vaults take token pairs, plus about $1 of ETH for gas.", cost: "$200 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Arrakis Modular is a Meta Vault framework for token issuers and DAOs, and its $SPICE governance token was announced years ago with no launch date and no points program, so farm the LP fees, not a token.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Arrakis app and find a public Modular vault on Ethereum, for example a Uniswap v3 or v4 pool, and deposit the $200 of the pair to receive ERC20 LP shares.", cost: "$200 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's range, the fees earned and the share price, since Arrakis manages the range for you and a price move out of range stops the fees.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check Arrakis's own site each week for any $SPICE news, since the old GEL-lock campaign for SPICE is dated and no new terms exist.", cost: "the $200 stays in the vault", time: "30 days" },
    { text: "Before adding funds, note that Arrakis Pro, the B2B side, is priced by contact form and its public fees are not published, so judge the vault by its own fee income, not by a headline APY.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: impermanent loss is the risk here, so if the pair's price leaves the vault's range, exit and re-enter at the new range rather than sitting out of range.", cost: "exit gas only", time: "10 minutes" },
  ],
  'firelight': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of XRP plus about $2 of fees to bridge to Flare.", cost: "$100 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Firelight is a Flare insurance protocol: you stake FXRP for stXRP, and the staked FXRP backs cover for vault operators, so your stake can be slashed if a covered vault fails.", cost: "nothing to check", time: "15 minutes" },
    { text: "Bridge the $100 of XRP to Flare through FAssets to mint FXRP, then stake the FXRP for stXRP on firelight.finance and keep the stXRP receipt.", cost: "$100 of capital and about $2 of fees", time: "20 minutes" },
    { text: "Each week record your stXRP balance, the stXRP to FXRP exchange rate and your Firelight Points, since cover premiums compound into the exchange rate and points accrue by stXRP held times time held.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: exiting takes 30 to 60 days because staked FXRP is locked into 30-day cover periods, so do not deposit money you need soon.", cost: "the $100 stays staked", time: "60 days" },
    { text: "Before withdrawing, read Firelight's own redemption article on its site, since the share price can carry a premium or discount and redemptions settle on the cover schedule.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a covered vault is reported to have failed or a second cover claim is filed, start the exit at once, since slashing is the real risk and the 30-60 day exit is slow.", cost: "exit fees only", time: "10 minutes" },
  ],
  'vishwa': [
    { text: "There is no public farm here: Vishwa is AI-agent financial infrastructure with no retail app, no token and no points program, so do not deposit anything directly to Vishwa.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SUI for gas on Sui, where the only documented retail route sits.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open Ember's app on Sui and check whether any live vault still names Vishwa as a curator, since Ember's own vault guide is the only place a retail Vishwa exposure appears.", cost: "no fee to check", time: "20 minutes" },
    { text: "If a Vishwa-curated Ember vault is live and its terms are published, deposit the $100 of USDC into it and keep the receipt token; if no such vault exists, stop here and do not deposit.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's share price and APY, and check Vishwa's own site for any retail product, since Vishwa Ltd says it is not a bank, broker-dealer, adviser, exchange, custodian or money transmitter.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days if you entered a vault, and check the pricing each week: Vishwa's own services are priced through a demo or sales call, so any yield figure comes from the Ember vault, not from Vishwa.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: if Ember no longer lists a Vishwa-curated vault, there is no farm at all, so withdraw the $100 and move it to a protocol with a public app.", cost: "exit gas only", time: "10 minutes" },
  ],
  'flux-finance': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Flux runs its Compound v2 fork.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Flux Finance is a Compound v2 fork on Ethereum run by Ondo Finance, live since Feb 2023, with no native token and no points program: governance runs through ONDO, which already trades.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Flux app from the link on DefiLlama's Flux Finance protocol page and supply the $100 of USDC, receiving fUSDC in return; fUSDC is transferable and usable in other DeFi, for example Reserve RTokens.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the USDC supply rate and the fUSDC exchange rate, since the only collateral borrowers can post is OUSG, Ondo's tokenized short-term Treasuries, mostly BlackRock BUIDL.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and do not plan to borrow: OUSG is only for eligible and qualified investors with KYC, so the retail farm is the lend side only.", cost: "the $100 stays supplied", time: "30 days" },
    { text: "Before withdrawing, check the Flux app's live rates, since they are only published in the app and no public rate page was found.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the whole market rests on a single collateral, OUSG, so if Ondo reports a change to OUSG's backing or its eligibility rules, withdraw the $100 at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'gami-labs': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little gas for Base, where Gami's largest retail vault sits.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Gami Labs is an institutional on-chain asset manager with no token and no points program, so farm the vault yield through Spectra MetaVaults, its retail route, at earn.metavaults.app.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into the Gami Spectra USDC vault on Base, about $3.05M at near 6.88% max APY, and keep the vault receipt.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For an XRP route instead, check the Flare XRP Yield Prime vault, about $1.81M at near 3.95% a year, also curated by Gami on Spectra.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault's share price and APY, since deposits and withdrawals settle in batches and the two-step withdrawal means you request, then claim.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check Gami's own site for any new vault, since it runs 14 public vaults across Aave, Morpho, Curve, Pendle and Spectra.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: Gami is a curator, so if its allocation shifts into a market whose collateral or oracle looks thin, exit that vault rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  'noon': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Noon mints USN.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Noon Capital issues USN, a stablecoin minted 1:1 from USDT or USDC, and sUSN, its staked form paying about 7.22% a year from delta-neutral and private credit strategies.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open noon.capital, mint $100 of USN with USDC, then stake it for sUSN and keep the sUSN receipt; 80% of strategy returns go to sUSN holders, 10% to an insurance fund and 10% to operations.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Noon's points program is live and seasonal: holding USN or sUSN, providing liquidity and referring others all earn points, and each month your share of the month's points is your share of the NOON pool.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Each week record your points, the sUSN APY and the USN peg, and check the proof of solvency: Noon reports 1.01x backing with Fasanara holding about 66% of reserves as of 30 Nov 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days and plan the exit in advance: sUSN unstaking takes a 7-day cooldown, and direct redemption is only for KYC-verified users and takes 5 business days.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: NOON's TGE was slated for Q2 2025 but no live trading was confirmed, so if the monthly conversion stalls or the USN price drifts from $1, exit to USDC at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'xrpl-dex': [
    { text: "There is no protocol here to farm a token from: the XRPL DEX is the XRP Ledger's native decentralised exchange, and XRP already trades, so farm the LP fees only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up an Xaman wallet holding only farm funds, keep the seed offline, and fund it with $50 of XRP and $50 of RLUSD, the pair with the deepest AMM pool on the ledger.", cost: "$100 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Open xrpl.to/pools and pick a large pool, then deposit the $100 into the XRP/RLUSD native AMM pool, which paid about 4.8% a year in fees in the 7 days to 30 Nov 2026, and keep the LP tokens.", cost: "$100 of capital and about $2 of fees", time: "20 minutes" },
    { text: "Each week record the fees earned, the pool size and the LP token value, since the AMM charges 0-1% per trade as set at creation and the fee yield falls as the pool grows.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position earns a full month of trading fees, and check the auction slot each week, since the slot lets a bidder take the pool's trading fees for a day.", cost: "the $100 stays in the pool", time: "30 days" },
    { text: "Before withdrawing, check the pool's liquidity on xrpl.to, since a small pool can move the price when you exit, and transactions settle in 3-5 seconds for about $0.00003 each.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a pool's annualised fee yield falls below 2%, move the $100 to a larger pool on xrpl.to, and remember issued-asset pools carry the issuer's own risk.", cost: "exit fees only", time: "10 minutes" },
  ],
  'gmx-solana': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana, where GMX runs its Solana perps deployment.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "GMX Solana is GMTrade, the GMX DAO-approved Solana deployment from Mar 2025, and it merged back into GMX on 23 Oct 2026, so a separate GMTrade token is now unlikely and the GMX token itself already trades.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the GMTrade app and buy $100 of GM or GLV, then stake it for GT points: stakes under 1 week earn 0%, and longer locks pay 10-50% a year in GT, paid in GT itself.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a trading route instead, trade small perps to mint GT: 1 GT per $0.01 of fees paid, with up to 500x on RWA markets such as forex, stocks and gold.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your GT balance and the Buyback Season 2 terms, since 100% of the treasury's daily fee income buys back GT but only referrers can sell GT for USDC, up to a quota from their referees' trading.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check GMX's own announcements for any GT conversion, since the docs call GT credentials for a TGE but no date has been set.", cost: "the $100 stays staked", time: "30 days" },
    { text: "Rotation rule: GT has no TGE date and the merger makes a separate token unlikely, so treat GT as a rebate and size the position for the GM or GLV yield, not for a token.", cost: "exit gas only", time: "10 minutes" },
  ],
  '3f': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where 3F's Morpho-powered vaults live.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "3F is a Morpho-based vault protocol for leveraged exposure to tokenised RWAs such as treasuries and private credit, and its app is in private beta, so join the waitlist first.", cost: "nothing to check", time: "15 minutes" },
    { text: "Join the waitlist with a mainnet address holding at least 0.01 ETH plus your X or Telegram handle and email, and while you wait, lend the $100 of USDC into 3F's Morpho-powered lending vaults, the open route.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "If you are admitted, pick a vault and set leverage low, 2-3x rather than the 17x maximum, since 3F's Bridge Facilitator covers a subscription-settlement gap and the vault splits PT and YT across maturities.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the vault's health factor, the oracle price and the APY, since leveraged RWA positions can be liquidated if the collateral's redemption slows or the price feed lags.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check 3F's own site each week for any token or points news, since its $4.75M seed round came with 1:1 token warrants.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: if the RWA redemption lags or the vault's health factor falls toward liquidation, deleverage first and exit second, since a forced sale costs more than the yield.", cost: "exit gas only", time: "10 minutes" },
  ],
  'phoenix-perp': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana, where Phoenix runs its on-chain order-book perps.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Phoenix Trade is Ellipsis Labs' fully on-chain order-book perp DEX on Solana, and it has no token and no points program, so farm the live USDC rebates, not a launch.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open phoenix.trade and deposit the $100 of USDC as collateral: Phoenix is open to the public with no waitlist or invite code since July 2026, so sign in with email, Google or a Solana wallet and never pay anyone for access.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Open one small hedged perp position on a market in the Tailwind programme, which pays back 10% of funding in USDC, or 15% at $1M of exposure, claimable daily on the Rewards page.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the funding paid, the Tailwind rebate claimed and the fees, since taker fees are 0.035% and maker fees 0.005%, and the rebate only matters if you hold positions that pay funding.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days if you trade anyway, and check the referral terms: referees get 10% off fees on their first $100M of volume, and referrers earn 20% direct plus 10% second-tier, paid weekly.", cost: "the $100 stays as margin", time: "30 days" },
    { text: "Rotation rule: do not trade just for the rebate, since a $100 position pays little funding and the trading fees can cost more than the 10% rebate returns.", cost: "exit gas only", time: "10 minutes" },
  ],
  'risex': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little gas to bridge to the RISE chain.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "RISEx is a fully on-chain perp DEX on the RISE chain with a 1 millisecond order book, and its Season 1 Ignite points are live: 200,000 RISE points every Tuesday at 14:00 UTC, running until no later than Q2 2027.", cost: "nothing to check", time: "20 minutes" },
    { text: "Get an invite code from an existing RISEx trader, since the DEX is invite-only, then open rise.trade and deposit the $100 of USDC as collateral.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Trade small perps and hold the positions: points score on volume, fees and slippage, open interest, hold time and order activity, with weights that change weekly and are not published.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each Tuesday after 14:00 UTC record your RISE points, since about 5,761 accounts earned points in week 18 and 3.6 million points had been paid out by 24 Nov 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold through the season if you trade anyway, and check the referral terms: Referral V2 pays 4-15% of your referrals' fees in USDC weekly, plus 10% of their points.", cost: "the $100 stays as margin", time: "30 days" },
    { text: "Rotation rule: OTC points trade near $1.30-1.50 each, so if your weekly fees exceed the value of the points you earn, stop trading for points and move the $100 on.", cost: "exit gas only", time: "10 minutes" },
  ],
  'project-0': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SOL for gas on Solana, where Project 0 runs its cross-venue margin account.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Project 0, formerly marginfi until its 11 Sep 2025 rebrand, is a cross-venue margin protocol on Solana, and its points are live: marginfi MRGN points carried over 1:1, but they only activate with a live deposit in the Project 0 app.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.0.xyz, deposit the $100 of USDC or SOL, and supply it to Project 0's own markets or to Kamino, Jupiter Lend or Drift through the same account, since one health score covers all venues.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week check your points on the Portfolio page and look for live campaigns, such as the zenBTC and JitoSOL multiplier campaigns, which raise the points on active deposits.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days with a live deposit, since points only accrue while funds are supplied, and the token plan slipped from a 2025 target with no new date, so the points are a long bet.", cost: "$100 of capital and about $2 of gas", time: "30 days" },
    { text: "Before adding funds, note that Project 0 lists 13 completed security audits and a 15-signer multisig controls the program, and that Velocity DEX borrowing halted after an Apr 2026 exploit and Velocity halted all trading again on 25 Nov 2026 after a bug, so check which venues are live.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the token timeline slipped twice, so if no new date appears by the end of the season, treat the points as speculative and move the $100 to a Solana lender with a live token.", cost: "exit gas only", time: "10 minutes" },
  ],
  'current': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little SUI for gas on Sui, where Current runs its isolated-markets lending.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Current Finance is an isolated-markets lender on Sui, the third on the chain, and its incentives run through a points program, but no token, ticker or conversion has been announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Current app from the link on DefiLlama's Current Finance protocol page and supply the $100 of USDC, the largest asset on the platform, and keep the receipt.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your points, the USDC supply APY and the utilisation, since Current's borrowed total of $76.1M ran above its $55.5M TVL in Oct 2026, which means heavy looping on the platform.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and avoid the looping products, Multiply and Margin, for a first farm, since they amplify both the yield and the liquidation risk.", cost: "the $100 stays supplied", time: "30 days" },
    { text: "Before adding funds, note that Current uses Pyth EMA anchor pricing and E-Mode up to 90% LTV for pairs such as haSUI and SUI, so a price feed lag can liquidate a leveraged position.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if utilisation spikes and the borrow rate jumps, withdraw the $100 before the lenders are crowded out, since looping can strand a supply position.", cost: "exit gas only", time: "10 minutes" },
  ],
  'tulipa-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little gas for the chain where the chosen vault sits.", cost: "$100 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Tulipa Capital is a risk curator with no token, no points program, no published fee schedule and no audits listed on its main site, so farm the vault yield and judge each vault on its own host page.", cost: "nothing to check", time: "15 minutes" },
    { text: "Find a Tulipa-curated vault through Tulipa's own Dashboards section or on Morpho, for example an Upshift vault issuing upUSDC, which paid about 8% trailing 30 days, and read its market list and fee first.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $100 of USDC into the chosen vault and keep the receipt token, such as upUSDC, and record the vault's share price on the day you enter.", cost: "$100 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault's share price, APY and the market list, since Tulipa curates across 8 chains and its allocation can change under timelock.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one snapshot, and check the vault's host page each week for any fee or market change, since Tulipa does not publish its own fee schedule.", cost: "the $100 stays in the vault", time: "30 days" },
    { text: "Rotation rule: with no audits published and no fee schedule, if a vault's fee rises or its market list changes to a thin collateral, exit at once rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  'plasma-one': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little XPL for gas on the Plasma chain.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "XPL already trades at roughly $0.025 to $0.09, down about 95% from its $1.68 all-time high on Sep 27 2025, so there is no token left to launch: farm the card cashback and the vault yield, not a launch.", cost: "nothing to check", time: "15 minutes" },
    { text: "Plasma One's own help center says there is no invite code and no waitlist: download the app, create an account and complete identity verification, and never pay anyone for an invite; the card is issued by Rain, a Visa Principal Member, with Bridge powering the backend.", cost: "nothing to check", time: "10 minutes" },
    { text: "Once your account is verified, the free Standard tier pays 1% cashback on the first $500 a month and 0.1% above it, in XPL; members from before Nov 11 2026 keep 2%, so check which rate your account actually gets.", cost: "no fee to check", time: "10 minutes" },
    { text: "Premium costs $199 a year or a 20,000 XPL lock for 12 months for 2%, and Platinum needs a 100,000 XPL lock for 12 months for 3%: only lock XPL if your monthly spend earns the lock back.", cost: "no fee to check", time: "10 minutes" },
    { text: "Deposit $100 of idle stablecoins into the Plasma Earn Lending Vault, which routes through Veda into Aave at about 3.9% APY, and check the live APY and XPL reward terms in the app first, since no rate is published.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Rotation rule: XPL fell about 95% from its high, so treat cashback as a bonus rather than income; if the XPL rewards stop or the vault APY falls below plain Aave, move the funds out.", cost: "exit gas only", time: "10 minutes" },
  ],
  makina: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Base, where the tokenized-stock Machines live.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "MAK has no TGE as of Dec 2026: Season 1 points went live Oct 27 2025 at 12:00 UTC, Season 3 was announced May 7 2026, and 25M MAK (2.5% of supply) is earmarked for points, while the Legion ICO of Nov 25 to Dec 2 2025 targeted $1.3M.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open makina.finance/incentives and read the live season rules before depositing: points accrue on Machines such as DETH, DUSD and DBIT, run by the Dialectic operator.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into a live Machine on makina.finance and keep the receipt; check which Machine is open and what its current incentive rate is before confirming.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "For a second route, check the tokenized-stock Machines on Base, which pay up to 10% in USDC incentives, and compare their rate with the main Machines before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record points earned, the Machine APY and any season-end announcement, and hold at least 30 days so the position spans more than one snapshot.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: no TGE date exists, so if a season ends with no conversion terms, treat the points as worthless and judge the Machine on its yield alone.", cost: "exit gas only", time: "10 minutes" },
  ],
  'xion-finance': [
    { text: "Be honest about this row first: the DefiLlama page for xion-finance returns a 404 and the row is unverifiable, even though the board lists it as category Chain on XION with $22M TVL, while XION chain DeFi TVL is only about $3,207.", cost: "nothing to check", time: "15 minutes" },
    { text: "XION already trades at about $0.08, with a market cap near $7.45M and a fully diluted value near $16.08M, down from an $11.9999 all-time high on Nov 14 2024, so there is no launch signal from this row.", cost: "nothing to check", time: "10 minutes" },
    { text: "Do not confuse this row with Xion Finance (XGT), a 2021 BSC token near $0.0000098: that is an unrelated token and not the protocol on the board.", cost: "nothing to check", time: "5 minutes" },
    { text: "If you still want exposure, stake $50 of XION with a validator on the XION chain for staking yield, after checking the live validator set and commission in a XION wallet.", cost: "$50 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Use one real XION-chain app, for example a DEX or lending app on XION, with a $50 test amount and record what actually works, since the chain's DeFi footprint is tiny.", cost: "$50 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Hold at least 30 days and re-check whether DefiLlama restores an xion-finance page or the project publishes anything under that name.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if no verifiable product appears under the xion-finance name, stop: this row looks like a data artifact, not a farm.", cost: "exit gas only", time: "10 minutes" },
  ],
  'felix-vaults': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for HyperEVM, where Felix Protocol runs.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Felix Points have been live since Apr 13 2025 at 12:00 UTC: earn them by minting feUSD, depositing in the stability pool and LPing on KittenSwap or HyperSwap; no token or TGE is announced, and Polymarket priced a token by Dec 31 2026 at only about 9.8%.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 of USDC into a Felix Vault, the Felix Vanilla lending side of the protocol, and keep the vault shares; this is the vault route, distinct from the CDP minting route at rank 98.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Check the vault's live APY and points rate before confirming: feUSD TVL was quoted near $48M in Nov 2026, but feUSD supply was only about $5.5M on Dec 6 2026, so verify the vault's actual size.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record points earned, the vault APY and the feUSD peg, which sat at minus 7 basis points on Dec 6 2026; hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check Felix's own announcements for any TGE or points-conversion news, and claim only from links the protocol itself publishes.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Felix is a Liquity V2 fork with no token date, so if points stop accruing or the vault APY falls below Hyperlend, move the $100 there.", cost: "exit gas only", time: "10 minutes" },
  ],
  're7-labs': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Optimism, where the Re7 WETH vault sits.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Re7 Labs has no token and no points program I could verify: it is a curator on Morpho, Euler and Kamino that charges a 10% performance fee, so farm for vault yield only.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 into the Re7 WETH vault on Optimism through Morpho, about 6.07% net APY, and keep the vault shares.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "For a second route, check the Venice ecosystem vault on Base, about $4.3M, or the Re7 WBTC vault, and compare net APY after the 10% performance fee before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, net APY and the markets the curator has allocated to, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check whether Re7 has announced any token or points: none was announced as of Dec 6 2026, so do not expect one.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: a curator's return rests on its market picks, so if Re7 adds a market with thin collateral or a shaky oracle, exit that vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bitlayer-ybtc-family': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of BTC plus about $1 of Bitcoin network fees for the official BitVM bridge.", cost: "$100 of capital and about $1 of fees", time: "10 minutes" },
    { text: "BTR already trades: its TGE was around Apr 2026, the Phase 2 airdrop claim ran Feb 27 to 28 2026, the price sits near $0.033 to $0.041 on a 1B supply with 40% for ecosystem incentives, so there is no new token to farm for.", cost: "nothing to check", time: "15 minutes" },
    { text: "Mint YBTC 1:1 against BTC through the official Bitlayer bridge only, never from a random contract, and verify the peg and the bridge's published proof before depositing more than a test amount.", cost: "$100 of capital and about $1 of fees", time: "20 minutes" },
    { text: "Put the YBTC to work on Sui as Peg-BTC or on Solana in Kamino earn vaults for lending and DEX yield, or on Plasma, and check the live APY on the venue first.", cost: "under $3 of gas", time: "20 minutes" },
    { text: "Each week record the YBTC peg, the venue APY and any BitVM bridge announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before exiting, redeem YBTC back to BTC through the official bridge and confirm the redemption settles 1:1.", cost: "about $1 of fees", time: "20 minutes" },
    { text: "Rotation rule: YBTC is only as good as its bridge, so if the peg slips or the bridge pauses redemptions, exit to plain BTC at once.", cost: "exit fees only", time: "10 minutes" },
  ],
  'vfat.io': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for the chain you will farm on; vfat.io is multi-chain.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "vfat.io has no token and no points program of its own: its farm filter indexes other protocols' points programs, so use it as a tool to find farms, not as a farm itself.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open vfat.io, connect the Sickle smart-contract wallet, and use the farm filter to pick one live points farm on a chain you already use.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 into that farm through vfat.io's portfolio manager and keep the receipt; the swap router charges 1 basis point.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Each week record the underlying farm's points, APY and the vfat.io portfolio value, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check the underlying protocol's own points page: vfat.io shows the farm, but only the underlying protocol can convert points.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: vfat.io publishes no fee schedule beyond the 1 basis point router fee, so if a deposit shows unexplained deductions, stop routing through it and use the underlying protocol directly.", cost: "exit gas only", time: "10 minutes" },
  ],
  'origami-finance': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; Origami vaults are on Ethereum, while Berachain vaults cost under $3.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Ori points are live: Season 1 and Season 2 have concluded and Season 3 is active, with points accruing automatically per wallet on eligible vault deposits and no manual claim step.", cost: "nothing to check", time: "15 minutes" },
    { text: "OGMI already exists as a micro-cap fee-share token launched around 2023 with thin liquidity: do not confuse it with the unrelated Solana pump.fun Origami meme token from Nov 13 2026, and expect no new OGMI launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 into an Origami V2 lov-Strategy vault holding sUSDe, wstETH or weETH on origami.finance and keep the receipt; check the live APY and leverage first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a higher-risk route, check the V3 OPAL vaults, which run leveraged Pendle principal-token positions, and use them only if you understand liquidation risk.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record Ori points earned, the vault APY and the leverage ratio, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: leveraged vaults can liquidate in a sharp move, so if the vault's leverage rises or the underlying asset depegs, exit to the plain V2 vault or out entirely.", cost: "exit gas only", time: "10 minutes" },
  ],
  'plasma-saving-vaults': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for the Plasma chain.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Plasma Saving Vaults has no token of its own, since XPL already trades, and no published fee schedule or APY: the farm is Lending Vault yield plus XPL rewards whose rate and terms are unpublished.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Plasma dashboard and deposit the $100 of USDC into the Lending Vault, which routes through Veda into Aave, and check the live APY shown in the app before confirming.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Record whatever XPL rewards the app shows after the first week: if none appear, assume the rewards are negligible and judge the vault on yield alone.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Each week record the vault APY, XPL rewards received and the vault's TVL, about $31M, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check the Plasma app for any published XPL reward terms: none were published as of Dec 6 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no published APY or reward rate, if the vault's realised yield falls below plain Aave on Plasma, move the $100 there.", cost: "exit gas only", time: "10 minutes" },
  ],
  'agni-finance': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Mantle, the only chain Agni runs on.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Agni has no token listed per DefiLlama and no points program I could verify: one tracker claims AGI token rewards for LPs, but that is unconfirmed, so farm for swap fees only.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Agni app and provide $100 of liquidity to a concentrated-liquidity pool with real volume: Agni did about $31M to $35M of 30-day volume on $11M to $14M TVL, so check which pool actually trades.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Set a tight range only if you will manage it; otherwise use a wide range, since concentrated liquidity earns nothing out of range and suffers impermanent loss.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record fees earned, the pool's volume and whether your position is still in range, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before exiting, check whether Agni has announced AGI rewards or a token: none was confirmed as of Dec 6 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: no audit or fee schedule was found for Agni in my sources on 6 Dec 2026, so if your position sits out of range for two weeks running or volume dries up, withdraw and move to a larger Mantle DEX.", cost: "exit gas only", time: "10 minutes" },
  ],
  lulo: [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus SOL for gas; the app is app.lulo.fi, with an iOS app too.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Lulo has no token and no points program: it has a lifetime referral scheme, where a $100 deposit unlocks your code and you keep half of Lulo's 10% fee on referred deposits.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into the Protected tier, which has no lockup and routes across Kamino, Jupiter, Morpho, Pendle, Maple and Neutrl; Lulo takes a 10% performance fee on yield only.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Do not use the Boost tier with farm funds: Boost took about a 6.4% loss on Oct 20 2026 from Neutrl NUSD exposure, and its lockup length is unstated.", cost: "no fee to check", time: "10 minutes" },
    { text: "After depositing $100, generate your referral code and share it once: referrals are the only points-like upside here.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the Protected APY, the fee taken and any route change, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if Lulo routes into another protocol that takes a loss, or the Protected APY falls below plain Kamino, withdraw and move on.", cost: "exit gas only", time: "10 minutes" },
  ],
  'hylo-protocol': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus SOL for gas; the app is hylo.so.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Hylo XP is seasonal: Season 0 started Jul 17 2025 and Season 1 is running, paying per $1 per day 20 XP for xSOL or xBTC, 5 XP for hyUSD or hyloSOL+, and 1 XP for eHYUSD or hyloSOL, with referrals paying plus 5% permanently; no token, TGE or airdrop is announced.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit $100 into hyUSD at 5 XP per $1 per day for the safest XP rate, or into xSOL at 20 XP per $1 per day: xSOL is about 3x leveraged SOL with no liquidations or funding, but it can lose against SOL in flat markets.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Check the live XP rate and any season-end date in the app before confirming: Season 1's end was unconfirmed as of Nov 29 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record XP earned, the position value and any Hylo announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Avoid eHYUSD with farm funds: it is the first-loss tranche, and the xONYC cap was already full.", cost: "no fee to check", time: "5 minutes" },
    { text: "Rotation rule: Hylo raised a $1M strategic round on Oct 20 2026 led by Solana Ventures, but with no token date, judge the position on yield: if XP stops accruing, exit to plain SOL staking.", cost: "exit gas only", time: "10 minutes" },
  ],
  nuva: [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; the app is app.nuva.finance.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "NUVA Points are live and accrue in parallel with vault income after deposit, but no point rate, season, snapshot or conversion has been published, so treat the points as speculative.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into the HOME vault, about 7.25% APY with a $12M cap, which holds US residential HELOC credit via Figure; check the live APY and cap before confirming.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a lower-risk route, compare nvPRIME at about 6.34% and nvYLDS at about 3.59%, the SEC-registered YLDS, on the same app before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record NUVA Points, the vault APY and the vault's size, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, read the HOME redemption terms: withdrawal takes about 3 US business days with a 0.1% fee promo, so plan the exit around that delay.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: HOME is real-estate credit, not a stablecoin vault, so if Nuva reports a HELOC default or the points program closes with no conversion, exit to a plain T-bill vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'ultrayield-curator': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas: about $1 on Ethereum, under $3 on Base and the other chains UltraYield runs on.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "UltraYield Curator has no token and no points program I could find: it is Edge Capital's market-neutral vault arm, so farm for yield only, and keep this separate from the UltraYield Vaults row at rank 114.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 into the UltraUSD vault, about 10.5% trailing weekly APY per social posts, or UltraETH at about 6% or UltraBTC at about 5%, and keep the receipt; verify the live APY in the app first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a second route, check the UltraYield USDC Morpho vault on Base, called edgeUSDC, and compare its APY with the flagship vaults.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY, the share price and any strategy note, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check whether UltraYield has published fees, audits or a team page: none were published as of Dec 6 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: no audits and no published fee schedule means you cannot verify what the vault charges, so if the realised APY falls below a plain Morpho USDC vault, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  bisonfi: [
    { text: "Be honest about this row first: BisonFi has no website, app, token, team, audits or docs, and its domain is for sale, so there is no direct farm; the only contact is swaps routed through it on Jupiter.", cost: "nothing to check", time: "10 minutes" },
    { text: "Do not send funds to any address or site claiming to be BisonFi: there is no official channel to verify one against.", cost: "nothing to check", time: "5 minutes" },
    { text: "If you want indirect exposure, swap $100 of SOL for USDC through Jupiter and check the route: it may pass through BisonFi's prop AMM, which quotes about 5 basis points of spread on SOL/USDC.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Record whether the route used BisonFi and what the execution price was versus a direct Jupiter quote: this is observation, not a farm.", cost: "no fee to check", time: "10 minutes" },
    { text: "Do not hold a position in BisonFi: about $20M TVL against about $5B of 30-day volume and about 34% of Solana prop-AMM volume is a market-maker book, not a vault you can deposit into.", cost: "nothing to check", time: "10 minutes" },
    { text: "Check monthly whether BisonFi publishes an app or docs: Forward Industries announced a link then distanced itself, so treat any new site as unverified until the team confirms it.", cost: "no fee to check", time: "10 minutes a month" },
    { text: "Rotation rule: there is nothing to rotate out of; if you want prop-AMM exposure with a real app, use a venue that publishes one.", cost: "exit gas only", time: "10 minutes" },
  ],
  'marginfi-lending': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus SOL for gas; MarginFi is now Project 0, so use app.0.xyz, since the old app.marginfi.com redirects there.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "MRGN points are live and carried 1:1 into Project 0, but they activate only with a live deposit on the Project 0 app: deposits on Kamino, Jupiter Lend or Drift do not earn them.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into a lending market on app.0.xyz and keep the position open; check the live supply APY first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "The token was promised for 2025 and slipped: the Jan 2026 roadmap says a token comes after MarginFi integrates most of Solana lending TVL and before derivatives, with no TGE date or ticker.", cost: "nothing to check", time: "10 minutes" },
    { text: "Each week record MRGN points, the supply APY and any token announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "For a second route, compare Jupiter Lend, live Apr 7 2026 and claiming 98% coverage, and Kamino for yield: but remember only Project 0 deposits earn MRGN.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the token has slipped once already, so if points stop accruing or the Project 0 APY falls below Kamino, move the $100 and keep the points as a bonus, not the reason.", cost: "exit gas only", time: "10 minutes" },
  ],
  'theo-network-thbill': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas: about $1 on Ethereum, under $3 on Base, Arbitrum or HyperEVM; the app is theo.xyz.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Theo Points Season 2 launched Aug 17 2025: earn by holding thBILL and providing liquidity; no native token is announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Note the gate first: minting and redeeming thBILL requires KYC, and redemptions settle in USDC, so if you cannot pass KYC you cannot mint and must buy thBILL on a secondary venue instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "If eligible, mint or buy $100 of thBILL, a yield-bearing basket of tokenized T-bills from tULTRA and Wellington via Libeara and Standard Chartered, about 3.25% APY with over $200M TVL per Sep 2026 reporting.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Provide $50 of thBILL liquidity on a supported DEX to earn the LP side of Season 2 points, keeping the other $50 held.", cost: "$50 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Each week record points, the thBILL yield and the T-bill backing, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: thBILL yields T-bill rates, so if Season 2 ends with no token announcement, the points were a bonus: judge the position on the 3.25% yield alone.", cost: "exit gas only", time: "10 minutes" },
  ],
  'mystic-finance-lending': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for the chain you use: under $3 on Flare, Citrea or Plume, about $1 on Ethereum; Mystic is a Morpho-based RWA money market.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Mystic has no token and no points program of its own: the farm is lending yield, plus indirect credit toward the Citrea $CTR airdrop campaign for using Mystic on Citrea.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into a Mystic market, tokenized treasuries, private credit, LST ETH or gold versus USDC, and check the live APY and the collateral behind the market first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "For the Citrea angle, use the Citrea deployment specifically and record the $CTR campaign terms from Citrea's own page, since Mystic itself publishes no points rules.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the market APY, utilisation and TVL: Mystic's TVL fell from about $32M to about $17.5M by Dec 6 2026, so watch for further outflows.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days, and check the myPLUME liquid-staking option only if you already hold PLUME.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: RWA collateral can be slow to liquidate, so if a market's collateral is a private-credit token with no secondary market, exit to a plain Morpho USDC vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  communityv3: [
    { text: "Be honest about this row first: Community V3 is an unmodified Uniswap V3 deployment on Ethereum whose factory owner is burned to the zero address, so the protocol fee can never turn on, LPs keep 100% of swap fees, and no token can ever launch by design.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 in the two tokens of a pool with real volume: Community V3 did about $74M of 30-day volume on about $36M TVL, so check which pool trades before depositing.", cost: "$100 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Provide the $100 of liquidity to that pool through the communityv3.org interface or a compatible frontend, picking one of the 25 fee tiers from 0.01% to 5% to match the pair's volatility.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Note the most active niche: DeGate's Turbo Range and Power Pair route Ondo stock pools through Community V3, so stock-token pools are where the volume is.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record fees earned, the position's range status and impermanent loss, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "There is no team, no points program and no app support to check: the deployment is immutable, so a bug can never be fixed, and you should size the position accordingly.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the pool's volume falls or your position sits out of range for two weeks, withdraw: there is no incentive layer to wait for.", cost: "exit gas only", time: "10 minutes" },
  ],
  'chain-fusion': [
    { text: "Be honest about this row first: Chain Fusion is an ICP protocol-level feature, not a product or token: ckBTC and ckETH are 1:1 chain-key tokens, ICP already trades, and there is no launch to farm for.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a fresh ICP wallet, Internet Identity or a compatible wallet, holding only farm funds, and fund it with $100 of ICP plus a little for fees.", cost: "$100 of capital and under $3 of fees", time: "15 minutes" },
    { text: "Mint or buy $100 of ckBTC, 1:1 BTC via threshold signatures, through the ICP dashboard or a wallet that supports it: there is no dedicated Chain Fusion mint UI.", cost: "$100 of capital and under $3 of fees", time: "20 minutes" },
    { text: "Use the ckBTC in an ICP DeFi app, lending or a DEX, for yield, or simply hold it as your BTC exposure on ICP; record the venue and APY first.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the ckBTC peg, which should stay 1:1 and be redeemable anytime, plus any ICP announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Remember the risk history: the ICP record carries a Sep 28 2019 incident, a $6.4M key compromise, that predates Chain Fusion, so threshold-signature custody is the risk to watch.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if ckBTC ever trades off peg or redemptions stall, redeem to BTC at once; otherwise this is chain usage, not a farm, and idle funds should go to a yield venue.", cost: "exit gas only", time: "10 minutes" },
  ],
  'zoo-finance': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas under $3; the app is zoofi.io and the docs are at doc.zoofi.io.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Zoo Finance has no points program I could find and no token announced: it tokenizes future rights, LNT node licenses, LVT vesting tokens, LAR receivables and ZSTOCK, and splits vaults into principal and yield tokens.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not confuse it with the Telegram game Zoo (ZOO) token launched Feb 25 2025: that is unrelated to Zoo Finance.", cost: "nothing to check", time: "5 minutes" },
    { text: "Deposit the $100 of USDC into a Zoo vault and keep the principal and yield split receipt; check the live APY and which future-rights asset backs the vault first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Zoo raised $8M strategic, $10M in total, led by Bitrise Capital: read the docs for the vault's redemption terms, since tokenized future rights can be illiquid.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY, the principal-token price and any Zoo announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: with no token and no points, judge the vault on yield alone: if the yield-token leg stops paying or the principal token cannot be sold, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bouncebit-prime': [
    { text: "Be honest about this row first: BB already trades, mainnet May 13 2024 via the Binance Megadrop, and it migrated to BNB Chain at about $0.0045 after the BounceBit L1 retired, so there is no new launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "The L1 retired after an Aug 19 to 20 2026 authorization exploit drained 286.5M BB: do not use any old BounceBit L1 app or bridge.", cost: "nothing to check", time: "10 minutes" },
    { text: "Prime is the RWA strategy vault line, BENJI and BUIDL via Securitize with Standard Chartered custody, claiming 10 to 20% APR funding arbitrage plus 4 to 5% fund yield: it was in pre-registration, so check whether deposits are actually open before sending funds.", cost: "nothing to check", time: "15 minutes" },
    { text: "If Prime is open, deposit $100 of USDC into a Prime vault on BNB Chain and keep the receipt; verify the live APY in the app first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Note the Dec 4 2026 unlock of 29.93M BB: unlocks can pressure the BB price, so do not hold BB as your farm asset.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault APY and any Prime announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a chain that retired after a $286.5M exploit deserves a short leash: if Prime's yield comes from funding arbitrage it can turn negative, so exit if the APY falls below plain T-bill vaults.", cost: "exit gas only", time: "10 minutes" },
  ],
  'anemoy-capital': [
    { text: "Be honest about this row first: Anemoy is a BVI professional fund on Centrifuge, and JTRSY, Treasuries at about 3.66% 30-day annualised, has a $500K minimum and is for professional investors only, whitelisted, with daily redemption T+0 or T+1, so a $100 retail farm cannot buy it directly.", cost: "nothing to check", time: "15 minutes" },
    { text: "Check the DeFi wrappers instead: deJTRSY and deJAAA let retail hold tokenized versions, so verify the wrapper's peg, liquidity and issuer on Centrifuge before buying.", cost: "nothing to check", time: "15 minutes" },
    { text: "If a wrapper is liquid, buy $100 of deJTRSY, or deJAAA, the AAA CLO at about 4.7%, and keep the receipt; J.P. Morgan acts as prime broker and custodian for the underlying funds.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Each week record the wrapper's price versus NAV, the yield and Anemoy's TVL: TVL fell about 72.9% in 30 days to about $27.8M per rwatracker, so watch for further redemptions.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days; SPXA, the S&P 500 fund, and HYB, high yield with NYLIM for eligible investors only, are the other Anemoy funds to compare.", cost: "no fee to check", time: "10 minutes" },
    { text: "Before exiting, check the wrapper's redemption path: professional-fund wrappers can have thin secondary liquidity.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the wrapper trades at a discount to NAV for two weeks, or Anemoy's TVL keeps falling, sell and move to a plain T-bill token.", cost: "exit gas only", time: "10 minutes" },
  ],
  'tempo-stablecoin-dex': [
    { text: "Be honest about this row first: Tempo has no native token by design, since fees are paid in any TIP-20 stablecoin through the Fee AMM, so there is nothing to launch and no points program.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Tempo, chain ID 4217, mainnet Mar 18 2026, built by Stripe and Paradigm.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Provide the $100 of stablecoin liquidity to the chain's built-in StableSwap DEX, which pays 0.25% LP fees; check which stablecoin pair actually trades, since 30-day volume was only about $6.4M on about $7.5M TVL.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "The DEX is the chain's own stablecoin venue, not a separate app: use the Tempo interface or a wallet that supports Tempo.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the fees the pool paid and whether its volume held up, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Remember the structure: validators are permissioned, including Stripe and Visa, and Tempo raised a $500M Series A in Oct 2025 at about a $5B valuation: this is infrastructure, not a community farm.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no token and thin volume, if your pool earns less in fees than a plain stablecoin lending vault, withdraw and move on.", cost: "exit gas only", time: "10 minutes" },
  ],
  'manifest-trade': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus SOL for gas; the app is manifest.trade, an on-chain central-limit order book on Solana and successor to Serum and OpenBook.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Manifest has no token, no points program, no audits listed and no published fee schedule: farm for trading fees and maker rebates only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Place a $100 maker order on the busiest market, USDT/USDC, through manifest.trade: makers provide the book, so check the live spread and depth first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Alternatively, provide liquidity to a Manifest market pool if one is open, and record the fee terms shown in the app before confirming.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record fills, fees earned and the market's volume, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "The program ID is MNFSTqtC93rEfYHB6hF82sKdZpUDFWkViLByLd1k1Ms: verify you are interacting with that program and not a copy.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: order-book markets can be thin and there is no audit to lean on, so if your orders sit unfilled for two weeks, cancel and move the $100 to a Solana AMM with real volume.", cost: "exit gas only", time: "10 minutes" },
  ],
  'd2-finance': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Hyperliquid L1, D2's largest deployment; the app is d2.finance.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "D2 has no verified token: DefiLlama lists none, and a D2 coin on Arbitrum near $0.009 with $29.55K is unverified, so treat it as not official and never buy it as the farm.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into a D2 ERC-4626 derivatives vault: strategies include vol arb, relative value, dynamic hedging, event-driven, HYPE++ lending and gold and BTC options; check the live APY, DefiLlama averaged 22.2% across 7 pools, and the strategy first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Note the debasement trade and the HYPE++ lending vaults are the most distinctive: read D2's own strategy description for the vault you pick.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, APY and any strategy change, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "D2 is audited by 2 firms but publishes no fee schedule: check the fee shown in the app before depositing and again each week.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: 22% APY from derivatives strategies can reverse fast, so if the vault's share price falls two weeks running, exit to a plain lending vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'august-digital': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Monad, August's main chain; August is a Morpho curator.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "August has no token and no points program I could find: farm for vault yield only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the August USDC V2 vault, about 6.02% indexed net with 0% performance fee plus a 0.25% management fee, through Morpho, and keep the vault shares.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Read the risk note first: the August AUSD V2 share price fell 9.5% in May to June 2026 after Resolv USR exposure, with no compensation, even though August underwrites risk CME Span-style.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, net APY and the markets August has allocated to, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "August also powers the Upshift vault platform: check whether an Upshift-hosted August vault pays more than the direct Morpho vault before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: if any August vault takes a loss from a single exposure again, exit that vault at once rather than waiting for the share price to recover.", cost: "exit gas only", time: "10 minutes" },
  ],
  'templar-lending': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of BTC plus about $1 of Bitcoin network fees; the app is app.templarfi.org, and Templar lends native BTC against USDC with no wrapping, bridging or KYC.", cost: "$100 of capital and about $1 of fees", time: "10 minutes" },
    { text: "Templar Points are live: supply yield ran 8 to 20% plus in the early days including USD plus Templar Points incentives, and soft lockups cut rewards for early withdrawals, so read the live points rules in the app first.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit $100 of BTC as collateral, or supply USDC to earn the supply yield, and keep the position open; custody is 30-node MPC with Fireblocks, BitGo and NEAR validators, via NEAR Chain Signatures and Intents.", cost: "$100 of capital and about $1 of fees", time: "20 minutes" },
    { text: "If borrowing, borrow modestly against the BTC: the Pyth EMA oracle has a 60 second staleness cap, so check the live loan-to-value and liquidation price before confirming.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record Templar Points, the supply or borrow APY and the BTC price versus your liquidation level, and hold at least 30 days to avoid the soft-lockup reward cut.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Templar launched on Stellar on Nov 5 2025 with XLM collateral: check whether the Stellar market pays more than the BTC market before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: no token is announced, so if the points program ends or the MPC custodian set changes, judge the position on the BTC lending yield alone.", cost: "exit gas only", time: "10 minutes" },
  ],
  'reya-perps': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Reya Network; deposit USDC to get rUSD margin.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "RCP Season 2 is live, launched with Reya v2 on Sep 28 2026, and distributes 3% of REYA supply; weekly sprints snapshot Thu 00:00 UTC and distribute Fri. REYA is confirmed at 8B fixed supply with 45% for the community and a 2% CoinList sale, Nov 25 to Dec 2 2025 at $0.01875, $150M FDV, about $3M raised, but the TGE has not happened yet.", cost: "nothing to check", time: "20 minutes" },
    { text: "Claim the 100 RCP welcome bonus in the app, then open one small hedged perps position: makers pay 0% fees and takers pay from 3 basis points, and keep the position small.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Stake $50 of srUSD as well: srUSD staking earns separate staking points on top of trading RCP.", cost: "$50 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Each week record RCP earned, the sprint snapshot time and any TGE announcement, and hold at least 30 days across several sprints.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Check the Golden Ticket and whale-hunting bounties, 1,000 RCP each, only if you can meet them without overtrading: perps can liquidate.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: RCP converts to REYA only at TGE, which has no date, so if the TGE slips past another season, size the position for trading yield, not the airdrop.", cost: "exit gas only", time: "10 minutes" },
  ],
  'neutral-trade': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas; the app is neutral.trade, and NT Points Season 2 has run since Oct 2025 at about 1 NT point per $1 per year, plus monthly fee points and 10% referral.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "No token is announced, so farm for vault yield plus NT Points, not a confirmed launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the flagship Neutral Autopilot vault, which charges no performance fee, or NT Earn savings, which charges no fees, and keep the receipt; the minimum is $100 USDC.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Check the fee terms first: other vaults charge 1% a year management, 20 to 35% performance above the high-water mark and 0.3 to 0.5% withdrawal fees, with weekly redemptions on Mon and Fri.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record NT Points, the vault APY and the high-water mark, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the custody setup, Fordefi, Copper and Ceffu, and the Nov 2026 report of 1 to 2 day delays on Ceffu deposits: plan withdrawals around the weekly window.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Neutral is YZi Labs-backed with 4 audits, Halborn, Quantstamp, Offside and Adevar, but a 20 to 35% performance fee is steep: if net APY falls below a plain market-neutral vault, move the $100.", cost: "exit gas only", time: "10 minutes" },
  ],
  fstswap: [
    { text: "Be honest about this row first: FIST already trades at $0.2341 on Dec 5 2026, with a $43.01M market cap and FDV, its main pool FIST/USDT on Fstswap holding $6.74M liquidity and $1.41M of 24h volume, on a 200M supply that is fully circulating, so there is no new launch.", cost: "nothing to check", time: "15 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 in BNB Chain tokens plus gas; the app is fstswap.finance/#/swap, alternate app.fstswap.vip, so verify the domain through FstSwap's own X account before connecting.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Provide $100 of liquidity to a FstSwap pool, farm, elephant or combustion pools, and stake the LP tokens to earn FIST: the yield-farming program pays the native token.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Swaps cost 0.30%, all of it to LPs: check the live APR of the farm you pick, since FIST emissions are the bulk of the return.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record FIST earned, the pool's volume and FIST's price, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "FstSwap lists 2 audits but their scope and dates are unclear, and listings are permissionless: verify every token contract before adding liquidity.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: FIST is fully circulating and mercenary capital farms it, so if the farm APR collapses or FIST's price falls two weeks running, unstake and exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'sygnum-fiusd-liquidity-fund': [
    { text: "Be honest about this row first: FIUSD is a permissioned security token, not a retail farm: it represents Fidelity ILF USD Fund Class G Acc units, 1 FIUSD equals 1 fund unit, NAV-accruing at about $11,000 per token in mid-2026, for professional investors only, in whitelisted wallets, Sygnum-custodied.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not try to buy FIUSD without professional-investor status: it lives on zkSync Era and Arbitrum, but transfers are restricted to whitelisted wallets.", cost: "nothing to check", time: "10 minutes" },
    { text: "If you are eligible, the farm is the money-market yield of the Fidelity fund, with Chainlink NAV reporting: confirm the live yield and any liquidity facility with Sygnum first, since neither figure could be verified in public sources on 6 Dec 2026.", cost: "no fee to check", time: "20 minutes" },
    { text: "For everyone else, the honest route is observation: track FIUSD's NAV and the Fidelity fund's yield as a benchmark for tokenized money-market funds.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Record the NAV weekly and compare it with plain T-bill tokens you can actually hold.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "There is no points program and no new token: FIUSD itself is the token, already live.", cost: "nothing to check", time: "5 minutes" },
    { text: "Rotation rule: there is nothing to rotate; if you want the same yield without the gate, use a permissionless T-bill token instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'stellar-dex': [
    { text: "Be honest about this row first: Stellar DEX is the chain's native built-in order book plus path payments, not a separate protocol or token, and XLM already trades on a fixed supply near 50B, designated a digital commodity by the SEC and CFTC in Mar 2026, so there is no launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Set up a fresh Stellar wallet, Freighter or another Stellar wallet, holding only farm funds, and fund it with $100 of XLM plus a little for fees: about 0.00001 XLM per transaction and 0.5 XLM per trustline.", cost: "$100 of capital and under $3 of fees", time: "15 minutes" },
    { text: "Provide $100 of liquidity to a Stellar DEX order-book pair or a Soroban AMM pool with real volume: check the live order-book depth first, since the native DEX has no incentives.", cost: "$100 of capital and under $3 of fees", time: "20 minutes" },
    { text: "Use path payments to test the DEX: swap $50 across two hops and record the execution price versus a CEX quote.", cost: "$50 of capital and under $3 of fees", time: "15 minutes" },
    { text: "Each week record fees earned and the pool's volume, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Soroban smart contracts power the newer AMMs: check whether the pool you use is a classic order-book offer or a Soroban contract, since the risks differ.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no token and no incentives, if your pair earns less than a plain XLM stake or a Soroban lending vault, withdraw and move on.", cost: "exit gas only", time: "10 minutes" },
  ],
  'predict-fun': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for BSC; Predict is the prediction market behind Binance Wallet's market since Apr 2026.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "PREDICT is announced but not launched: 1B fixed supply, 51.95% for ecosystem and community, 70M or 7% for the Season 1 airdrop, and the TGE was delayed twice, with the Oct 30 2026 Binance listing postponed until further notice and no launch date as of Nov 26 2026.", cost: "nothing to check", time: "15 minutes" },
    { text: "Predict Points have accrued since Dec 16 2025, and Season 2 pays about 7.5M points a week across 60,000-plus users: open the app and check your points balance and the live season rules first.", cost: "nothing to check", time: "15 minutes" },
    { text: "Place the $100 across two or three prediction markets you have actually researched: makers pay 0 fees and earn up to 30% taker-fee rebates, and open positions earn yield via Venus, of which Predict takes 10%.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Note the claim choice for Season 1: 35% at launch with 65% forfeited, or 100% in 12 monthly installments, via a Binance form due 09:00 UTC the day before launch, so set a reminder, because the deadline is tight once a date is set.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record points earned, position profit and loss and any TGE announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a $400K frontend exploit hit Oct 27 2026 and the TGE slipped twice, so if the launch slips again or the app shows another security incident, close positions and wait for a confirmed date.", cost: "exit gas only", time: "10 minutes" },
  ],
  'estate-protocol': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Arbitrum; the app is estateprotocol.com.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Estate Protocol has no protocol token I could verify: CanHav lists an ESTATE symbol but tracks no coins, so do not buy anything called ESTATE as the farm.", cost: "nothing to check", time: "10 minutes" },
    { text: "Buy $100 of a fractional commercial property token, ST-20 or ERC-20 with a Polymath whitelist transfer manager: investments start at $50, rent is paid monthly in USDC, and a legal trust holds the title.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Check the property first: 31 properties and over $12M per the CEO in 2025, and the first property, Iris Blue Dubai Marina, sold out in 6 days in Mar 2024, so read the property's own rent history before buying.", cost: "no fee to check", time: "20 minutes" },
    { text: "Each month record the USDC rent received and the property's occupancy, and hold at least 90 days, since rent is monthly and the secondary marketplace is still coming soon.", cost: "no fee to check", time: "10 minutes a month" },
    { text: "The Rewards NFT, 555 supply, is a separate collectible: do not buy it expecting yield.", cost: "no fee to check", time: "5 minutes" },
    { text: "Rotation rule: with no secondary market live, property tokens may be illiquid, so only buy what you can hold to maturity, and if a property stops paying rent, treat it as a loss, not a farm.", cost: "exit gas only", time: "10 minutes" },
  ],
  'katana-pre-launch': [
    { text: "Be honest about this row first: the pre-launch farm is over. KAT launched Mar 18 2026 on Binance, OKX, KuCoin, Kraken, Coinbase and MEXC the same day, on a 10B fixed supply, and now trades near $0.0022, against an all-time high of $0.02948 on Apr 24 2026 and a low of $0.0019 on Dec 5 2026.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not deposit into any Katana pre-launch vault now: the Yearn-vault pre-launch deposits and Krates NFTs were for a program that ended at mainnet on Jun 30 2025, and pre-launch deposits became withdrawable after mainnet.", cost: "nothing to check", time: "10 minutes" },
    { text: "For live Katana exposure, use the Katana L2, Polygon AggLayer CDK-OP incubated by Polygon Labs and GSR, with $100 of USDC plus gas.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Check Katana Perps Season 1, The Forge: weekly sprints snapshot Thu 00:00 UTC, with competitions, Round 15 closes Dec 9 2026 with up to $120K vbUSDC, but trade perps only if you understand liquidation risk.", cost: "no fee to check", time: "15 minutes" },
    { text: "Alternatively, stake KAT as vKAT vote-escrow for governance yield, and record the live APY first.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Each week record perps points or vKAT yield and KAT's price, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: KAT is down about 92% from its high, so treat any Katana position as a live-chain farm, not a pre-launch airdrop: if the perps season ends, judge it on trading yield alone.", cost: "exit gas only", time: "10 minutes" },
  ],
  'avant-aveth': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of ETH plus about $1 of ETH gas; Avant's avETH is a 1:1 ETH base token, with savETH senior at about 4.34 to 5.07% APY and avETHx junior at about 7.75 to 8.69%.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "AVANT's TGE was postponed to mid-Sep 2026 and Season 1 points accrual ended May 15 2026, but no launch confirmation was found as of Dec 6 2026, so the TGE status is unverified: check Avant's own channels before assuming it happened.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not buy the Solana AVANT token, Pumpswap, Sep 3 2026, $41K liquidity, wash-trading flags, health 37 out of 100: it is unrelated to Avant Protocol.", cost: "nothing to check", time: "5 minutes" },
    { text: "Mint $100 of avETH with ETH in the Avant app and check your Season 1 airdrop allocation preview in the portfolio header: allocations are intact even though accrual ended.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Choose the tranche: savETH senior for lower risk, avETHx junior for higher yield with first-loss exposure; yields come from basis trades and lending arbitrage.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the tranche APY, the avETH peg and any AVANT TGE announcement, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the AVANT TGE is confirmed and allocations are claimable, claim only from Avant's own app; if no TGE is confirmed by year-end, judge the position on tranche yield alone.", cost: "exit gas only", time: "10 minutes" },
  ],
  'felix-cdp': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of HYPE, BTC or ETH plus gas for HyperEVM; this is the CDP side of Felix Protocol, distinct from the vault route at rank 64.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Felix Points are live since Apr 13 2025 at 12:00 UTC: earn by minting feUSD, depositing in the stability pool and LPing, and holding a CDP open 30-plus days earns a bonus; no token or TGE is announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open a CDP and mint $100 of feUSD against $200 of collateral, keeping the ratio conservative: Felix is a Liquity V2 fork, audited by Dedaub and Coinspect, with mainnet public Apr 8 to 9 2025.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Deposit the minted feUSD into the stability pool to earn yield plus points, and record the live rates first: feUSD supply was only about $5.5M on Dec 6 2026 with a minus 7 basis point peg.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record points, the CDP health, the stability-pool yield and the feUSD peg, and hold the CDP at least 30 days for the bonus.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before closing, check Felix's own announcements for any TGE news: Polymarket priced a token by Dec 31 2026 at only about 9.8% in late Oct 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: a small stablecoin supply means thin peg liquidity, so if feUSD slips more than 1% off peg or your CDP health falls, repay and exit rather than waiting.", cost: "exit gas only", time: "10 minutes" },
  ],
  'rif-on-chain': [
    { text: "Be honest about this row first: RIF already trades since Nov 9 2018 on Binance, Bitget, MEXC and Gate, on about a 1B supply, and it is the governance token of the RootstockCollective DAO since Sep 2024, so there is no new token to farm for.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of RIF or DOC plus a little rBTC for gas on Rootstock, RSK chain ID 30; the app is rifonchain.com.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Mint $100 of USDRIF stablecoin against RIF or DOC collateral in a Tank, the CDP: V3 in 2026 added multi-collateral and a Multi-Collateral Guard, so check the live collateral ratio first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Hold RIFP, RIF Pro, the residual token that earns protocol fees, only if you understand it absorbs the system's residual risk.", cost: "no fee to check", time: "10 minutes" },
    { text: "For a simpler route, stake RIF as stRIF: the DAO has paid out over 4.5 BTC and 1.5M RIF to stakers so far, with about 33M RIF staked, so check the live staking APY first.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Each week record the USDRIF peg, the stRIF yield and any RootstockCollective governance vote, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: RIF is an eight-year-old governance token, so judge every position on yield: if USDRIF depegs or the MOC governance token's incentives change, exit to plain RIF staking.", cost: "exit gas only", time: "10 minutes" },
  ],
  '3jane-lending': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; the app is 3jane.xyz.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "3Jane has no points program I could find and no token announced: it makes uncollateralized USDC credit lines, underwritten by the 3CA algorithm using on-chain scores plus off-chain VantageScore 3.0 via zkTLS, bank, CEX and brokerage assets and future cash flows.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $100 of USDC into the USD3 senior tranche, 85% of the pool with no cooldown: the junior sUSD3 tranche, 15%, is first-loss with a 1-month lock, so avoid it with farm funds.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Check the live APY and the pool's utilisation first: idle capital sits in Aave V3 USDC, and over $600M of verified value backs the credit lines.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the USD3 share price, the APY and any default or late-payment notice, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "First credit lines went out in Sep 2025 to limited borrowers, and about $116M was borrowed by Nov 2026: read 3Jane's own borrower disclosures before adding funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: uncollateralized lending means defaults hit lenders directly, through credit-score slashing plus NPL Dutch auctions to licensed US collectors, so if any line defaults, exit the senior tranche at once.", cost: "exit gas only", time: "10 minutes" },
  ],
  'y10k-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas: about $1 on Ethereum, under $3 on Monad; Y10K is a Yield Network plus RockawayX risk curator with no own app, so access its vaults through Morpho.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Y10K has no token and no points program I could find: it runs pre-deposit campaigns for new chains, Citrea $15M, Pharos $50M and Fluent $50M, so farm for vault yield only.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into the Y10K Capital USD vault on Ethereum via Morpho, about 10.35% APY on about $16M, and keep the vault shares; check the live APY and the vault's markets first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a second route, check the Y10K AUSD Vault on Monad via RockawayX, about $3.5M, and compare its net APY with the Ethereum vault.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, APY and TVL: Y10K's TVL fell to $19.46M on Dec 6 2026, down 35.6% in 30 days from an Oct 7 all-time high of $36.45M.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Y10K lists no audits, DefiLlama audit code 0, and its deals are private on-chain liquidity deals: read each vault's market list before depositing.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no audits and TVL falling fast, if the vault's APY falls below a plain Morpho USDC vault or TVL drops another 30%, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'hyperbeat-earn': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 in USDT0 or USDC plus gas for HyperEVM; the app is app.hyperbeat.org/earn.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Hearts are over, not live: the final Hearts distribution was completed on 4 Nov 2025, all 51M Hearts were distributed, and new deposits earn no Hearts, so check an old Hearts balance in the app but do not deposit expecting points.", cost: "nothing to check", time: "20 minutes" },
    { text: "BEAT is confirmed as the planned token: the Hyperbeat Foundation published official airdrop terms, the ticker is secured on Hyperliquid, and eligibility was based on Hearts, with Terms of Use to be signed by Dec 5 2025, but no TGE date has been announced as of 6 Dec 2026.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not confuse Hyperbeat's BEAT with Audiera's BEAT, also ticker BEAT, near $0.038 with a 1B supply and trading on Binance perps, or a BNB Chain Beat Token: those are different tokens.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 into the Hyperbeat USDT vault, TVL about $129.76M, with a 3-day withdrawal or instant withdrawal for a 0.5% fee: one deposit also earns stacked points from partner protocols such as HyperLend, HypurrFi, Harmonix and Timeswap.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Each week record the vault APY, any BEAT TGE announcement and any new points season, and hold at least 30 days: no Hearts accrue on new deposits, so the farm is the vault yield.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the Ultra HYPE vault charges a 15% performance fee with a 3-day withdrawal, so compare net APY across vaults, and if BEAT's TGE is confirmed, claim only from Hyperbeat's own app.", cost: "exit gas only", time: "10 minutes" },
  ],
  'adrastea-validator': [
    { text: "Set up a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of SOL plus SOL for gas; Adrastea rebranded to ADRA on Dec 4 2025, and the app is app.adrastea.fi.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Stake the $100 of SOL with the ADRA validator, vote account adraBKLNY3DL3pg6SJRDYiMA8BsznaWpUdE42X41gbP, 5% commission and under 0.1% of all staked SOL, for base staking yield.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "For a liquid route, mint adraSOL instead: Sanctum issues it, mint sctmY8fJucsJatwHz6P48RuWBBkdBMNmSMuBYrWFdrw, since Feb 12 2025, and check its pool depth first, since it is small at 230 holders.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "The ADRA governance token is described as distributed pro-rata across staking, lending and restaking pools during boost epochs, with points converting to tokens, but its trading status is unconfirmed, so treat it as speculative.", cost: "nothing to check", time: "10 minutes" },
    { text: "For a higher-risk route, check lrtsSOL, liquid restaking via Solayer from Oct 2024: its TVL collapsed from a $28.3M high to about $309K, so size it small.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record staking yield, any ADRA points and the validator's commission and uptime, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: validator TVL fell about 36 to 40% in 30 days and the docs had no validator page as of Oct 2026, so if the validator's stake keeps falling or commission rises, move the SOL to a larger validator.", cost: "exit gas only", time: "10 minutes" },
  ],
  'native-credit-pool': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Morph, the largest share at 54.4%, or another supported chain; Native Credit Pool has no token and no points program.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Native is the lending layer of Native, a trading infra that pairs an on-chain order book with a pool of borrowable capital: LPs supply one asset and market makers borrow it.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the Native Credit Pool, about $16.8M TVL across Morph, Ethereum, BNB, Base, Arbitrum, Robinhood Chain and X Layer, with $4.06M in active loans, and keep the receipt.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Check the live LP yield first: Native publishes no fee table, borrow rates or LP yield breakdown, so verify what the pool actually paid last month before depositing more.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the yield received, active loans and TVL: TVL fell about 20% in the 7 days to Nov 5 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Native's recent focus is tokenized stocks, bStocks on BNB, xStocks, Ondo tokens and Robinhood Chain: check whether the pool's borrowers are concentrated in one tokenized-stock venue.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: no audits are listed and the yield split is unpublished, so if the realised yield falls below plain Morpho lending or the pool's active loans shrink, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  defindex: [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus a little XLM for gas on Stellar; DeFindex is a PaltaLabs yield aggregator on Soroban, listed since Feb 2026.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "DeFindex has no token and no points program: it is mostly B2B yield infrastructure, an SDK for wallets and fintech apps, with the Beans wallet reaching $610K in deposits in three months, so a retail farm goes through a partner app or the vaults directly.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDC into a DeFindex vault: multi-token vaults accept USDC, EURC and other Stellar assets, and keep the receipt; check the live APY in the app first, since APYs are not published anywhere else.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Ask the app what the fee is before confirming: DeFindex publishes no fee figures, only a revenue share for partner apps.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault APY, the share price and TVL, about $17.7M, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Before withdrawing, check the vault's own redemption terms in the app: they are not published publicly.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no published yields or fees you cannot judge the return in advance, so if the realised APY falls below a plain Stellar lending vault, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  fira: [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; the app is fira.money and the docs are at docs.fira.money, and Fira is fixed-rate lending on Ethereum only.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "There is no FIRA token: Fira is owned by Usual DAO and governed by USUAL holders, USUAL already trades, and Usual Labs built it, so do not buy anything called FIRA.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into a fixed-rate market and lock a rate and maturity: Bond Tokens represent principal at maturity and Coupon Tokens represent the yield, and both are transferable before maturity.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Fira launched Jan 19 2026 with about $450M in deposits reallocated from Euler pre-launch; TVL is about $33.11M with $412.2M in active loans, so check the live fixed rate for your maturity first.", cost: "no fee to check", time: "15 minutes" },
    { text: "For a second route, sell the Coupon Token to lock in yield early, or hold to maturity for the full fixed return: compare both before choosing.", cost: "no fee to check", time: "10 minutes" },
    { text: "Fira has six audits from Nov 2025 to Mar 2026, Sherlock, Spearbit via Cantina, Hexens and yAudit, plus a $500K Sherlock bounty: read the audit scope for the market you use.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: a fixed rate cuts both ways, so if market rates rise well above your locked rate, you are stuck below market until maturity, and should only lock rates you are happy to hold.", cost: "exit gas only", time: "10 minutes" },
  ],
  paimon: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDT plus gas for BNB Chain; the app is paimon.finance, and Paimon Finance tokenizes institutional private credit and pre-IPO equity, backed by YZi Labs.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Paimon Points are live: earn them by staking PP tokens, providing liquidity and completing quests, and points determine Launchpad tier eligibility and allocation; no Paimon governance token is announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDT into Paimon Prime, tokenized private credit funds from Blackstone, KKR, Franklin Templeton and Calamos Aksia, about 7% APY with a $10 minimum and daily liquidity, and keep the receipt.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "For the Launchpad route, check the pre-IPO SPV tokens, xSPCX for SpaceX, xANTH for Anthropic, xOPAI for OpenAI and pPOLY for Polymarket via Binance Wallet Pre-Access: tiers are Pioneer, Builder, Explorer and Open, each with a minimum USDT threshold and a price discount.", cost: "no fee to check", time: "20 minutes" },
    { text: "Understand the structure first: xTokens are EIP-3643 compliance tokens and pTokens are shadow ERC-20s backed 1:1 by locked pTokens, while xANTH is contractual economic exposure, not equity, at about an $816.9B implied Anthropic valuation.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record Paimon Points, the Prime APY and any Launchpad window, and hold Prime at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: pre-IPO tokens carry no equity rights and US persons are excluded, so if a Launchpad token's implied valuation looks stretched versus the company's last private round, skip it and keep the Prime yield.", cost: "exit gas only", time: "10 minutes" },
  ],
  'rocksolid-network': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; the app is app.rocksolid.network, and RockSolid launched in Q4 2025 with a $2.8M pre-seed led by Castle Island Ventures in Sep 2025.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "RockSolid has no token and no confirmed points program: the farm is vault yield, plus MegaETH ecosystem points if you use the MegaETH vault.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the MegaETH USDm Vault, built with Lagoon and Tulipa Capital, with a 3 to 8% target band, about 4.74% APR and about $112K TVL: it converts USDC into USDm, so check the conversion and the live APR first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For an ETH route, compare the Rocket Pool rETH vault and the Lido V3 AutoPlus Looped ETH Vault built with Pier Two before splitting funds.", cost: "no fee to check", time: "15 minutes" },
    { text: "RockSolid takes a 10% reward fee on yield and withdrawals take 48 to 72 hours: plan exits around that delay.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault APY, the share price and any MegaETH points, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: no fee schedule or audits are published and the advertised APR includes temporary incentives, so if realised yield falls below a plain ETH staking vault, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'gamma-research': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of AUSD plus gas for Monad; Gamma Research is a risk curator, not a protocol with its own app, and its vaults are hosted on Upshift.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Gamma has no token and no points program: farm the earnAUSD vault yield only, and do not confuse Gamma Research with Gamma, the GAMMA token concentrated-liquidity manager exploited in Jan 2024, which is a different project.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of AUSD into the earnAUSD vault on Monad via Upshift, about $21.7M at about 7% APY with 0% management and a 10% performance fee and a 3-day deposit delay, and keep the receipt.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "The vault allocates across Pendle principal tokens, Euler, Morpho, Curvance and Aave in market-neutral strategies: check the live allocation and APY on Upshift first.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, APY and TVL: it peaked at $31.5M on Sep 16, fell to a $17.2M low on Oct 30, then recovered.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "TradingStrategy flags this vault's technical risk as Severe and DefiLlama lists no audits: size the position accordingly.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the vault's share price falls or the APY drops below a plain Monad USDC vault, exit: the curator's edge is unproven over a full cycle.", cost: "exit gas only", time: "10 minutes" },
  ],
  'steer-protocol': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 in a stablecoin pair plus gas for Base, Arbitrum, Polygon or Katana, the points-eligible chains; the app is app.steer.finance.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Steer Points are live, announced Jun 30 2025: earn 1x points per USD of liquidity per day in points-eligible Smart Pools, marked with a Points icon; no token is announced and DefiLlama lists none, so beware of fake STEER tokens.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 into a points-eligible Smart Pool on Base or Arbitrum: Steer auto-manages concentrated liquidity on Uniswap, Sushi, Camelot and others across 30-plus chains, and check the pool's live fee APY first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Boost to 2x for free: mint the Steer Points NFT for plus 0.5x and complete the social actions, Discord plus follow on X, for another plus 0.5x.", cost: "no fee to check", time: "15 minutes" },
    { text: "Referrals pay 25%, or 1 point for every 4 your referred user earns: generate your link on the Points Dashboard after depositing.", cost: "no fee to check", time: "10 minutes" },
    { text: "Points accrue from randomized daily snapshots and you keep earned points if you withdraw, so record points weekly and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: Steer publishes no fee schedule and its two audits name no auditor, so if the pool's fee APY falls below a plain Uniswap V3 position or impermanent loss eats the fees, withdraw.", cost: "exit gas only", time: "10 minutes" },
  ],
  agua: [
    { text: "Be honest about this row first: Agua is thinly documented, since DefiLlama lists it as an Onchain Capital Allocator on Ethereum and Monad with about $18.73M TVL, but no public app, points program or token could be verified, so every step below that relies on unpublished details is marked unverified.", cost: "nothing to check", time: "15 minutes" },
    { text: "Do not send funds to any site claiming to be Agua until you have verified it through DefiLlama's own Agua page links.", cost: "nothing to check", time: "10 minutes" },
    { text: "If a vault can be verified, deposit $100 of USDC into it and keep the receipt; check the live APY, the curator and the fee in the app first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Compare it with the two larger allocators on the same chains, Veda at about $68M on Monad and Upshift at about $25.7M on Monad, before committing more than a test amount.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, APY and TVL, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Check whether Agua has announced a token or points program: none was found as of Dec 6 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: with no verifiable app or team, if you cannot confirm the vault's contracts from an official source, do not deposit at all: use Veda or Upshift instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  goose: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDT plus gas for BNB Chain, Goose's main chain; Goose also runs on Ethereum, Arbitrum and opBNB, and it is a CeDeFi yield platform on Cycle Network.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Goose claims about 30% APY on stablecoins, but most of it is GOOSE token emissions, about 10% base staking yield plus 20 to 60% in veGoose airdrops, so treat the headline rate as emission-dependent, not sustainable revenue.", cost: "nothing to check", time: "15 minutes" },
    { text: "Stake the $100 of USDT in Goose's stablecoin staking and keep the receipt; veGoose is the governance token, earned through staking and GameFi, and exchangeable 1:1 for GOOSE.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "GOOSE's trading status is unclear: the ticker collides with unrelated meme tokens, a Base GOOSE with about $127 market cap and a Robinhood-Chain Goose Token at $0.0028, so verify the contract before buying or selling any GOOSE.", cost: "nothing to check", time: "15 minutes" },
    { text: "For a second route, check the Ugly Duckling liquidity-mining pools for LST and LRT assets, which earn Goose, Cycle and partner airdrop points, and read the live rates first.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record USDT yield, veGoose earned and GOOSE's price, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: documentation is a single landing page with no technical specs, and 1:1 veGoose conversion creates constant sell pressure, so if GOOSE's price falls, the real APY collapses toward the 10% base, and you should exit if it drops two weeks running.", cost: "exit gas only", time: "10 minutes" },
  ],
  antarctic: [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDT plus gas for Arbitrum, the cheapest chain; Antarctic also runs on Ethereum and BNB Chain, and the app is antarctic.exchange.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "AX Points Season 1 is live and the airdrop is confirmed: points convert to the future AX token across multiple seasons, at a base rate of about 1 AX per $1,000 of trading volume with a Contribution Score multiplier on top, though older docs quoted 1 per $100 with a 1,000 per day cap, so check the live rate in the app.", cost: "nothing to check", time: "15 minutes" },
    { text: "Connect your wallet, link X for plus 50 AX and Discord for plus 50 AX, then deposit USDT on Arbitrum for plus 100 AX: deposits on Ethereum also pay 100 AX but cost more gas.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Provide liquidity for plus 200 AX plus daily rewards per 100 USDT of LP, and complete your first trade for plus 200 AX, keeping the first trade small.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Trade steadily to earn volume points, and refer friends: referrals pay 16% of invitees' points, up to 500 AX a day per recent guides.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Beware the burn: points decay 5% after 7 days inactive and 50% after 28 days inactive, so trade at least weekly to keep your balance.", cost: "no fee to check", time: "5 minutes" },
    { text: "Rotation rule: no tokenomics, vesting or distribution date is published and TVL is tiny, about $277K per airdrops.io versus $8.4M on the board, so if the season ends with no conversion terms, stop trading for points and keep only positions you would hold anyway.", cost: "exit gas only", time: "10 minutes" },
  ],
  'ultrayield-vaults': [
    { text: "Set up a fresh wallet that holds only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas: about $1 on Ethereum, under $3 on Base; this is the vaults side of UltraYield from Edge Capital, distinct from the curator row at rank 74, though both sit under the same parent at about $51M to $54M total across 11 chains.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "UltraYield Vaults has no token and no points program I could find: farm for vault yield only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the UltraUSD vault, about 10.5% trailing weekly APY, or UltraETH at about 6% or UltraBTC at about 5%, and keep the receipt; verify the live APY in the app first.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a second route, check the Edge UltraYield USDC Morpho vault on Base, about 8% APY on about $342K, and compare it with the flagship vaults.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY and share price, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "DIA's curator page shows Edge Capital UltraYield with $1.9M AUM across 7 vaults, 0% of vaults using multisig and 0% with timelock protections: size the position accordingly.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: no audits and no published fees, so if the realised APY falls below a plain Morpho USDC vault, exit, and do not double-count this row with rank 74, since they are the same parent.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bucket-cdp': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of SUI plus SUI for gas; Bucket Protocol is the leading CDP on Sui, and its app URL is unverified in my sources, so verify the domain through DefiLlama's Bucket page first.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "BUCK already trades near $0.9982 with about 25.96M circulating and about a $25.9M market cap, and the BKT governance token dates to V2 in Feb 2024: the speculative angle is the future BUT token, not a new stablecoin.", cost: "nothing to check", time: "10 minutes" },
    { text: "The Bucket Point System from Sep 2024 rewards participation with points earmarked for conversion into a future BUT governance-token airdrop: check the live points rules in the app first.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open a Tank, the CDP, with $100 of SUI collateral and mint up to about $60 of USDB, the current stablecoin; this is the V2 flow, while the board row tracks V1, whose BUCK migrated to USDB 1:1 from Oct 2025 and legacy BUCK is now an LST index token; keep the collateral ratio conservative, since LTV runs up to 90.9%.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "Deposit the minted USDB into the Bucket Farm to earn Drops rewards if the Farm is live, and record the live rates first: the Drops program could not be verified in the sources checked, so confirm it in the app.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record points, the USDB peg and your Tank's health, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a CDP can liquidate in a sharp SUI fall, so if your collateral ratio approaches the liquidation threshold, repay part of the debt at once, and treat BUT points as speculative until a conversion is announced.", cost: "exit gas only", time: "10 minutes" },
  ],
  'strata-markets': [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDe or eUSDe plus about $1 of ETH gas; the app is deposit.strata.money, and Strata is a risk-tranching protocol with senior and junior tranches across yield strategies.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Strata Season 0 is live: deposit USDe or eUSDe to mint pUSDe and accrue Strata Points, which Strata says can unlock early access, referral rewards and boosted multipliers, but no point formula is published and points are not guaranteed to be worth money.", cost: "nothing to check", time: "15 minutes" },
    { text: "Deposit the $100 of USDe into the Season 0 farm and keep the pUSDe receipt; check the live points rate and the pUSDe redemption terms in the app first, since withdrawal terms are unpublished.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a yield route instead, compare the tranches in the app: srUSDe senior versus jrUSDe junior, since the junior tranche takes first loss; read the live APYs there, as published figures differ by source.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record Strata Points, the tranche APY and the pUSDe price, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Strata publishes no fee schedule, and its audit count, scope and pool figures were not verified in the sources checked on 6 Dec 2026: read the app's own fee and audit pages before adding funds.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: points with no published conversion and unpublished redemption terms are a weak farm, so if pUSDe cannot be redeemed promptly or the points page goes quiet, exit to plain USDe staking.", cost: "exit gas only", time: "10 minutes" },
  ],
  'perena-vaults': [
    { text: "Set up a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus SOL for gas; Perena is a Solana stablebank, and USD* is its yield-bearing digital dollar from delta-neutral strategies, secured lending and stablecoins.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "Petals are live: Season 0 concluded with a snapshot taken, and Season 1 is currently active, so earn Petals by holding USD*, depositing into Seed or Growth pools, swapping stablecoins and referring users; no token or TGE is announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Buy $100 of USD* in the Perena app and hold it: Petals accrue for holding USD* and generating yield, so check the live Petals rate in the app first.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "For more Petals, do up to 10 stablecoin swaps a day, up to 500 points a day and best at $500 per swap, but only swap amounts you would move anyway, since each swap costs fees.", cost: "no fee to check", time: "15 minutes a day" },
    { text: "At 700 Petals you unlock the pools page and referral codes, with each extra 1,000 Petals granting another code: deposit into a Seed or Growth pool for up to 100 points a day once unlocked.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record Petals, the USD* yield and the vault APY, and hold at least 30 days; Perena raised $3M from Susquehanna and Borderless and lists 2 audits with unidentified details.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: no token is confirmed and fees are unpublished, so if Season 1 ends with no TGE or the USD* yield falls below plain Solana stablecoin lending, exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  waterline: [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus about $1 of ETH gas; Waterline is a Morpho risk curator on Ethereum with no own app, so access its vaults through Morpho at app.morpho.org or Dynamo.", cost: "$100 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Waterline has no token and no points program: farm for vault yield only.", cost: "nothing to check", time: "5 minutes" },
    { text: "Deposit the $100 of USDC into the Steakhouse Reservoir USDC vault curated by Waterline, about 6.7% APY on about $9.68M with a 5% performance fee and instant withdrawals, and keep the vault shares.", cost: "$100 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a second route, check the M1 USDC vault, about 9% APY on about $8.66M with a 5% performance fee: note it is marked Private, so verify you can actually deposit before counting on it.", cost: "no fee to check", time: "15 minutes" },
    { text: "Waterline's vaults are ecosystem-specific, Reservoir and infiniFi: read the market list for the vault you pick, since returns mix Morpho borrower interest with temporary incentives.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault APY, share price and the underlying markets, and hold at least 30 days.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a curator cannot remove the risks of its approved markets, since a bad oracle, failed liquidation or collateral depeg can still hit you, so if a market's collateral looks thin, exit that vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  growihf: [
    { text: "Open a fresh wallet holding only farm funds, keep the seed offline, and fund it with $100 of USDC plus gas for Hyperliquid L1; GrowiHF is Growi Finance's quant vault, an automated long and short mean-reversion strategy on crypto futures, live since Jul 2024.", cost: "$100 of capital and under $3 of gas", time: "10 minutes" },
    { text: "GrowiHF has no token; a points and membership programme is mentioned in public reporting but its rules are not detailed, so treat it as unconfirmed and farm for trading yield only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Deposit the $100 of USDC into the GrowiHF vault on Hyperliquid, TVL about $10.4M on Hyperliquid plus about $120K on Hibachi, and keep the receipt; the strategy trades 20-plus cryptocurrencies with disciplined leverage.", cost: "$100 of capital and under $3 of gas", time: "20 minutes" },
    { text: "DefiLlama shows an average APY of 120.6% across 2 pools: treat that as a trailing figure, not a promise, and check the live vault performance on Hyperliquid before depositing.", cost: "no fee to check", time: "15 minutes" },
    { text: "Note the Hibachi angle separately: Hibachi's points program ended Nov 8 2026 and its $HEAT ticker is confirmed with no TGE date, while vault deposits were said to earn Postseason Points, but that is unverified.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault's profit and loss, the share price and any Growi announcement, and hold at least 30 days; the performance-fee rate is unpublished, so check the fee shown in the app.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a leveraged futures strategy can lose quickly and the site leaves return fields blank, so if the vault posts two losing weeks, exit to a plain lending vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'tessera-v': [
    { text: "Be honest about this row first: Tessera V is a proprietary AMM on Solana with no website, app, token, team or docs: it is reachable only through Jupiter routing, like BisonFi at rank 75.", cost: "nothing to check", time: "10 minutes" },
    { text: "Do not confuse it with Tessera at teserra.world, a different project issuing T-Tokens for private companies such as SpaceX, OpenAI, xAI and Kalshi: same name, unrelated.", cost: "nothing to check", time: "5 minutes" },
    { text: "Tessera V has run since Jun 2025, program TessVdML9pBGgG9yGks7o4HewRaXVAMuoVj4x83GLQH, with about $8.59M TVL and about $228M of 30-day DEX volume, but as a prop AMM it holds its own inventory, so there is no vault to deposit into.", cost: "nothing to check", time: "10 minutes" },
    { text: "If you want indirect exposure, swap $100 of SOL for USDC through Jupiter and check the route: it may fill through Tessera V, which quotes tight spreads on SOL/USDC and cbBTC/USDC.", cost: "$100 of capital and under $3 of gas", time: "15 minutes" },
    { text: "Record the execution price versus a direct Jupiter quote: this is observation, not a farm, since you earn nothing for routing through it.", cost: "no fee to check", time: "10 minutes" },
    { text: "One data point to remember: in a Sep 29 2026 sample, 66% of Tessera V transactions failed, versus under 1% for Jupiter Z, so treat fills as unreliable.", cost: "no fee to check", time: "5 minutes" },
    { text: "Rotation rule: there is nothing to rotate out of, and the 66% failure sample says fills are unreliable, so if you want prop-AMM exposure with a real app, use a venue that publishes one.", cost: "exit gas only", time: "10 minutes" },
  ],
  'flowdesk': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus about $1 of ETH for gas on Ethereum mainnet, where Flowdesk's two Morpho vaults live.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Flowdesk has no token and no points program: it is a market maker that began curating Morpho vaults in 2026, so farm only for the vault yield and check the vault list on the Morpho app first.", cost: "nothing to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDT into the Flowdesk high-yield USDT vault on Ethereum through app.morpho.org, noting its 10 percent performance fee and its 3 to 7 day timelock on curator changes.", cost: "$50 of capital and about $1 of gas", time: "15 minutes" },
    { text: "For a second route, check the Flowdesk AUSD vault, which lends against tokenized real-world assets, and compare its net APY with the USDT vault before moving anything.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the withdrawable liquidity, since Morpho vaults can lend out most of their cash and exits wait on borrowers repaying.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Flowdesk also curates two confidential Zama vaults, but those need shielded assets through the Zama app, so skip them unless you already hold confidential USDC or USDT.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the curator is small and recent, about $16M across two vaults with the first created in March 2026 and no public vault reporting, so if either vault's APY falls to plain Aave levels, move to a larger curator's vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'binaryx-platform': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of MATIC for gas on Polygon, where Binaryx Platform tokenizes real estate.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Do not confuse this with BinaryX GameFi: that project's BNX token trades on BNB Chain and has nothing to do with this Polygon real-estate platform, whose BNRX token has no trading venue I could verify.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Binaryx marketplace from the link on its DefiLlama protocol page, browse the listed property tokens, called bAssets, and read one listing's rent terms and fees before you spend anything.", cost: "no fee to check", time: "30 minutes" },
    { text: "Buy $50 of one bAsset property token through the marketplace and keep the receipt, since marketplace fees are distributed to BNRX holders and the property token is the only live yield route.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the rent or fees the bAsset paid, the token's resale price and whether BNRX has appeared on any exchange, since the BNRX distribution is unverified in public sources.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 60 days: property tokens are illiquid and a short stay earns almost nothing after Polygon fees and the marketplace spread, so treat this as a slow real-estate position.", cost: "the $50 stays in the bAsset", time: "60 days" },
    { text: "Rotation rule: if the bAsset stops paying rent, or if no BNRX listing or distribution ever appears, sell the property token on the marketplace and move the funds to a liquid RWA vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'metalx-swap': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of XPR plus a little for fees on the XPR Network, formerly Proton, where MetalX Swap runs its zero-gas AMM.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "MetalX Swap has no token of its own and no points program: XMD is the Metal Dollar stablecoin and XMT is the Metal DAO governance token, neither of which is a MetalX Swap launch.", cost: "nothing to check", time: "15 minutes" },
    { text: "Swap a small test amount on metalx.com first, confirming the zero-gas claim and the price you actually get, before you commit the full $50 to any pool.", cost: "about $5 of the test swap", time: "15 minutes" },
    { text: "Provide the $50 as liquidity to one MetalX pool, such as XPR against XMD, and keep the LP tokens: pools charge a 0.3 percent swap fee, with 0.2 percent going to liquidity providers.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the MetalX yield farms and stake the LP tokens in a farm if one is live for your pair, recording the farm's rate and any lock or unstaking delay before you confirm.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the fees earned, the farm rewards and the pool's volume, since a $7M TVL chain can go quiet and a dead pool earns nothing while still carrying impermanent loss.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the pool's 7-day volume falls near zero for two weeks running, unstake the LP tokens, withdraw both sides and move the funds to a larger-chain AMM.", cost: "exit gas only", time: "10 minutes" },
  ],
  'syntropia': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Syntropia runs its delta-neutral stablecoin strategies.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Syntropia plans a $SIA governance token and an oSIA reward token distributed at TGE, with about half of $SIA supply earmarked for liquidity providers, but no TGE date has been announced.", cost: "nothing to check", time: "20 minutes" },
    { text: "Read the SIA page in Syntropia's docs before depositing, and note that the homepage showed 0.00 percent APYs at the time of checking, so confirm the live rate in the app first.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the senior synUSD+ tranche, the lowest-risk of the three tranches, and keep the receipt token; the mezzanine synUSD and junior synUSDx tranches pay more only by absorbing losses first.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the tranche APY, the synUSD peg and any SIA or oSIA announcement, since the token case rests entirely on a TGE that has no date.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 45 days so the position spans more than one rewards cycle, and keep the position small because DefiLlama lists no audits for Syntropia.", cost: "the $50 stays in the tranche", time: "45 days" },
    { text: "Rotation rule: if the senior tranche APY stays at zero, or if the protocol stops publishing TGE updates, withdraw and move the $50 to a delta-neutral vault with a live, audited rate.", cost: "exit gas only", time: "10 minutes" },
  ],
  'exponent-strategy-vaults': [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where Exponent Finance runs its strategy vaults.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Exponent has announced no token, no TGE and no airdrop as of November 2026, so farm for the vault yield and the live campaigns in its Rewards Hub, not for a promised token.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.exponent.finance, read the Rewards Hub for the live campaigns, and check the lead vault onycSOL, run by RockawayX with pre-deposits from November 2026, a $10M cap and a 7 to 8 percent target APY in SOL.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the onycSOL vault, which also pays about $20k a month in SOL incentives plus 4x OnRe Points, and keep the vault receipt token.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "For a second route, check the Solstice Fixed Yield Looping vault by Allez or the OnRe Growth vault by Loopscale, and compare their target APYs and risks before splitting the deposit.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY, the SOL incentives paid and any new Rewards Hub campaign, since the v2 launch campaign that ran in mid-2026 has already ended.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: onycSOL borrows stablecoins against liquid staking tokens, so a sharp SOL drop can push it toward liquidation; if SOL falls hard, exit the looping vault first and hold plain staked SOL.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bulk': [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where BULK runs its perpetuals exchange with up to 40x leverage.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "BULK pays AURA points at 1M a week, with a reported 30 percent community allocation confirmed by a co-founder and full unlock at TGE, but there is no TGE date, no conversion rate and no snapshot announced.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open the BULK app from the link on its DefiLlama protocol page and check whether mainnet access is still invite-only, since mainnet opened invite-only on 5 September 2026.", cost: "no fee to check", time: "15 minutes" },
    { text: "Trade a small hedged position with the $50 as margin, keeping leverage low, because trading volume is what earns AURA now that the pre-deposit phase has ended.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the BULKmas campaign, a $100k USDC pool running to 25 December 2026, and the Season 1 trading league, whose playoffs carry a $50k prize, and log any rewards you qualify for.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Each week record your AURA balance, your trading volume and your profit and loss, and never trade just to farm points: at 40x leverage a bad fill wipes out months of points value.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if no TGE date, conversion rate or snapshot appears by the end of the BULKmas campaign, treat AURA as worthless, close the positions and move the margin to a perp DEX with live fee rebates.", cost: "exit gas only", time: "10 minutes" },
  ],
  'byreal': [
    { text: "Check the eligibility terms first: Byreal excludes users in the US, Singapore and China, so if you are in an excluded region, stop here and do not farm this protocol.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where the Bybit-incubated Byreal DEX runs its RFQ and concentrated-liquidity markets.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Byreal has no token and no confirmed airdrop as of Dec 2026, and its xPoints for eligible xStocks activity come with no official statement that they convert to a Byreal token.", cost: "nothing to check", time: "15 minutes" },
    { text: "Provide the $50 as liquidity to one Byreal CLMM pool and keep the LP position, checking the pool's fee tier and volume first, since trading fees are the only confirmed return.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the Real Farmer LP referral rewards in the app and register a referral link if you already use Byreal, since referral rewards are live while any token is not.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the pool fees earned, your xPoints if you traded tokenized stocks, and any Byreal announcement about a token, since the launchpad and perps added in late 2026 may change the rewards.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if Byreal announces a token with a snapshot, keep the LP position open through it; if no token news arrives and the pool's volume dries up, withdraw and move to a larger Solana DEX.", cost: "exit gas only", time: "10 minutes" },
  ],
  'katana-dex': [
    { text: "Use a fresh Ronin Wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little RON for gas on Ronin, where Sky Mavis runs the Katana DEX.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Katana has no token of its own: KAT belongs to the Katana L2 built on Polygon technology, a different project, so do not buy KAT expecting Katana DEX rewards.", cost: "nothing to check", time: "10 minutes" },
    { text: "Open the Liquidity page at app.roninchain.com, connect the Ronin Wallet, and pick a V2 pool such as RON/USDC, which charges a flat 0.3 percent swap fee with 0.25 percent going to liquidity providers.", cost: "no fee to check", time: "15 minutes" },
    { text: "Provide the $50 as liquidity to the V2 pool and keep the LP tokens, since V2 spreads your deposit across every price and needs no range management.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Check the Farms section in the app for any live RON farm for your pool, but do not assume rewards exist: Ronin's docs listed no current farm programs as of October 2026.", cost: "no fee to check", time: "10 minutes" },
    { text: "For a second route, try a V3 pool with a 0.3 percent fee tier and a tight price range around the current price, and collect fees only while the price stays inside your range.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Rotation rule: RON staking is no longer available since Ronin became an Ethereum L2 in May 2026, so if the pool's volume falls and no farm is live, withdraw and move the funds to a DEX with active incentives.", cost: "exit gas only", time: "10 minutes" },
  ],
  'abstract': [
    { text: "Do not deposit anything new: Igloo posted on 6 October 2026 that Abstract is winding down, publicly ruled out a token, and the chain shuts down on 15 December 2026, so this plan is an exit plan only.", cost: "nothing to check", time: "10 minutes" },
    { text: "Open the Abstract portal at abs.xyz with the wallet that holds your funds and list every position: XP points, Global Wallet balances, and any assets still in Abstract apps.", cost: "no fee to check", time: "20 minutes" },
    { text: "Bridge your assets out through the official Abstract bridge immediately, starting with the largest balance, and confirm each transfer lands on the destination chain before moving the next one.", cost: "about $2 of gas per transfer", time: "30 minutes" },
    { text: "Withdraw any funds still locked in Abstract apps, such as liquidity or staking positions, and accept the exit terms even if they are worse than the deposit terms, since the chain is closing.", cost: "about $2 of gas per withdrawal", time: "30 minutes" },
    { text: "Check whether any XP points balance converts to anything before the shutdown: XP accrued weekly with multipliers up to 250 percent and PENGU-holder tiers, but no token was ever confirmed.", cost: "no fee to check", time: "15 minutes" },
    { text: "Screenshot every balance, transaction hash and confirmation before 15 December 2026, since the chain, its explorer and its support pages may go dark after the shutdown date.", cost: "nothing to check", time: "15 minutes" },
    { text: "Final check: after the last transfer confirms, verify the destination wallet holds the full amount, revoke any Abstract app approvals, and close the position for good.", cost: "about $2 of gas", time: "10 minutes" },
  ],
  'turboflow-perps': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus a little gas for BNB Chain, where TurboFlow runs its perpetuals exchange alongside Solana.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "TurboFlow points are live for trading, referrals and campaigns, but the program states the points are not cash, not tokens and not a guaranteed future benefit, and no token or TGE has been confirmed.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the TurboFlow app at tf.xyz, read the points rules, and note that retroactive points become claimable only once your effective volume crosses $10,000 USDT, and they expire one month after launch.", cost: "no fee to check", time: "20 minutes" },
    { text: "Trade one small hedged position with the $50 as margin, keeping leverage low even though the exchange offers up to 1000x, since Turbo Perps take a dynamic share of your profit and a big loss wipes out the points case.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Register a referral link in the app if you trade regularly, since referrals are one of the three live points sources alongside trading and campaigns.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record your points balance, your trading volume toward the $10,000 threshold and your profit and loss, and check for any token announcement from the team, which raised a $6M seed round led by Pantera in June 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a third-party listing claims a 10 percent community allocation and an $80M estimated FDV, but that is unverified, so if no official token plan appears, close the positions and move the margin to a perp DEX with live rebates.", cost: "exit gas only", time: "10 minutes" },
  ],
  'exponent-risk-tranching': [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where Exponent Finance runs its risk-tranching markets.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "This is the same protocol as Exponent Strategy Vaults, so there is no separate Exponent token: the farm here is the tranche yield, not a second airdrop.", cost: "nothing to check", time: "10 minutes" },
    { text: "Read the risk-tranching post on Exponent's blog, then open the ONyc market: the senior srONyc tranche offers about 20 percent minimum principal protection with a 6.4 percent target APY, while the junior jrONyc tranche targets 27.5 percent and absorbs losses first.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the senior srONyc tranche and keep the receipt token, since the senior position is protected by the junior capital below it.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "For a second route, check the live nOPAL, AUTO and eHYUSD tranche markets and compare their caps and target APYs, noting the ONyc market opened with a $2.5M initial cap.", cost: "no fee to check", time: "15 minutes" },
    { text: "Check Kamino's isolated USDC market, which accepts srONyc as collateral, if you want to borrow against the senior tranche, but keep the loan small so a price move cannot liquidate it.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: if the junior tranche starts taking losses, the senior cushion shrinks with it, so watch the market's loss reports weekly and exit the senior tranche if its protection buffer falls below 10 percent.", cost: "exit gas only", time: "10 minutes" },
  ],
  'nemo-trading': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where NEMO Trading runs its managed vaults on Upshift.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "NEMO has no token and no points program: it is a managed vault, not a protocol, and its NEMO USDC Prime vault is an ERC-4626 vault on Ethereum whose share token is nUSDC.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Upshift app, find the NEMO USDC Prime vault, and read its allocation before depositing: about 51 percent of NAV sat on the Derive options venue in October 2026, with the rest spread across Hyperliquid, Aave V3 and Morpho.", cost: "no fee to check", time: "30 minutes" },
    { text: "Deposit the $50 into the NEMO USDC Prime vault and keep the nUSDC shares, noting the advertised 26 to 30 percent net yearly return is real share-price growth over a track record of only about four months.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Note the exit terms before you need them: withdrawals can take up to 31 days, the vault has a $15M cap that was about 90 percent full in October 2026, and about 37 percent of its capital is another NEMO vault holding its receipts.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault NAV, the allocation to Derive and any change in the cap, since a single-venue concentration is the main risk in a market-neutral strategy.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the curated-vault niche is still recovering trust after the Stream Finance xUSD collapse of November 2025, so if NEMO's allocation to one venue rises above 60 percent, request a withdrawal and move to a more diversified vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'syncswap': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for zkSync Era, SyncSwap's home chain, where its main pools live.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "SYNC is confirmed to launch with a 100M total supply and 100 percent of the airdrop allocation going to the community with no VCs, but there is still no TGE date or token contract as of December 2026.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open syncswap.xyz, connect the wallet on zkSync Era, and swap a small test amount first to confirm the route and the fee you actually pay.", cost: "about $5 of the test swap", time: "15 minutes" },
    { text: "Provide the $50 as liquidity to one SyncSwap pool on zkSync Era, such as USDC against ETH, and keep the LP tokens, since trading and liquidity provision are the activities the airdrop is expected to reward.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a second route, repeat a small swap or LP position on Linea, Scroll or Sophon, the other chains SyncSwap supports, so your activity is not confined to one chain.", cost: "$50 split across chains and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your LP fees, your swap volume and any SYNC announcement, since the TGE was once hinted around January 2025 and has slipped ever since.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if SYNC launches, claim only from the contract address SyncSwap itself publishes; if no TGE appears, keep the LP position only while its fees beat a larger zkSync DEX.", cost: "exit gas only", time: "10 minutes" },
  ],
  'hakutora': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus about $1 of ETH for gas on Ethereum mainnet, where Hakutora curates its Morpho vaults.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Hakutora has no token and no points program: it is a Morpho risk curator that launched publicly on 1 February 2025 and claims to have grown from zero to $36M, so farm only for the lending yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Morpho app and find the Hakutora USDT vault on Ethereum, which charges a 15 percent performance fee and paid about a 2.54 percent net rate at the time of checking, with about $5.17M in deposits.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDT into the Hakutora USDT vault and keep the vault shares, since the USDT vault is the public one; the USDC vault is whitelisted and may not accept your deposit.", cost: "$50 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Check Merkl each week for live MORPHO rewards on Hakutora vaults, and claim only the rewards Merkl itself lists for your vault.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Each week record the vault share price, the net APY and the withdrawable liquidity, since Morpho vaults lend out most of their cash and exits wait on borrowers repaying.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the USDT vault's net rate falls below plain Aave USDT for a month, or if the curator adds a market whose collateral you cannot verify, withdraw and move to a larger curator's vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'monolith-market': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Monolith Market runs its permissionless stablecoin factory.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Monolith Market has no token and no points program: it is a factory where anyone deploys their own crypto-backed stablecoin, with a CoinDAO governance layer per stablecoin, so farm only for the yield on its pools.", cost: "nothing to check", time: "15 minutes" },
    { text: "Read docs.monolith.market first and note the dual-debt design: a free 0 percent redeemable debt option sits beside a paid variable-rate debt option, and the choice changes what your position costs.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into Monolith's live yield pool, which paid about 8.5 percent APY at the time of checking, and keep the receipt token.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Each week record the pool APY, the stablecoin's peg and the collateral behind it, since the protocol's TVL is only about $10.4M and its audits by Electisec and ChainSecurity are private, not public.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 45 days so the position spans more than one rate cycle, and keep the position small because a factory protocol's risk sits in each individual stablecoin, not in one shared pool.", cost: "the $50 stays in the pool", time: "45 days" },
    { text: "Rotation rule: if the stablecoin you hold depegs by more than 1 percent, or if the pool's APY falls below plain Aave USDC, exit at once and move the funds to a larger stablecoin vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  't3tris-finance': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Arbitrum, where t3tris Finance runs its permissionless ERC-4626 vault infrastructure.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "t3tris has no token: it is zero-fee vault infrastructure that can switch to async ERC-7540 redemptions, audited by Cyfrin through the Arbitrum Audit Program, with V1 live since July 2026.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open t3tris.finance, read the docs, and find the lead vault GAMIUSDC, about $5.99M in deposits, run by the curator Gami.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDC into the GAMIUSDC vault and keep the vault shares, noting that about 96.7 percent of t3tris TVL sits in just two lead curators, Gami and Ellen Capital.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "For a second route, check the Ellen Capital vault on the same app and compare its allocation and rate before splitting any further deposit.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the withdrawable liquidity, since a zero-fee vault still lends into markets that can lock up cash.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if either lead curator's vault loses a large share of deposits, or if the concentration rises further, withdraw and move to a vault with a more diversified curator set.", cost: "exit gas only", time: "10 minutes" },
  ],
  'hertzflow': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus about $2 of gas for BNB Chain, where HertzFlow runs its perpetuals exchange with up to 200x leverage.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "HertzFlow's Merits Season 3 runs from 19 October to 14 December 2026, covering trading, liquidity, referrals and swaps in epoch cycles, so check the season status first: it is nearly over.", cost: "nothing to check", time: "10 minutes" },
    { text: "HertzFlow has announced no token, no TGE and no airdrop, and the only stated use for Merits is a Merits Shop that was empty as of 10 November 2026, so treat Merits as speculative.", cost: "nothing to check", time: "10 minutes" },
    { text: "If Season 3 is still live, trade one small hedged position with the $50 as margin on hertzflow.xyz, keeping leverage low, since Merits accrue on trading activity.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the Season 1 Genesis Vault, which ended on 23 November 2026, and do not deposit into it, since that vault's season has already closed.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record your Merits balance, your trading volume and your profit and loss, and watch the TVL, which collapsed from a $7.42M all-time high on 5 September 2026 to about $0.59M on 6 December 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the terms cap HertzFlow's liability at $100 and the TVL collapse signals the market has left, so if Season 3 ends with no Season 4 or token news, close the positions and leave.", cost: "exit gas only", time: "10 minutes" },
  ],
  'yieldfi': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where YieldFi issues its yUSD stablecoin.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "YieldFi runs YieldCrumbs points that convert to a governance token at TGE, and one airdrop tracker calls the airdrop confirmed, but no allocation details or TGE date have been published.", cost: "nothing to check", time: "15 minutes" },
    { text: "Mint yUSD with the $50 of USDC on YieldFi's app, accepting USDC, USDT, USR or wstUSR as deposit assets, and keep the yUSD, since holding it earns the base crumbs rate.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a boost of up to 2.5x crumbs, deposit the yUSD into a Spectra or Royco pool, or check the live vyUSD position on Katana, which paid up to 16 percent APY plus 5x YieldFi Points.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Register a referral link in the app if you use YieldFi regularly, since referrals pay 10 percent of your invitees' crumbs.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record your crumbs balance, the yUSD peg, which traded near $0.998 with about a $10.8M market cap, and the APY on each boosted route you hold.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if yUSD depegs by more than 1 percent, or if no TGE details appear while the crumbs keep accruing, redeem the yUSD back to USDC and move to a stablecoin vault with a published token plan.", cost: "exit gas only", time: "10 minutes" },
  ],
  '9summits': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where 9Summits curates its Lagoon vaults.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "9Summits has no token and no points program: it is an on-chain risk curator whose flagship Lagoon vaults cover cbBTC, ETH, USDC and EURC, so farm only for the vault yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Lagoon app, find the 9Summits EURC vault, which charges a 0 percent management fee and a 0 percent performance fee, and read its allocation before depositing.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the EURC vault, or the USDC vault if you prefer dollars, and keep the vault shares; the other vaults charge a 20 percent performance fee with a 0 percent management fee.", cost: "$50 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Check the Morpho Piku Ecosystem USDC vault as a second route, but read its collateral first: it paid about 25 percent APY at the December check, with about 86 percent of that coming from emissions and collateral including USDTRY carry-trade tokens.", cost: "no fee to check", time: "20 minutes" },
    { text: "Each week record the vault share price, the APY and how much of it is emissions versus borrower interest, since an emissions-driven rate can fall fast when the rewards stop.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: 9Summits publishes no audits for itself, so if a vault's collateral includes a token you cannot price, or if its APY is mostly emissions, withdraw and move to a curator with published audits.", cost: "exit gas only", time: "10 minutes" },
  ],
  'icarus-cl': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for the RISE chain, where Icarus CL runs its concentrated-liquidity hub.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Do not confuse Icarus with RISEx: RISEx is a separate perpetuals DEX on RISE with its own RISE Points Season 1 Ignite program, while Icarus CL has no verified token or points program of its own.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Icarus app from the link on its DefiLlama protocol page, since no app URL was confirmed in the sources checked, and verify the domain matches the DefiLlama listing before connecting a wallet.", cost: "no fee to check", time: "15 minutes" },
    { text: "Provide the $50 as concentrated liquidity to one Icarus CLMM pool, picking a fee tier and a price range around the current price, and keep the position token.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check whether the pool pays any vote-lock governance rewards, since Icarus describes vote-lock governance in its design, but do not assume rewards exist until the app shows them.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the fees earned, whether the price stayed inside your range, and the pool's volume, since a $8M TVL chain hub can go quiet and an out-of-range position earns nothing.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the RISE chain's activity falls, or if the Icarus app cannot be verified from an official source, withdraw the liquidity and move the funds to a larger-chain CLMM.", cost: "exit gas only", time: "10 minutes" },
  ],
  'strato-cdp': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of ETH plus about $1 of gas on Ethereum mainnet, where STRATO runs its CDP on its own Strato chain infrastructure.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "STRATO's native token TGE is expected in Q4 2026 with a 100M maximum supply and a 55.2 percent community allocation, so the launch window is imminent as of December 2026.", cost: "nothing to check", time: "10 minutes" },
    { text: "Read the token page on strato.nexus before depositing: the current ERC-20 STRATO is non-transferable and redeemable 1:1 for the native $STRATO at TGE, so understand the redemption terms first.", cost: "no fee to check", time: "20 minutes" },
    { text: "Open app.strato.nexus, deposit the $50 of ETH as collateral and mint USDST up to an 80 percent loan-to-value, paying about a 2 percent stability fee plus a flat 0.01 USDST per transaction.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Hold the minted USDST, which trades with about a $4.88M market cap, and keep the collateral ratio well above the liquidation line, since BTC, ETH, LSTs and tokenized gold and silver are all accepted as collateral.", cost: "the $50 stays as collateral", time: "10 minutes" },
    { text: "Each week record the USDST peg, your collateral ratio and any STRATO TGE announcement, since the mainnet launched on 31 October 2025 and the team, BlockApps, has built on Ethereum since 2014.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the TGE slips past Q4 2026 with no new date, or if USDST depegs by more than 1 percent, repay the loan, reclaim the collateral and move to a CDP with a live token.", cost: "exit gas only", time: "10 minutes" },
  ],
  'fluxion-network': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Mantle, where Fluxion runs its DEX for tokenized stocks and ETFs.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Fluxion Points are live, with 1M extra points announced in July 2026 for xStocks activity, and eligible trading also earns xPoints, xStocks' own on-chain rewards, at the same time.", cost: "nothing to check", time: "15 minutes" },
    { text: "Fluxion has announced no token of its own, so farm for the dual points and the trading fees, not for a Fluxion token launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Fluxion app from the link on its DefiLlama protocol page, since no app URL was confirmed in the sources checked, and verify the domain matches before connecting a wallet.", cost: "no fee to check", time: "15 minutes" },
    { text: "Trade a small amount of a tokenized stock such as ANTx, the Anthropic token that listed on Mantle on 19 November 2026, through Fluxion's Atomic RFQ, which executes at firm quotes anchored to the live market price.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Provide the remaining $50 as liquidity to an ANTx, SPCXx, BSPx, JMKEx or USPXx pool on Fluxion's AMM and keep the LP tokens, since liquidity provision earns both Fluxion Points and xPoints.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Rotation rule: tokenized equities carry issuer and custody risk behind the token, so if any xStocks token halts redemptions or depegs from its underlying share, exit the pool and hold plain USDC.", cost: "exit gas only", time: "10 minutes" },
  ],
  'superearn': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus about $2 of gas for the Kaia chain, where SuperEarn runs its EarnUSDT vaults.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Read docs.superearn.io first: depositing Kaia USDT goes through the SuperEarnRouter into a CooldownVault and then the Super Vault, and you receive yield-bearing EarnUSDT in return.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDT on Kaia through SuperEarn's app and keep the EarnUSDT receipt, noting the strategies behind it are Morpho Gauntlet vaults, Pendle principal tokens and Yield8 RWA from Kaia Investment Partners.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "SuperEarn charges a 0 percent protocol management fee and a 0 percent performance fee, so check the vault's net APY in the app and record it before you judge the return.", cost: "no fee to check", time: "10 minutes" },
    { text: "A points or membership program is described in snippets but its details are unconfirmed, and the planned S-Bill staking is not live, so do not count on points until the app itself shows them.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the EarnUSDT exchange rate, the APY and the withdrawal cooldown, since withdrawal is a two-step process with a cooldown that typically runs under 24 hours.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the withdrawal cooldown stretches past a day, or if the vault's APY falls below plain Kaia USDT lending, request the withdrawal, wait out the cooldown and move the funds.", cost: "exit gas only", time: "10 minutes" },
  ],
  'stellar-amm': [
    { text: "There is no new token to launch here: XLM already trades and has done so since 2014, so this plan farms the Stellar AMM's liquidity fees and the Aquarius rewards instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh Stellar wallet holding only farm funds, keep the seed offline, and fund it with $50 split between XLM and USDC plus a little XLM for Stellar's tiny transaction fees.", cost: "$50 of capital and about $2 of fees", time: "10 minutes" },
    { text: "Provide the $50 as liquidity to a Stellar native AMM pool, such as XLM against USDC, built on the CAP-38 protocol pools, and keep the pool shares.", cost: "$50 of capital and about $2 of fees", time: "20 minutes" },
    { text: "For a second route, check the Aquarius Soroban AMM pools on Stellar, which pay AQUA emissions on top of trading fees, since AQUA is Aquarius's live governance and incentive token.", cost: "no fee to check", time: "20 minutes" },
    { text: "Each week record the pool fees earned, any AQUA rewards and the XLM price, since the AMM itself runs no points program and the return is fees plus emissions only.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the fees accumulate past the cost of entering and exiting, and keep the position small because Stellar AMM pools are thin compared with EVM DEXes.", cost: "the $50 stays in the pool", time: "30 days" },
    { text: "Rotation rule: if the pool's volume falls near zero, or if AQUA emissions stop, withdraw both sides of the pool and move the funds to a larger-chain AMM with live incentives.", cost: "exit gas only", time: "10 minutes" },
  ],
  'kava-mint': [
    { text: "Do not try to mint new USDX: Kava governance zeroed the CDP debt limits, ending new issuance, so this plan only manages an existing position or farms Kava Lend instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "KAVA already trades since its 2019 Binance Launchpad IEO, and HARD and SWP also trade, so there is no Kava Mint token to launch and no points program to farm.", cost: "nothing to check", time: "10 minutes" },
    { text: "If you already hold a Kava CDP, open app.kava.io, check the collateral ratio and the debt, and top up collateral or repay debt before the position risks liquidation.", cost: "about $2 of gas to adjust", time: "20 minutes" },
    { text: "If you hold no CDP, skip minting entirely and do NOT deposit into Kava Lend: on 2026-11-14 its idle BUSD market was drained of about 55M KAVA, with no official fix announced, so wait for a published fix and all-clear first.", cost: "no fee to check", time: "20 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and do not fund any new Kava Lend deposit; keep only a little KAVA for gas in case you need to exit an existing position.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Each week record the CDP collateral ratio and watch for Kava's official incident report and fix for the 2026-11-14 Kava Lend exploit, since USDX supply is now frozen and the value left is in managing the old position, not opening a new one.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if your CDP's collateral ratio falls toward liquidation, repay debt at once; if you still hold funds in Kava Lend, withdraw them now and move them to a live lending market.", cost: "exit gas only", time: "10 minutes" },
  ],
  'bima-cdp': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of wBTC plus about $1 of ETH for gas on Ethereum mainnet, where BIMA runs its Bitcoin-backed stablecoin system.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "BIMA has no governance token: USBD is a Liquity-style Bitcoin-backed stablecoin with a 150 percent minimum collateral ratio, a Stability Pool and a peg stability module.", cost: "nothing to check", time: "15 minutes" },
    { text: "Read the BIMA app first, since its homepage has pivoted to collar loans: deposit BTC, wBTC, cbBTC or wBNB, borrow USDC at 0 percent cash interest, and pay instead with the upside above the call strike, with no margin calls at about 50 percent LTV.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of wBTC and borrow about $25 of USDC through a collar loan, keeping the loan small so the upside you give up stays limited if BTC rallies.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a second route, check the sUSBD staked vaults, which advertise APYs of 15 percent and above, but treat the advertised rate as a ceiling, not a guarantee, and read the vault terms first.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the USBD peg, your collar loan's strike and expiry, and any sUSBD yield paid, since BIMA raised a $2.25M seed round led by Portal Ventures in July 2024 and went live on mainnet in April 2025.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a collar loan caps your upside by design, so if BTC rallies hard and the loan's cost in lost upside exceeds the USDC you borrowed, repay the loan and reclaim the collateral.", cost: "exit gas only", time: "10 minutes" },
  ],
  'snuggle': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Base, where Snuggle runs its automated concentrated-liquidity manager.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Snuggle has no token and no points program: it is a liquidity manager for Uniswap V3, Aerodrome, PancakeSwap, SushiSwap V3 and Camelot V3 on Base, Robinhood Chain and Arbitrum.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open snuggle.fi, read the docs, and pick one of its 58-plus pools, checking the pool's volume and fee tier first, since Snuggle repositions your range automatically at the price boundary with zero-swap repositioning.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the chosen Snuggle pool and keep the position token, noting Snuggle charges a 15 percent performance fee on earnings only and nothing on principal.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the gauge staking option in the app, since some Snuggle pools let you stake the position for extra gauge rewards on top of trading fees and auto-compounding.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the fees earned, the auto-compounded balance and whether the position stayed in range, since a concentrated position earns nothing while the price sits outside its range.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: Snuggle's TVL is about $8.38M with $956k in 30-day fees, so if your pool's volume collapses, withdraw and move the funds to a manager pool with live volume.", cost: "exit gas only", time: "10 minutes" },
  ],
  'qearn': [
    { text: "There is no separate Qearn token to launch: QUBIC already trades as the native coin of the Qubic L1, with a 200T maximum supply and about 148T in circulation.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh Qubic wallet holding only farm funds, keep the seed offline, and fund it with at least 10M QUBIC, the minimum lock, plus a little for Qubic fees.", cost: "at least 10M QUBIC and about $2 of fees", time: "10 minutes" },
    { text: "Open qearn.org, read the lock terms, and lock the QUBIC for up to 52 weeks, noting rewards start from epoch 4 and you share in a 100B QUBIC weekly emission pool.", cost: "at least 10M QUBIC and about $2 of fees", time: "20 minutes" },
    { text: "Keep the lock below the 1T per-user maximum and record the epoch, the lock length and the expected weekly share before you confirm, since the lock is the whole position.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the QUBIC earned, the QUBIC price and the QEarn TVL, which fell from a $78.2M high to about $8.25M to $9.6M, so you can see whether the program is shrinking.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the early-unlock penalties before you need them: part of an early unlock is burned and part is redistributed to other lockers, so only lock funds you can leave for the full term.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if QUBIC's price falls faster than the emissions pay, or if the weekly emission pool shrinks again, let the lock run to term rather than paying the early-exit penalty, then move the funds.", cost: "exit fees only", time: "10 minutes" },
  ],
  'set-protocol': [
    { text: "Do not deposit anything new: Set Labs announced that neither Set Protocol V2 nor the TokenSets interface will continue under development, and no Set token ever launched.", cost: "nothing to check", time: "10 minutes" },
    { text: "List any legacy Set tokens you still hold, such as DPI, MVI or ETH2x-FLI, and check each one's current composition and redemption terms, since about $7M to $12M of legacy Sets still exist on Ethereum.", cost: "no fee to check", time: "30 minutes" },
    { text: "Use a fresh wallet holding only farm funds for any exit transaction, keep the seed offline, and fund it with about $1 of ETH for gas on Ethereum mainnet.", cost: "about $1 of gas", time: "10 minutes" },
    { text: "Redeem each legacy Set through its own contract or sell it on a secondary market, comparing the redemption value with the market price first, since thin Sets can trade below their net asset value.", cost: "about $1 of gas per exit", time: "30 minutes" },
    { text: "Check the Set's rebalancing status before you sell, since a Set that stopped rebalancing may hold stale weights that no longer match its index.", cost: "no fee to check", time: "15 minutes" },
    { text: "Screenshot every holding, redemption quote and transaction hash, since the original team's front end is gone and there is no support channel to recover a failed exit.", cost: "nothing to check", time: "10 minutes" },
    { text: "Final check: after the last redemption confirms, verify the destination wallet holds the full proceeds, revoke any Set Protocol approvals, and close the position for good.", cost: "about $1 of gas", time: "10 minutes" },
  ],
  'defa-by-invoicemate': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Stellar, where InvoiceMate runs its receivables and PayFi RWA products.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "InvoiceMate has no token listed: its products are LIFT, advertised at 8 to 10 percent APY on 7 to 30 day cycles, and STREAM, advertised at 14 to 18 percent APY on 30 to 90 day cycles, neither guaranteed.", cost: "nothing to check", time: "15 minutes" },
    { text: "Check whether the mainnet is open to you before depositing, since it is described as private, and read the terms on invoicemate.net for who holds custody and what legal claim backs each receivable.", cost: "no fee to check", time: "30 minutes" },
    { text: "If access is open, deposit the $50 into a LIFT cycle, the shorter of the two products, and keep the receipt, since a 7 to 30 day cycle lets you test the payout before committing longer.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the cycle start and end dates, the payout received and the TVL, which stood at $12.34M and rose 71.6 percent in 7 days at the November check.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the gaps before you add funds: the audit is marked Coming Soon, no fee schedule is published, and the custody and legal claim behind the receivables are unclear.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if a LIFT cycle misses its payout date, or if the audit never appears, withdraw at the end of the current cycle and do not roll into STREAM.", cost: "exit gas only", time: "10 minutes" },
  ],
  'syntetika': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of cbBTC plus about $2 of gas for Base, where Syntetika runs its hBTC vault token.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Syntetika has no confirmed token: one directory mentions a $SYNT token, but that is unconfirmed, so farm for the vault yield and the live Merkl rewards, not for a SYNT launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Open syntetika.io, read the vault terms, and note the structure: deposits opened on 10 August 2026, you deposit cbBTC through a queued subscription, and hBTC is minted at the attested net asset value.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of cbBTC into the hBTC vault and keep the hBTC receipt, noting the fees are 1.5 percent management and 15 percent performance.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check Merkl for the live campaign, which pays hBTC rewards of up to 10 percent APR on top of the strategy yield, and claim only the rewards Merkl itself lists.", cost: "no fee to check", time: "10 minutes" },
    { text: "Note the exit terms before you need them: redemptions take about 5 business days after the next NAV strike, so do not deposit funds you may need this week.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the capital goes off-chain to SYNT Ltd in the BVI and into Hilbert's V100 Offshore Fund, custodied by Copper with attested NAV, so if the NAV attestations stop or the Merkl rewards end, request a redemption and move to an on-chain BTC vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'temple': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Canton, where Temple runs the largest spot order-book DEX on the chain.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Temple has no token and no retail points program: its May 2026 leaderboard distributes Canton Coin to institutional market makers by settlement volume, and a TL token listed on CantonCap is an unrelated micro-cap token, so do not buy it expecting Temple rewards.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Temple app from the link on its DefiLlama protocol page and verify the domain matches before connecting a wallet, since Temple is the venue behind 69 percent of Canton spot volume.", cost: "no fee to check", time: "15 minutes" },
    { text: "Trade a small amount on Temple's order book first, noting the fees are 1.25 basis points for makers and 2.5 basis points for takers as of September 2026.", cost: "about $5 of the test trade", time: "15 minutes" },
    { text: "Place a maker limit order with the $50 to earn the lower maker fee, and keep the order near the top of the book so it fills while still capturing the spread.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record your filled volume, the fees paid and any Temple announcement, since the team raised $5M in October 2025 from Paper Ventures, YZi Labs, CMT Digital, GSR and Selini, and a token could follow.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if Temple's share of Canton spot volume falls well below its 69 percent level, or if 30-day volume drops far under its $504M level, move trading to a larger venue.", cost: "exit gas only", time: "10 minutes" },
  ],
  'vault-street': [
    { text: "RESOLV already trades at about $0.011 with about a $6M market cap, so there is no Vault Street token to launch: this plan farms the yield on its primeUSD and CARRY products instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "Know the history first: Vault Street is the Resolv pivot after the 22 March 2026 USR hack, when about 80M unbacked USR was minted, USR fell to about $0.025 on Curve within 17 minutes and at least 11,400 ETH, about $24M, was stolen.", cost: "nothing to check", time: "15 minutes" },
    { text: "Check your eligibility before depositing: primeUSD is permissioned and KYC and whitelist only, with its NAV set daily at 12:00 UTC from T-bills, investment-grade funds and leverage; the 10.37% native yield figure could not be verified in public sources, so confirm the live yield with Resolv first.", cost: "no fee to check", time: "20 minutes" },
    { text: "If you are whitelisted, use a fresh wallet holding only farm funds, keep the seed offline, and deposit $50 of USDC into primeUSD, keeping the receipt token.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Check the CARRY product, announced on 8 October 2026: its target APY, leverage and sleeve list could not be verified in public sources, so read its leverage terms in full before using it.", cost: "no fee to check", time: "20 minutes" },
    { text: "Each week record the primeUSD NAV, the yield paid and any new announcement, since the protocol's whole value rests on whether the post-hack pivot holds.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if primeUSD's NAV misses its daily setting, or if CARRY's leverage pushes losses past the target, withdraw at the next NAV window and move to a stablecoin vault with a clean security record.", cost: "exit gas only", time: "10 minutes" },
  ],
  'vesu': [
    { text: "Use a fresh Starknet wallet holding only farm funds, keep the seed offline, and fund it with $50 of tBTC plus a little STRK for gas on Starknet, where Vesu runs its permissionless lending markets.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Vesu has no token listed: reviewers mention a points program and a staking guide in passing, but the details are unconfirmed, so farm for the lending yield and the live STRK incentives, not for a Vesu token.", cost: "nothing to check", time: "15 minutes" },
    { text: "Find the Vesu app from the link on its DefiLlama protocol page, since no app URL was confirmed in the sources checked, and verify the domain matches before connecting a wallet.", cost: "no fee to check", time: "15 minutes" },
    { text: "Supply the $50 of tBTC to a Vesu lending pool and keep the vToken receipt, noting the live incentive pays about a 2 percent targeted APR on tBTC supply through the Starknet BTCFi season, backed by 100M STRK in rewards from Threshold.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the pool's borrow rate and utilization before you supply, since Vesu lets anyone create a market and the terms differ from pool to pool.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the supply APY, the STRK incentives received and the pool's utilization, and note the frontend has had loading problems before, with a lite backup interface as the fallback.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: no audits are listed for Vesu and its fee schedule is unpublished, so if the BTCFi incentives end, or if a pool's utilization spikes and withdrawals stall, exit and move to an audited Starknet lender.", cost: "exit gas only", time: "10 minutes" },
  ],
  'subfrost': [
    { text: "Use a fresh Bitcoin wallet holding only farm funds, keep the seed offline, and fund it with $50 of BTC plus about $1 of Bitcoin network fees, since Subfrost runs its DeFi on the Alkanes protocol on Bitcoin L1.", cost: "$50 of capital and about $1 of fees", time: "10 minutes" },
    { text: "Subfrost runs the Permafrost Preseason, from block 973,200 to block 986,100, about three months from October 2026, where cBTCUSD farms earn points every block that convert to FUEL, the planned governance token, with a 180-day vesting and no announced TGE.", cost: "nothing to check", time: "20 minutes" },
    { text: "Open app.subfrost.io, wrap the $50 of BTC into frBTC at a 1:1 rate with a 0.1 percent wrap fee, and keep the frBTC receipt.", cost: "$50 of capital and about $1 of fees", time: "20 minutes" },
    { text: "Deposit the frBTC into a cBTCUSD farm to start earning points every block, and read the farm's exit fee first: closing a vault costs 5 percent, with 4 percent going to stayers and 1 percent to the protocol.", cost: "$50 of capital and about $1 of fees", time: "20 minutes" },
    { text: "Decide on the FIRE bond carefully: posting a bond worth 5 percent of the farm value, which is non-refundable, boosts your points multiplier up to 1.5x, so only post it if you plan to stay for the whole season.", cost: "5 percent of the farm value if you bond", time: "10 minutes" },
    { text: "Each week record your points balance, the farm APY and the block height, since closing a farm early clears its points entirely and the season ends at block 986,100.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the protocol is unaudited end to end, so keep the position small, and if the FUEL conversion terms never appear, unwrap the frBTC back to BTC at the end of the season and leave.", cost: "exit fees only", time: "10 minutes" },
  ],
  'bend': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of WBTC plus about $2 of gas for Berachain, where Bend runs its native lending markets as a Morpho V1 fork.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Bend has no token: BERA and HONEY already trade, and BGT was deprecated on 2026-07-08, so the farm is now the WBERA incentives you earn by borrowing, not a Bend token launch.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Bend app from the link on its DefiLlama protocol page, deposit the $50 of WBTC as collateral, and keep the position open.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Borrow HONEY against the WBTC, keeping the loan well below the liquidation line, since borrowing HONEY is what earns the WBERA incentives from the proof-of-liquidity Reward Vault; verify the live reward token in the app first.", cost: "about $2 of gas to borrow", time: "15 minutes" },
    { text: "Note the asymmetry before you act: supplying HONEY earns interest, but WBTC and WETH deposits earn no interest on their own, so the yield comes only from the borrow side.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the WBERA earned, the HONEY borrow rate and your collateral ratio, and claim the rewards only through the Bend app itself.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the HONEY borrow rate rises above the WBERA incentives value, or if WBERA's price falls hard, repay the HONEY loan and withdraw the WBTC rather than paying to farm.", cost: "exit gas only", time: "10 minutes" },
  ],
  'boros': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Arbitrum, where Pendle runs Boros, its funding-rate derivatives layer launched in August 2025.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "There is no Boros token to launch: 80 percent of Boros fees go to vePENDLE holders, and PENDLE already trades, so the farm is the funding-rate yield itself.", cost: "nothing to check", time: "10 minutes" },
    { text: "Open the Pendle app, find the Boros markets, and read how Yield Units work: each YU tokenizes the funding rate of a perpetual market, letting you trade fixed against floating rates.", cost: "no fee to check", time: "20 minutes" },
    { text: "Buy $50 of Yield Units on the side that matches your view, keeping leverage at or below the 1.4x maximum, and keep the YU tokens as your position.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the funding rate, the YU price and your profit and loss, since Boros did $15M in open interest and $36M in volume in its first 24 hours but its TVL is only about $6.6M.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Check whether Pendle V2's larger pools offer a better fixed rate for the same exposure, since Pendle V2 held about $0.98B on 16 November 2026 against Boros's $6.6M.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: funding rates flip sign, so if the rate turns against your YU position for two weeks running, close the position and move the funds to a plain Pendle fixed-rate pool.", cost: "exit gas only", time: "10 minutes" },
  ],
  'vena-finance': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Fluent, where Vena Finance runs its native money market.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Vena has no token: BLEND is the Fluent chain's own token, which had a public sale in April 2026 and is listed on Coinbase, so do not buy BLEND expecting Vena rewards.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Vena app from the link on its DefiLlama protocol page and read the live rates first, since Vena's supported assets, rates, fee schedule and liquidation rules are not published.", cost: "no fee to check", time: "20 minutes" },
    { text: "Supply the $50 of USDC to the Vena money market and keep the receipt token, noting Vena prices loans with reputation-weighted rates through its Prints system of on-chain and off-chain behavior signals.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the supply APY, the borrow rate and your Prints score if the app shows one, since the reputation weighting is the only thing that sets Vena apart from a plain lender.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one rate cycle, and keep the position small because no audits are listed for Vena and its TVL is only about $5.47M.", cost: "the $50 stays supplied", time: "30 days" },
    { text: "Rotation rule: if Vena never publishes its fee schedule or liquidation rules, or if its APY falls below plain Fluent lending, withdraw and move the funds to a documented money market.", cost: "exit gas only", time: "10 minutes" },
  ],
  'stablehodl': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDT plus about $2 of gas for Polygon, where about 80.7 percent of StableHodl's TVL sits.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "StableHodl has no token of its own: you stake USDT, USDC or HLUSD, the strategy runs funding arbitrage off-chain on centralized exchanges, and rewards are paid in HLUSD, HeLa's native stablecoin.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open stablehodl.com, read the blog terms, and stake the $50 of USDT, keeping the sUSD receipt token, whose contract the project blog lists, and noting the advertised APY of up to 15 percent is a ceiling, not a guarantee.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Do not count on the old Boosted Points: they were tied to the HeLa $HELA TGE airdrop from the 2024 to 2025 era, and no live points program could be verified in the sources checked.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the HLUSD rewards paid, the sUSD exchange rate and the exit terms, since no lock-ins are advertised but the exit terms are unclear.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the gaps before you add funds: no audit is listed, and the team, fees and custody arrangements are unpublished, while the strategy itself runs off-chain where you cannot verify it.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the HLUSD rewards stop, or if a withdrawal takes longer than the terms imply, unstake and move the funds to a stablecoin vault with published audits and on-chain strategies.", cost: "exit gas only", time: "10 minutes" },
  ],
  'btcfi-cdp': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of WBTC plus about $2 of gas for Bifrost Network, where BTCFi CDP mints its BtcUSD stablecoin.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "BTCFi itself has no token: BFC is the Bifrost chain's token and already trades at about $0.0125 with about a $17.3M market cap, so do not buy BFC expecting BTCFi rewards.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the BTCFi app from the link on its DefiLlama protocol page, read the mint terms, and note the fees and collateral ratios are unpublished, so confirm them in the app before you deposit.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of WBTC as collateral and mint BtcUSD against it, keeping the loan well below the liquidation line, since most of the collateral is wrapped BTC such as WBTC, BTCB and cbBTC.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Deploy the minted BtcUSD into the one live yield pool, which paid about 0.7 percent APY at the time of checking, and keep the receipt token.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the BtcUSD peg and the protocol TVL, which fell from a $28.12M all-time high on 14 August 2025 to about $3.56M as of 4 Dec 2026, while BtcUSD's own market cap on Bifrost fell to about $71.6k in December 2026.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the homepage claims a Theori audit but DefiLlama lists none, and BtcUSD's market cap on Bifrost fell 89.8 percent in 7 days, so if the peg slips by more than 1 percent, repay the loan and exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'goonfi': [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where GoonFi runs its Prop AMM.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "GoonFi has announced no token and no points program: GOONFI tokens on pump.fun are unverified, with 16 to 17 holders and a Solflare Danger flag at about $0.0000042 with no liquidity, so do not buy them.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the GoonFi app from the link on its DefiLlama protocol page and verify the domain matches before connecting a wallet, since the protocol did about $1.192B in 30-day DEX volume across 18 active pairs.", cost: "no fee to check", time: "15 minutes" },
    { text: "Provide the $50 as liquidity to the top WSOL against USDC pair and keep the LP tokens, since that pair carries the largest share of GoonFi's volume.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the pool fees earned, the 24-hour volume, which ran near $52M at the time of checking, and the pool's impermanent loss, since a Prop AMM's edge is volume, not incentives.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the security record before you add funds: GoonFi had one security incident on 28 March 2026, costing $254k from a protocol-logic flaw.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the daily volume falls far below its $52M level, or if any new incident is reported, withdraw the liquidity and move the funds to a larger Solana DEX.", cost: "exit gas only", time: "10 minutes" },
  ],
  'tau-labs': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Base, where TAU Labs curates vaults for stablecoins, BTC and ETH.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "TAU Labs has no token and no points program: it is a vault curator and mechanism-design consultancy that also claims DeFi's first Bond ETF built from Pendle principal-token assets.", cost: "nothing to check", time: "15 minutes" },
    { text: "Find the TAU Labs app from the link on its DefiLlama protocol page, since no app URL was confirmed in the sources checked, and verify the domain matches before connecting a wallet.", cost: "no fee to check", time: "15 minutes" },
    { text: "Deposit the $50 into one TAU vault on Base and keep the vault receipt token, reading the vault's strategy description in the app first, since fees, strategy details, team and audits are all unpublished.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the Bond ETF product if the app lists it, since it is built from Pendle PT assets and may carry a fixed maturity, and record the maturity date before you deposit.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY, the share price and the withdrawable liquidity, and keep the position small because nothing about the curator is independently published.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: TAU Labs was listed in December 2025, so if it still publishes no fees, audits or team details after a month, withdraw and move the funds to a curator with published terms.", cost: "exit gas only", time: "10 minutes" },
  ],
  'valantis-sthype-restaking': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of HYPE plus a little gas for HyperEVM, where Valantis runs stHYPE, the first liquid staking token on Hyperliquid.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Valantis Points are live with weekly snapshots: holding stHYPE or wstHYPE, using Valantis pools and integrations, and referrals all count, but no Valantis token or TGE has been announced.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open app.valantis.xyz, stake the $50 of HYPE and mint stHYPE, noting Valantis takes a 10 percent protocol fee on staking rewards, already reflected in the shown APY, with no deposit or withdrawal fee.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Deposit the stHYPE into the Valantis stHYPE Restaking vault on Hyperliquid L1, which paid about 4.92 percent APY at the time of checking and launched on 30 October 2026.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Open the Valantis points dashboard and confirm your wallet is recognized and your activity shows up, since points update with a delay, and screenshot the balance for your own records.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the exit terms before you need them: restaking withdrawals carry a 14-day cooldown, and part of stHYPE sits in a deployer stake account that backs a USDe quote-asset module, adding slashing risk on top of normal validator risk.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if the restaking APY falls below plain stHYPE staking, or if the points program ends with no conversion news, withdraw after the cooldown and hold plain stHYPE instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'sharpbyte-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of AUSD plus about $2 of gas for Monad, where SharpByte Capital curates its largest vaults.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "SharpByte has no token and no points program: it is a crypto-native yield fund that curates vaults on Morpho and Upshift, so farm only for the vault yield and the WMON incentives.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the vault app at monaf.ai, find the SharpByte AUSD Tori Ecosystem vault, and read its terms: it showed a 12.14 percent APY snapshot, split into 9.64 percent native yield and 2.50 percent WMON incentives, at 91.87 percent utilization.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of AUSD into the Tori Ecosystem vault and keep the vault shares, noting the 10 percent performance fee and 0 percent management fee, and that 100 percent of its capital sat in a single strUSD against AUSD market at an 86 percent liquidation threshold.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a second route, check the SharpByte USDC High Yield vault on Monad, which showed an 8.33 percent APY snapshot with 6.53 percent native yield and 1.80 percent WMON incentives against Pendle PT collateral.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault APY, the native-versus-incentive split and the allocation, since the incentive part can change independently of borrower demand.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: a single-market allocation means one collateral break can hit the whole vault, so if strUSD depegs or the vault's utilization stays above 95 percent, withdraw and move to a diversified curator vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'aftermath-aflp': [
    { text: "Use a fresh Sui wallet holding only farm funds, keep the seed offline, and fund it with $50 of SUI plus a little SUI for gas on Sui, where Aftermath Finance runs its fully on-chain exchange.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Aftermath's own docs state there is no token, no tokenomics and no governance program, but there is a points program that began on 8 December 2025 and runs in bi-weekly epochs, with distributions that have included liquid SUI.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open aftermath.finance, find the AMM pools, and provide the $50 as liquidity to one pool to receive afLP-style LP tokens, since liquidity provision is one of the activities the points program rewards.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "For a second route, stake SUI for afSUI, Aftermath's liquid staking token, where you choose the validator yourself and the exchange rate rises each epoch, with a one-epoch unbonding and a 5 percent delayed-unstake fee on rewards earned.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Check the points page in the app each epoch and record your points and any liquid SUI distributed, since the program pays in SUI rather than in a future token.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the Egg NFTs from 2023, which the team hints may carry future benefits, but do not buy one: their utility is undisclosed and they trade on secondary markets at speculative prices.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the team has confirmed a token may launch in future with no timeline or allocation, so if the bi-weekly points stop paying liquid SUI, close the LP position and hold plain afSUI instead.", cost: "exit gas only", time: "10 minutes" },
  ],
  'mezzanine': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where Mezzanine runs its structured tranching vaults.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Mezzanine points are live: the Season 1 pre-deposit ecosystem vault is open, and the first live strategy is the Hastra Optimizer, which loops PRIME and AUTO, yield-bearing assets backed by real-world auto and home-equity loans.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open mezz.finance, read the Hastra Optimizer terms, and deposit the $50 into the senior vault, which has generated between 7.8 and 16 percent APY since launch with a loss buffer, since the junior tranche absorbs losses first.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "For a higher rate, put a small second deposit into the junior vault, which has generated between 18 and 32 percent APY, but keep it small because junior depositors absorb strategy losses first.", cost: "$50 of capital and about $1 of gas", time: "15 minutes" },
    { text: "Note the exit terms before you need them: senior withdrawals take about a week and junior withdrawals up to two weeks per epoch, so do not deposit funds you may need sooner.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record your points balance, the senior and junior APYs and the vault's NAV, since Mezzanine has announced no token and the points have no published conversion.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: if the junior tranche starts taking losses, or if the withdrawal window lengthens, request a withdrawal at the next epoch and move to a tranching vault with a published token plan.", cost: "exit gas only", time: "10 minutes" },
  ],
  'mev-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of wETH plus about $1 of ETH for gas on Ethereum mainnet, where MEV Capital curates its largest Morpho vault.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "MEV Capital has no token and no points program: it is a digital asset management firm that curates Morpho vaults, so farm only for the lending yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Morpho app, find the MEV Capital wETH vault, and read its live size, indexed net rate, performance fee and timelock before depositing, since vault figures move and the published figures could not be verified in the sources checked.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of wETH into the vault and keep the MCWETH shares, noting the vault lends wETH to borrowers who post liquid staking and liquid restaking tokens as collateral from a curator-maintained whitelist.", cost: "$50 of capital and about $1 of gas", time: "15 minutes" },
    { text: "For a second route, check whether MEV Capital runs a USD0 vault on Morpho and what its live net rate is before splitting any deposit, since the USD0 route could not be verified in the sources checked.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the collateral whitelist, since the curator's choice of which LSTs and LRTs to accept defines the vault more than the Morpho plumbing does.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: one MEV Capital-curated Morpho vault took about $650,000 of bad debt when Stream Finance's xUSD collapsed in November 2025, per Tiger Research, so if any collateral token in the whitelist depegs, withdraw at once rather than waiting for the curator.", cost: "exit gas only", time: "10 minutes" },
  ],
  'swan-dao': [
    { text: "SWAN already trades at about $0.34 with a fixed 10M total supply, on Curve's WETH against SWAN pool and on Uniswap, so there is no Swan DAO token to launch: this plan farms the SWAN emissions instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of wstETH plus about $1 of ETH for gas on Ethereum mainnet, where Swan DAO runs its swanUSD stablecoin.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Find the Swan DAO app from the link on its DefiLlama protocol page, deposit the wstETH as collateral and mint swanUSD, choosing the zero-interest loan option or the variable-rate option, since the stablecoin is backed by wstETH with a sUSDS peg stability module.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Stake the minted swanUSD to receive sSwanUSD, the yield-earning form that earns borrower interest, and keep the sSwanUSD receipt.", cost: "about $1 of gas to stake", time: "15 minutes" },
    { text: "Stake the sSwanUSD further to earn SWAN, the governance token, since 5.8M SWAN is allocated to sSwanUSD rewards streamed over four years, with 1,885,000 SWAN in the first year and a declining schedule after that.", cost: "about $1 of gas to stake", time: "15 minutes" },
    { text: "Check the launch airdrop terms: 100,000 SWAN is shared equally among qualifying addresses that hold at least 1,000 sSwanUSD for seven consecutive days, so record your holding start date.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: Swan DAO launched in November 2026 with only about $8.5M in TVL and thin SWAN liquidity, so if swanUSD depegs or the SWAN emissions fall below the gas cost of claiming, repay the loan, unstake and exit.", cost: "exit gas only", time: "10 minutes" },
  ],
  'block-analitica': [
    { text: "Block Analitica has no token and no user-facing product: it is a risk advisory firm established in 2019, the risk team behind the Sky ecosystem, formerly MakerDAO, so there is nothing to deposit into directly.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Base, where Block Analitica curates the Moonwell Flagship USDC vault with B.Protocol.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open the Moonwell app, find the Flagship USDC vault, and read its market list and fee before depositing, since Block Analitica and B.Protocol set the risk parameters and choose the collateral markets.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDC into the Moonwell Flagship USDC vault and keep the mwUSDC shares, which follow the ERC-4626 standard and accrue interest from the underlying Morpho Blue markets.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the markets it lends into, since the curator can change allocations and the yield follows the blue-chip collateral markets it picks.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Check Block Analitica's research on Substack for any parameter change or risk warning on the markets your vault lends into, since its job is monitoring exactly those risks.", cost: "no fee to check", time: "15 minutes a week" },
    { text: "Rotation rule: the firm's own methodology and track record on parameter calls are not detailed publicly, so if the vault adds a collateral market you cannot verify, withdraw and move to a curator with published risk reports.", cost: "exit gas only", time: "10 minutes" },
  ],
  'flying-tulip-ftusd': [
    { text: "FT already trades as a LayerZero omnichain token on Ethereum, Sonic, BSC, Avalanche and Base, with 100 percent of tokens unlocked, so there is no Flying Tulip token to launch: this plan farms the FT rewards instead.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $1 of ETH for gas on Ethereum mainnet, where ftUSD staking paid the highest rate among the live chains.", cost: "$50 of capital and about $1 of gas", time: "10 minutes" },
    { text: "Open flyingtulip.com, mint ftUSD with the $50 of USDC, since Ethereum accepts USDC, USDT, USDe, USDG or crvUSD as mint collateral, and keep the ftUSD.", cost: "$50 of capital and about $1 of gas", time: "20 minutes" },
    { text: "Stake the ftUSD to receive sftUSD, which paid 6.43 percent APY on Ethereum, 10.54 percent on Sonic and 7.85 percent on BNB Smart Chain in the November update, with the yield paid in FT bought back on the open market.", cost: "about $1 of gas to stake", time: "15 minutes" },
    { text: "Check the FT Rewards page at flyingtulip.com/rewards, since eligible activity earns FT Rewards alongside product yield, funded from 20 percent of FT supply and convertible to FT, and record your rewards balance.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "For a second route, deposit USDC into Flying Tulip Lend, which held $19.89M in deposits with $5.02M borrowed, and compare its USDC rate with the sftUSD rate before splitting the deposit.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: the staking yield is paid in FT, so your return rides on FT's price, and the protocol launched in February 2026, so if FT falls faster than the yield pays, unstake the ftUSD and hold plain USDC.", cost: "exit gas only", time: "10 minutes" },
  ],
  'granite': [
    { text: "Use a fresh Stacks wallet holding only farm funds, keep the seed offline, and fund it with $50 of sBTC plus a little STX for gas on Stacks, where Granite runs its Bitcoin lending market.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Granite has no token and no points program live: incentive programs for liquidity providers and borrowers are described as planned, not live, so farm only for the cheap borrowing rate.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Granite app from the link on its DefiLlama protocol page and verify the domain matches before connecting a wallet, since Granite is incubated by Trust Machines, the product studio behind Stacks.", cost: "no fee to check", time: "15 minutes" },
    { text: "Deposit the $50 of sBTC as collateral and borrow USDCx against it, keeping the loan below the 50 percent maximum LTV and well clear of the 65 percent liquidation LTV.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Deploy the borrowed USDCx into a yield venue you already use, since Granite's variable borrow rate ran near 1.65 percent APR in July 2026, far below most lenders, and there is no repayment schedule as long as the LTV stays healthy.", cost: "about $2 of gas to deploy", time: "15 minutes" },
    { text: "Note the liquidation design before you borrow: Granite uses soft liquidation, taking only the minimum needed to restore the health factor, and your sBTC is never rehypothecated or lent onward.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the whole book rests on the sBTC bridge, a 1:1 Bitcoin-backed token secured by a threshold-signature signer set, so if the bridge or the USDCx peg shows stress, repay the loan and withdraw the sBTC.", cost: "exit gas only", time: "10 minutes" },
  ],
  'pangolins': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Base, where Pangolins curates its Morpho vaults.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Pangolins has no token and no points program: it is a non-custodial risk curator that researches protocols, designs strategies and runs automated risk controls, so farm only for the vault yield.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open the Morpho app, find the Pangolins USDC vault on Base, launched on 13 November 2025, and read its market list before depositing.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDC into the Pangolins USDC vault and keep the pUSDC shares, noting about 86 percent of the vault sat in a single cbBTC market at an 86 percent liquidation threshold.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the cbBTC allocation, since the vault's risk is concentrated in one collateral market priced by a Chainlink BTC against USD feed.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Check the vault's timelock before you need an exit: governance changes carry a 3-day timelock, but other modeled failures give no warning window to leave.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: if cbBTC depegs from BTC, or if the vault's allocation to the cbBTC market rises further, withdraw and move to a curator vault with a diversified collateral set.", cost: "exit gas only", time: "10 minutes" },
  ],
  'nucleus': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Plume Mainnet, where Nucleus holds about 81.5 percent of its TVL.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Nucleus has no token and no points program of its own that could be verified: do not confuse it with Plume Nest Points, which belong to Nest, a different protocol on the same chain.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the Nucleus app from the link on its DefiLlama protocol page, since no app URL was confirmed in the sources checked, and verify the domain matches before connecting a wallet.", cost: "no fee to check", time: "15 minutes" },
    { text: "Deposit the $50 into one Nucleus vault and keep the receipt token, since Nucleus describes itself as the default yield provider for networks, embedding yield at the network layer.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Each week record the vault APY, the receipt-token price and the TVL, which stood at about $6.23M, so you can see whether the protocol is growing or shrinking.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Hold at least 30 days so the position spans more than one yield cycle, and keep the position small because Nucleus publishes no audits, fees or strategy details in the sources checked.", cost: "the $50 stays in the vault", time: "30 days" },
    { text: "Rotation rule: if Nucleus never publishes a token plan, points program or audit, treat it as a plain yield position and move the funds to a Plume vault with published terms, such as a Plume Vaults nTOKEN vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'anthias-labs': [
    { text: "Anthias Labs has no token and no user-facing product: it is a boutique on-chain advisory firm focused on DeFi risk management, so there is nothing to deposit into directly.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of cbBTC plus about $2 of gas for Base, where Anthias curates the Moonwell Frontier cbBTC vault.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open the Moonwell app, find the Frontier cbBTC vault, and read its terms: it lends cbBTC against BTC liquid restaking tokens, charges a 15 percent performance fee, and paid a 0.16 percent net APY at the December check, with about 0.14 percent of that coming from WELL rewards.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of cbBTC into the Frontier cbBTC vault and keep the vault shares, noting the vault is the higher-risk Frontier line, unlike the more conservative Moonwell Flagship vaults.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Check the vault's timelocks before you deposit: raising a market cap or adding an adapter waits 7.1 days, but raising fees has no timelock at all.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the vault share price, the net APY and the WELL rewards, since about 89 percent of the headline rate depends on incentives that can stop at any time.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: at a 0.16 percent net APY the vault barely pays for its own gas, so if the WELL rewards stop, withdraw the cbBTC and move it to a BTC vault with a real base rate.", cost: "exit gas only", time: "10 minutes" },
  ],
  'loopscale-curation': [
    { text: "Use a fresh Solana wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus a little SOL for gas on Solana, where Loopscale runs its credit order-book lending protocol.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Loopscale Points are live since 10 April 2025 and still accrue on lending, borrowing, Yield Loops, vault deposits and referrals, but there will be no Loopscale token: ORCA is the token for both apps after the 7 October 2026 merger with Orca into Formation.", cost: "nothing to check", time: "15 minutes" },
    { text: "Open app.loopscale.com, deposit the $50 into an eligible vault or open a lending offer, and keep the position active, since points accrue on capital left in place and deployed lending capital can carry a higher weight.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Register a referral link in the app if you use Loopscale regularly, since the inviter receives 5 percent of the eligible ordinary points generated by invitees, without deducting it from them.", cost: "no fee to check", time: "10 minutes" },
    { text: "Check the points dashboard each week and record your points, separating Beta Points earned before 4 April 2025 from regular points, since their conversion terms have not been confirmed.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Note the incident history before you add funds: Loopscale paused protocol activity from 5 to 7 November 2026 after attacks on its SOL and USDC Genesis Vaults, then reopened with vaults made whole and no losses to user deposits.", cost: "no fee to check", time: "10 minutes" },
    { text: "Rotation rule: the Formation FAQ says points will convert later in 2026, but the asset, ratio and date are all unconfirmed and no claim page exists, so if no conversion details appear by year end, treat the points as worthless and farm only for the lending yield.", cost: "exit gas only", time: "10 minutes" },
  ],
  'alphagrowth': [
    { text: "AlphaGrowth has no token and no points program: it is a growth consultancy and DeFi risk curator that runs TVL programs and curates vaults for protocols and treasuries, so farm only for the vault yield.", cost: "nothing to check", time: "10 minutes" },
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Base, where AlphaGrowth curates Euler vaults.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Open the Euler app, find the AlphaGrowth Base RWA vault, which showed about a 32.6 percent APY on USDC at the time of checking, and read its collateral and fee terms before depositing.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of USDC into the AlphaGrowth Base RWA vault and keep the ERC-4626 receipt token, noting the vault is small, near $464k in deposits, so check its withdrawable liquidity first.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "Check the warning badge on the vault page: one review found an AlphaGrowth market carrying a Warning badge with no clear trigger, so read the badge's own explanation before you add funds.", cost: "no fee to check", time: "10 minutes" },
    { text: "For a second route, check the AlphaGrowth Base AI vault at about 18.7 percent APY, or the Monad borrow vaults on the Euler Light frontend at euler.alphagrowth.io, which lend AUSD or WMON against Balancer LP collateral.", cost: "no fee to check", time: "15 minutes" },
    { text: "Rotation rule: if the vault's APY falls toward plain Euler USDC, or if the warning badge turns into a deposit closure, withdraw and move the funds to a larger Euler curator vault.", cost: "exit gas only", time: "10 minutes" },
  ],
  'damm-capital': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of USDC plus about $2 of gas for Arbitrum, where DAMM Capital curates its tokenized, non-custodial DeFi funds on Lagoon vaults and Safe accounts.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "DAMM Capital has no token and no points program: it is a curator of funds, not a protocol with its own launch, so farm only for the vault yield.", cost: "nothing to check", time: "10 minutes" },
    { text: "Find the DAMM vaults from the link on its DefiLlama protocol page, open the Morpho app, and read the ARGt Prime vault on Arbitrum, which showed about a 17 percent net APY with a 0 percent fee.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 into the ARGt Prime Morpho V2 vault and keep the vault shares, noting the vault is small, near $9.6M in deposits, and its rate is a spot rate that can move daily.", cost: "$50 of capital and about $2 of gas", time: "15 minutes" },
    { text: "For a second route, check the Lagoon DAMMSTABLE vault on Arbitrum, which showed about a 9.69 percent indexed net rate, and compare its fee and timelock with the Morpho vault before splitting any deposit.", cost: "no fee to check", time: "15 minutes" },
    { text: "Each week record the vault share price, the APY and the withdrawable liquidity, since Morpho V2 vaults have a separate timelock for each curator action and no single figure to check.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: DAMM publishes no fee schedule in the sources checked, so if a fee appears on the vault page, or if the ARGt rate falls to plain Morpho USDC levels, withdraw and move to a curator with published fees.", cost: "exit gas only", time: "10 minutes" },
  ],
  'monarq': [
    { text: "Use a fresh wallet holding only farm funds, keep the seed offline, and fund it with $50 of FXRP plus about $2 of gas for Flare, where Monarq Asset Management curates the MXRPY yield vault on Upshift's infrastructure.", cost: "$50 of capital and about $2 of gas", time: "10 minutes" },
    { text: "Monarq has no token and no points program: it is a digital asset manager backed by FalconX, so farm only for the XRP-denominated yield of its vault.", cost: "nothing to check", time: "10 minutes" },
    { text: "Open the Upshift app, find the Monarq XRP Yield Vault, and read its terms: you deposit FXRP, Flare's representation of XRP, and receive MXRPY receipt tokens, with a target of about 3 to 4 percent APY.", cost: "no fee to check", time: "20 minutes" },
    { text: "Deposit the $50 of FXRP into the MXRPY vault and keep the MXRPY tokens, noting the vault splits capital across three engines: options trading, basis and funding-rate arbitrage, and on-chain XRPFi deployment.", cost: "$50 of capital and about $2 of gas", time: "20 minutes" },
    { text: "Note the exit terms before you need them: redemptions settle on a weekly cycle every Friday, with the option to pay a small fee for instant redemption.", cost: "no fee to check", time: "10 minutes" },
    { text: "Each week record the MXRPY exchange rate, the yield paid and the vault's TVL, which stood at about $3.36M to $4.36M in December 2026, and note Monarq takes 50 percent of the management and redemption fees and 70 percent of the performance fee.", cost: "no fee to check", time: "10 minutes a week" },
    { text: "Rotation rule: the options and basis sleeves execute off-chain through FalconX infrastructure, so if the vault's yield falls below plain FXRP staking, or if the weekly redemption window is missed, exit at the next Friday cycle.", cost: "exit gas only", time: "10 minutes" },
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
 * Expanded risk / confidence (rebuild 2026-12-06, research/risk-design-20261206.md).
 * The pre-rebuild riskFor/confidenceFor above are kept verbatim and no longer
 * called; buildBoard uses riskLine/confidenceLine, which render one distinct
 * sentence per row from snapshot fields only. Slot formats: {D} is the 7d move
 * as an absolute value with one decimal, {C} the same move signed, {CF} the
 * flat-group phrase (signed move + "over 7d", or "no 7d reading on file").
 */
type ChangeGroup = 'spike' | 'hot' | 'flat' | 'cold';

function changeGroupOf(change7d: number | null): ChangeGroup {
  if (change7d === null) return 'flat';
  if (change7d > 100) return 'spike';
  if (change7d > 5) return 'hot';
  if (change7d < -5) return 'cold';
  return 'flat';
}

/** The 7d move as an absolute value, one decimal, with a percent sign. */
function absPct(change7d: number): string {
  return `${Math.abs(change7d).toFixed(1)}%`;
}

/** The 7d move signed, one decimal, with a percent sign. */
function signedPct(change7d: number | null): string {
  if (change7d === null) return '0.0%';
  return `${change7d >= 0 ? '+' : ''}${change7d.toFixed(1)}%`;
}

/** The flat-group 7d phrase: signed move over 7d, or the no-reading phrase. */
function flatPhrase(change7d: number | null): string {
  return change7d === null ? 'no 7d reading on file' : `${signedPct(change7d)} over 7d`;
}

/** The TVL phrase: size adjective plus a formatted value. */
function tvlPhrase(tvlUsd: number): string {
  if (tvlUsd >= 1_000_000_000) {
    const b = (tvlUsd / 1_000_000_000).toFixed(2).replace(/\.00$/, '');
    return `very deep $${b}B TVL`;
  }
  if (tvlUsd >= 100_000_000) return `deep $${(tvlUsd / 1_000_000).toFixed(1)}M TVL`;
  if (tvlUsd >= 10_000_000) return `$${(tvlUsd / 1_000_000).toFixed(1)}M TVL`;
  if (tvlUsd >= 1_000_000) return `thin $${(tvlUsd / 1_000_000).toFixed(1)}M TVL`;
  if (tvlUsd >= 1_000) return `thin $${Math.round(tvlUsd / 1_000)}K TVL`;
  return `thin $${Math.round(tvlUsd)} TVL`;
}

/**
 * The risk subtype (1..19) for a category: exact category names first, then
 * the keyword fallback in the design doc's order. S3 and S15 only ever come
 * from the fallback; every category on this board hits the exact table.
 */
function riskSubtype(category: string | null): number {
  switch ((category ?? '').trim()) {
    case 'Dual-Token Stablecoin':
    case 'Stablecoin Wrapper': return 1;
    case 'CDP': return 2;
    case 'Risk Curators': return 4;
    case 'Yield Aggregator':
    case 'Indexes': return 5;
    case 'Onchain Capital Allocator': return 6;
    case 'Dexs':
    case 'Yield':
    case 'Farm': return 7;
    case 'Liquidity Manager': return 8;
    case 'Leveraged Farming': return 9;
    case 'Derivatives': return 10;
    case 'Basis Trading': return 11;
    case 'Interest Rate Derivatives': return 12;
    case 'Restaking': return 13;
    case 'Staking Pool': return 14;
    case 'Lending':
    case 'Uncollateralized Lending':
    case 'Collateral Markets':
    case 'Payments':
    case 'Crypto Card Issuer':
    case 'Insurance':
    case 'Prediction Market': return 16;
    case 'Governance Incentives': return 17;
    case 'Chain':
    case 'CeDeFi':
    case 'Anchor BTC':
    case 'Decentralized BTC': return 18;
    case 'RWA': return 19;
    default: break;
  }
  const c = (category ?? '').toLowerCase();
  if (c.includes('stablecoin') || c.includes('cdp')) return 3;
  if (c.includes('curator') || c.includes('allocator') || c.includes('aggregator') || c.includes('indexes')) return 6;
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity manager') || c.includes('leveraged farm') || c === 'farm') return 7;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) return 10;
  if (c.includes('restak') || c.includes('staking pool')) return 15;
  return 16;
}

/**
 * Risk core sentences: 19 subtypes, each with spike / hot / flat / cold.
 * R01-R76 in the design doc; slots {D} and {CF} are filled by riskLine.
 */
const RISK_CORES: string[][] = [
  [ // S1 depeg
    'Depeg risk: a {D} 7d spike on a pegged asset is a stress signal, not strength \u2014 the peg is the product',
    'Depeg risk: up {D} in 7 days, a pegged token climbing is drifting off its anchor, not gaining',
    'Depeg risk: {CF}, the peg holds today, but thin backing can snap it without warning',
    'Depeg risk: down {D} in 7d, a pegged token slipping tests its reserves sooner than holders expect',
  ],
  [ // S2 collateral shortfall
    'Collateral risk: a {D} 7d spike inflates the collateral pile on paper while liquidation bands tighten',
    'Collateral risk: up {D} in 7d, rising collateral flatters the ratio until a reversal reprices it down',
    'Collateral risk: {CF}, the buffer looks steady, but a collateral crunch can arrive in one candle',
    'Collateral risk: down {D} in 7d, falling collateral pushes borrowers toward liquidation thresholds',
  ],
  [ // S3 generic stablecoin depeg
    'Stablecoin risk: a {D} 7d spike means flows, not stability \u2014 watch the peg and the reserves behind it',
    'Stablecoin risk: up {D} in 7d, growth is welcome only if reserves and redemption keep pace with it',
    'Stablecoin risk: {CF}, quiet weeks hide the real test, which is redemption under stress',
    'Stablecoin risk: down {D} in 7d, outflows ask the one question that matters: can it redeem at par?',
  ],
  [ // S4 manager / key-person
    'Manager risk: a {D} 7d spike says the curator caught a wave \u2014 the question is whether it repeats',
    "Manager risk: up {D} in 7d, good picks compound, but one curator's hot streak is not a track record",
    "Manager risk: {CF}, returns rest on one curator's judgment \u2014 the single point of failure",
    "Manager risk: down {D} in 7d, a curator's losing week is when fee drag and bad picks show up together",
  ],
  [ // S5 strategy concentration
    'Concentration risk: a {D} 7d spike usually means one strategy carried the book \u2014 and one can sink it',
    'Concentration risk: up {D} in 7d, a narrow strategy winning big is the same bet that can lose big',
    'Concentration risk: {CF}, the book sits on a few strategies, so one bad allocation moves everything',
    'Concentration risk: down {D} in 7d, a concentrated book has nowhere to hide when its core bet sours',
  ],
  [ // S6 counterparty / allocation
    'Counterparty risk: a {D} 7d spike can mask who actually holds the assets and on what terms',
    'Counterparty risk: up {D} in 7d, allocation gains still depend on third parties paying out as promised',
    "Counterparty risk: {CF}, the allocator is only as good as its counterparties' balance sheets",
    'Counterparty risk: down {D} in 7d, the first loss lands on whoever trusted the middleman',
  ],
  [ // S7 impermanent loss
    'Impermanent-loss risk: a {D} 7d spike is the pool moving hard \u2014 LPs pay for that move in divergence loss',
    'Impermanent-loss risk: up {D} in 7d, a rising pool still bleeds LPs when one side outruns the other',
    'Impermanent-loss risk: {CF}, calm pools look safe, but the loss only shows when prices finally move',
    'Impermanent-loss risk: down {D} in 7d, a falling pool drags LPs down twice \u2014 price and divergence together',
  ],
  [ // S8 shallow pool / depth
    'Pool-depth risk: a {D} 7d spike in a thin pool is mostly slippage and noise, not real demand',
    'Pool-depth risk: up {D} in 7d, shallow pools amplify every trade, so entries and exits both cost more',
    'Pool-depth risk: {CF}, a quiet thin pool can still trap size \u2014 the exit is narrower than the entry',
    'Pool-depth risk: down {D} in 7d, thin pools fall faster, and the first sellers get the only good prices',
  ],
  [ // S9 leveraged-farm unwind
    'Leverage risk: a {D} 7d spike on a leveraged farm is borrowed euphoria \u2014 the unwind is just as fast',
    'Leverage risk: up {D} in 7d, leverage turns a good week great and a bad hour into a liquidation',
    'Leverage risk: {CF}, flat weeks still charge funding and borrow costs against the position',
    'Leverage risk: down {D} in 7d, leveraged farms liquidate from the bottom up when the loop reverses',
  ],
  [ // S10 liquidation / leverage
    'Liquidation risk: a {D} 7d spike means leverage piled in fast \u2014 crowded longs liquidate together',
    'Liquidation risk: up {D} in 7d, rising leverage looks like confidence until the first cascade starts',
    'Liquidation risk: {CF}, leverage is quiet until it is not, and liquidations cluster at the same levels',
    'Liquidation risk: down {D} in 7d, falling prices trigger the stops that push prices lower still',
  ],
  [ // S11 funding-rate / basis
    'Funding risk: a {D} 7d spike squeezes basis traders as funding flips and the carry trade inverts',
    'Funding risk: up {D} in 7d, a hot basis pays carry until funding turns and eats the whole spread',
    'Funding risk: {CF}, the basis looks stable, but funding rates reset the trade every few hours',
    'Funding risk: down {D} in 7d, a collapsing basis means the carry that justified the position is gone',
  ],
  [ // S12 oracle / rate-feed
    'Oracle risk: a {D} 7d spike can be a feed glitch as easily as a move \u2014 one bad print liquidates real money',
    'Oracle risk: up {D} in 7d, rate derivatives live or die by the feed, and feeds fail exactly when it hurts',
    'Oracle risk: {CF}, calm rates hide the feed risk: a stale or manipulated print reprices everything',
    'Oracle risk: down {D} in 7d, falling rates punish anyone whose hedge assumed the feed would stay honest',
  ],
  [ // S13 slashing
    'Slashing risk: a {D} 7d spike draws stake fast, and fast stake is what gets slashed when operators slip',
    "Slashing risk: up {D} in 7d, growth in restaked assets raises the blast radius of one operator's fault",
    'Slashing risk: {CF}, restaked assets sit exposed to faults elsewhere in the stack, silently',
    'Slashing risk: down {D} in 7d, outflows from restaking often follow the first slash, not precede it',
  ],
  [ // S14 lockup / withdrawal queue
    'Lockup risk: a {D} 7d spike locks in late money \u2014 the queue to exit forms exactly when everyone wants out',
    'Lockup risk: up {D} in 7d, staking pools swell on good weeks, but withdrawals queue when sentiment turns',
    'Lockup risk: {CF}, the stake is parked and the exit queue is the only number that matters in a rush',
    'Lockup risk: down {D} in 7d, falling stake tests the withdrawal queue, and queues lengthen under stress',
  ],
  [ // S15 LRT liquidity / depeg
    'LRT liquidity risk: a {D} 7d spike in a liquid restaking token can be exit liquidity leaving, not entering',
    'LRT liquidity risk: up {D} in 7d, a liquid restaking token trades at a premium until the market tests the peg',
    'LRT liquidity risk: {CF}, the token tracks its stake until secondary liquidity thins and it does not',
    'LRT liquidity risk: down {D} in 7d, a depegging LRT strands holders between a discount sale and a slow unstake',
  ],
  [ // S16 smart contract
    'Contract risk: a {D} 7d spike brings copycats, front-runners and exploit hunters to the same code',
    'Contract risk: up {D} in 7d, hot code attracts attention, and unaudited paths get found under pressure',
    'Contract risk: {CF}, the code has not failed yet \u2014 that is the whole of the evidence so far',
    'Contract risk: down {D} in 7d, falling usage leaves fewer eyes on the code just as exits get crowded',
  ],
  [ // S17 governance capture
    'Governance risk: a {D} 7d spike hands a small voting bloc a big incentive to push a self-serving vote',
    'Governance risk: up {D} in 7d, rising incentives invite governance capture by whoever shows up to vote',
    'Governance risk: {CF}, quiet governance is low-turnout governance, and low turnout is capturable',
    'Governance risk: down {D} in 7d, falling incentives empty the voter pool and leave decisions to insiders',
  ],
  [ // S18 bridge / wrapped-asset
    'Bridge risk: a {D} 7d spike means wrapped assets moved fast across chains \u2014 bridges break under volume',
    "Bridge risk: up {D} in 7d, cross-chain flows grow while the bridge's own security assumptions stay fixed",
    'Bridge risk: {CF}, wrapped assets are IOUs on a bridge, and bridges are the most-attacked contracts',
    'Bridge risk: down {D} in 7d, outflows test whether the bridge can still redeem every wrapped token at par',
  ],
  [ // S19 off-chain collateral / custodian
    'Off-chain risk: a {D} 7d spike in tokenised real-world assets is a claim on a custodian, not on-chain truth',
    'Off-chain risk: up {D} in 7d, RWA gains depend on a custodian, a legal wrapper and an auditor staying honest',
    "Off-chain risk: {CF}, the token is quiet while the real collateral sits in someone else's vault",
    'Off-chain risk: down {D} in 7d, falling RWA value asks whether the off-chain collateral is really there',
  ],
];

/**
 * Risk tail sentences: 4 age groups (unknown / new / mid / old) by 4 chain
 * groups (single / multi-plain / multi-ETH / multi-BTC). T01-T16 in the
 * design doc; slots {age}, {nc} and {T} are filled by riskLine. Unknown-age
 * rows never print a day count: the 365 in the snapshot is a fallback, not
 * an age.
 */
const RISK_TAILS: string[] = [
  'no listed date, single-chain, {T} \u2014 unproven on one venue',
  'no listed date, {nc} chains, {T} \u2014 unproven, wider surface',
  'no listed date, {nc} chains incl. Ethereum, {T} \u2014 unproven on the main venue',
  'no listed date, {nc} chains incl. Bitcoin, {T} \u2014 unproven, cross-chain risk',
  '{age}d old, single-chain, {T} \u2014 young on one venue',
  '{age}d old, {nc} chains, {T} \u2014 young and spread thin',
  '{age}d old, {nc} chains incl. Ethereum, {T} \u2014 young on the main venue',
  '{age}d old, {nc} chains incl. Bitcoin, {T} \u2014 young, cross-chain exposure',
  '{age}d listed, single-chain, {T} \u2014 a year in, one venue',
  '{age}d listed, {nc} chains, {T} \u2014 past launch, still proving it',
  '{age}d listed, {nc} chains incl. Ethereum, {T} \u2014 established on the main venue',
  '{age}d listed, {nc} chains incl. Bitcoin, {T} \u2014 a year in, bridge risk too',
  '{age}d listed, single-chain, {T} \u2014 seasoned, one venue caps exits',
  '{age}d listed, {nc} chains, {T} \u2014 seasoned, each chain its own risk',
  '{age}d listed, {nc} chains incl. Ethereum, {T} \u2014 seasoned on the deepest venue',
  '{age}d listed, {nc} chains incl. Bitcoin, {T} \u2014 seasoned, plus bridge risk',
];

/**
 * Per-row risk cores where the category alone would misstate the position:
 * Dexs / Yield / Farm map to impermanent loss by category, but these rows
 * hold no AMM LP position at all — they stake, hold tranches, trade on an
 * order book, or only observe a venue. One neutral sentence per slug (the
 * 7d move enters through {D}, so no group wording can go stale); the tail
 * is still the shared age-and-chain tail, so length and distinctness hold.
 * Judged row by row from each plan's own deposit action, 2026-12-06:
 * the 16 Dexs rows that do provide liquidity keep the S7 core.
 */
const RISK_CORE_OVERRIDES: Record<string, string> = {
  'bittensor-dtao': 'Validator risk: one subnet\u2019s validators hold the stake, so a slashing event hits the whole position after a {D} 7d move',
  'shift-defi': 'Basis risk: a market-neutral vault earns only while its hedge holds, and a {D} 7d move tests whether the hedge really is neutral',
  'infinifi': 'Stablecoin risk: iUSD is minted against reserves, so a {D} 7d move asks whether the backing still covers every dollar',
  'yuzu-money': 'Tranche risk: the senior tranche is shielded while the junior absorbs losses, and a {D} 7d move tests that buffer',
  'exponent-yield-exchange': 'Maturity risk: a fixed-rate PT pays only at maturity and a YT decays to zero, so a {D} 7d move reprices the wait',
  'noon': 'Strategy risk: sUSN yield rests on delta-neutral trades and credit, and a {D} 7d move tests both books at once',
  'nuva': 'Credit risk: the vault lends against home-equity credit, so a {D} 7d move asks whether borrowers still pay',
  'bisonfi': 'Venue risk: there is no verified BisonFi app to deposit into, so the only honest position is observation after a {D} 7d move',
  'zoo-finance': 'Split risk: principal and yield tokens split one vault, so a {D} 7d move reprices the split before either side pays',
  'katana-pre-launch': 'Liquidation risk: the farm here is perps, not deposits, so a {D} 7d move can liquidate a position that never held a pool',
  'rocksolid-network': 'Curator risk: the vault\u2019s return rests on one curator\u2019s picks, and a {D} 7d move shows how fast those picks can turn',
  'strata-markets': 'Tranche risk: the junior tranche takes losses first, so a {D} 7d move hits junior holders before senior feels anything',
  'growihf': 'Strategy risk: the vault trades 20-plus coins with leverage, so a {D} 7d move is the strategy working, for better or worse',
  'tessera-v': 'Venue risk: a prop AMM holds its own inventory with no vault to join, so the only honest position is observation after a {D} 7d move',
  'exponent-risk-tranching': 'Tranche risk: the senior tranche is protected only by the junior capital below it, and a {D} 7d move tests that cushion',
  'superearn': 'Strategy risk: the vault stacks Morpho, Pendle and RWA strategies, so a {D} 7d move tests three books through one receipt',
  'stablehodl': 'Counterparty risk: funding arbitrage runs off-chain on exchanges, so a {D} 7d move tests the venue, not a pool',
  'mezzanine': 'Tranche risk: senior and junior split one loan book, so a {D} 7d move reaches junior first and senior if losses deepen',
  'temple': 'Order-book risk: makers quote against informed flow, so a {D} 7d move is adverse selection, not divergence loss',
  'manifest-trade': 'Maker risk: a maker order rests on the book, so a {D} 7d move fills it exactly when the price runs away',
};

/**
 * One line of risk for a row: a core sentence for its risk subtype and 7d
 * change group, then a tail for its age and chain group. ageDays is the
 * board's resolved age (365 when listed_at is null); the tail only prints
 * it when the protocol has a listed date.
 */
function riskLine(p: SnapshotProtocol, ageDays: number): string {
  const subtype = riskSubtype(p.category);
  const group = changeGroupOf(p.change_7d);
  const groupIdx = group === 'spike' ? 0 : group === 'hot' ? 1 : group === 'flat' ? 2 : 3;
  const override = RISK_CORE_OVERRIDES[p.slug];
  const core = (override !== undefined ? override : RISK_CORES[subtype - 1]![groupIdx]!)
    .replaceAll('{D}', absPct(p.change_7d ?? 0))
    .replaceAll('{CF}', flatPhrase(p.change_7d));
  const ageIdx = p.listed_at === null ? 0 : ageDays < 90 ? 1 : ageDays < 365 ? 2 : 3;
  const chainIdx = p.chains.length <= 1 ? 0 : p.chains.includes('Bitcoin') ? 3 : p.chains.includes('Ethereum') ? 2 : 1;
  const tail = RISK_TAILS[ageIdx * 4 + chainIdx]!
    .replaceAll('{age}', String(ageDays))
    .replaceAll('{nc}', String(p.chains.length))
    .replaceAll('{T}', tvlPhrase(p.tvl_usd));
  return `${core}; ${tail}`;
}

/**
 * Confidence templates: one per key of (comparables band, spread band, age
 * band, change group) that occurs on this board. C01-C52 in the design doc;
 * slots {n}, {med}, {g}, {age}, {C} and {CF} are filled by confidenceLine.
 * The first word is the level under the old rule; confidenceLine recomputes
 * the level and substitutes it when a fallback template's first word differs.
 */
const CONFIDENCE_TEMPLATES: Record<string, string> = {
  'N0|none|old|cold': 'low \u2014 no live comparable backs this category, and {C} in 7d after {age}d listed does not fill the gap (board median {g}x)',
  'N0|none|old|flat': 'low \u2014 zero live comparables in this category, so the {g}x board median is the only anchor after {age}d listed ({CF})',
  'N0|none|old|hot': 'low \u2014 no live comparable exists here; a {C} 7d jump does not create a benchmark where none traded (board median {g}x)',
  'N0|none|young|cold': 'low \u2014 nothing live to compare against after just {age}d, and {C} in 7d leaves the {g}x board median as the sole reference',
  'N0|none|young|flat': 'low \u2014 no live comparable in a young category ({age}d), so the estimate leans entirely on the {g}x board median ({CF})',
  'N1|near-below|old|cold': 'low \u2014 a single live comparable sets the median at {med}x, near the {g}x board median, but one name is not a sample; {C} in 7d after {age}d',
  'N1|near-below|young|flat': 'low \u2014 one live comparable ({med}x vs a {g}x board median) is a hint, not evidence, for a {age}d-old name ({CF})',
  'N1|veryfar-above|old|cold': 'low \u2014 one live comparable puts the median at {med}x, far above the {g}x board median, so the benchmark itself is suspect; {C} in 7d',
  'N1|veryfar-above|old|flat': 'low \u2014 a lone comparable prices the category at {med}x against a {g}x board median \u2014 an outlier-led read after {age}d ({CF})',
  'N1|veryfar-above|old|hot': 'low \u2014 one comparable at {med}x vs a {g}x board median, and a {C} 7d jump, means the multiple rides on a single outlier',
  'N1|within-below|old|cold': 'low \u2014 a single comparable gives a {med}x median against a {g}x board median; one name cannot carry a category, and {C} in 7d shows it',
  'N1|within-below|young|flat': 'low \u2014 one live comparable ({med}x vs {g}x board-wide) is all this {age}d-old category offers, so treat the multiple as provisional ({CF})',
  'N2|near-below|old|cold': 'medium \u2014 {n} live comparables put the median at {med}x, close to the {g}x board median; {C} in 7d after {age}d keeps it honest',
  'N2|near-below|old|flat': 'medium \u2014 {n} comparables and a {med}x median near the {g}x board median give a workable read for a {age}d-old name ({CF})',
  'N2|near-below|young|cold': 'medium \u2014 {n} live names, median {med}x against a {g}x board median, is thin but coherent for a {age}d-old category; {C} in 7d',
  'N2|near-below|young|flat': 'medium \u2014 with {n} comparables the {med}x median sits near the {g}x board median, a fair anchor at {age}d listed ({CF})',
  'N2|near-below|young|hot': 'medium \u2014 {n} comparables ({med}x vs {g}x board-wide) support the read, though a {C} 7d jump says the category is moving',
  'N2|veryfar-above|old|flat': 'low \u2014 {n} comparables price the median at {med}x, far above the {g}x board median, so after {age}d the benchmark still looks like an outlier cluster ({CF})',
  'N2|veryfar-above|young|flat': 'low \u2014 just {n} names behind a {med}x median vs a {g}x board median means the outlier, not the category, sets the price \u2014 and the category is only {age}d old ({CF})',
  'N2|within-below|old|cold': 'medium \u2014 {n} comparables, median {med}x vs a {g}x board median, is a usable sample; {C} in 7d after {age}d argues for caution, not dismissal',
  'N2|within-below|old|flat': 'medium \u2014 {n} live names give a {med}x median against a {g}x board median, a reasonable anchor for a {age}d-old protocol ({CF})',
  'N2|within-below|old|hot': 'medium \u2014 {n} comparables ({med}x vs {g}x) hold the read together, but a {C} 7d jump warns the sample is moving underfoot',
  'N2|within-below|young|cold': 'medium \u2014 {n} names and a {med}x median vs {g}x board-wide is a thin but real sample for {age}d listed; {C} in 7d',
  'N2|within-below|young|flat': 'medium \u2014 {n} comparables put the median at {med}x against a {g}x board median, enough to trust directionally at {age}d ({CF})',
  'N2|within-below|young|hot': 'medium \u2014 a {med}x median from {n} names vs a {g}x board median is plausible, though {C} in 7d says re-check it next snapshot',
  'N3|near-below|old|cold': 'medium \u2014 {n} comparables and a {med}x median near the {g}x board median is a solid sample, dented only by {C} in 7d',
  'N3|near-below|old|flat': 'medium \u2014 {n} live names, median {med}x vs a {g}x board median, is a credible read for a {age}d-old category ({CF})',
  'N3|near-below|young|flat': 'medium \u2014 {n} comparables behind a {med}x median (board {g}x) give a fair benchmark even at {age}d listed ({CF})',
  'N4|far-above|old|flat': 'medium \u2014 {n} comparables agree on a {med}x median, but it sits well above the {g}x board median, so after {age}d the category may still be priced on hope ({CF})',
  'N4|far-above|old|hot': 'medium \u2014 {n} names back a {med}x median far above the {g}x board median, and a {C} 7d jump adds heat to an already rich read',
  'N4|far-above|young|flat': 'medium \u2014 a {med}x median from {n} comparables vs a {g}x board median is well-supported but richly priced for a {age}d-old name ({CF})',
  'N4|near-above|old|cold': 'high \u2014 {n} comparables put the median at {med}x, just above the {g}x board median, and {age}d listed plus {C} in 7d does not break the read',
  'N4|near-above|old|flat': 'high \u2014 {n} live names agree on a {med}x median near the {g}x board median, a well-anchored read after {age}d ({CF})',
  'N4|near-above|old|hot': 'high \u2014 {n} comparables ({med}x vs {g}x board-wide) anchor the multiple firmly, even with {C} in 7d behind it',
  'N4|near-above|young|flat': 'high \u2014 {n} comparables and a {med}x median near the {g}x board median is a strong benchmark for a {age}d-old category ({CF})',
  'N4|near-below|old|cold': 'high \u2014 {n} names, median {med}x just under the {g}x board median, is a deep sample; {C} in 7d after {age}d is noise against it',
  'N4|near-below|old|flat': 'high \u2014 {n} comparables behind a {med}x median near the {g}x board median make this one of the best-anchored reads on the board, and {age}d listed backs it ({CF})',
  'N4|near-below|young|cold': 'high \u2014 {n} comparables put the median at {med}x against a {g}x board median, strong backing even at {age}d listed; {C} in 7d',
  'N4|near-below|young|flat': 'high \u2014 with {n} live names the {med}x median sits close to the {g}x board median, a firm anchor at {age}d ({CF})',
  'N4|near-below|young|hot': 'high \u2014 {n} comparables ({med}x vs {g}x) hold the benchmark steady while a {C} 7d jump moves the row, not the read',
  'N4|within-above|old|cold': 'high \u2014 {n} comparables give a {med}x median above the {g}x board median, a broad sample that survives {C} in 7d',
  'N4|within-above|old|flat': 'high \u2014 {n} live names, median {med}x vs a {g}x board median, is a well-supported read after {age}d listed ({CF})',
  'N4|within-above|old|hot': 'high \u2014 a {med}x median from {n} comparables sits above the {g}x board median, and {C} in 7d does not loosen that anchor',
  'N4|within-above|young|cold': 'high \u2014 {n} comparables behind a {med}x median (board {g}x) is a deep sample for a {age}d-old name, {C} in 7d notwithstanding',
  'N4|within-above|young|flat': 'high \u2014 {n} names put the median at {med}x against a {g}x board median, a strong read even at {age}d ({CF})',
  'N4|within-above|young|hot': 'high \u2014 {n} comparables ({med}x vs {g}x) anchor the multiple well, though a {C} 7d jump says watch the next snapshot',
  'N4|within-below|old|cold': 'high \u2014 {n} comparables, median {med}x below the {g}x board median, is a deep and consistent sample; {C} in 7d after {age}d',
  'N4|within-below|old|flat': 'high \u2014 {n} live names give a {med}x median against a {g}x board median, one of the firmest reads after {age}d listed ({CF})',
  'N4|within-below|old|hot': 'high \u2014 a {med}x median from {n} comparables vs a {g}x board median holds firm, even with {C} in 7d on the row',
  'N4|within-below|young|cold': 'high \u2014 {n} comparables put the median at {med}x against a {g}x board median, strong backing at {age}d despite {C} in 7d',
  'N4|within-below|young|flat': 'high \u2014 with {n} names the {med}x median sits below the {g}x board median on a deep sample, a firm read at {age}d ({CF})',
  'N4|within-below|young|hot': 'high \u2014 {n} comparables ({med}x vs {g}x) anchor the read well, and a {C} 7d jump is a row-level move, not a benchmark failure',
};

/**
 * One line of confidence for a row: the template for its (comparables,
 * spread, age, change) key, with the level recomputed by the old rule.
 * ageDays is the board's resolved age (365 when listed_at is null); the
 * design keeps that convention for confidence, unlike risk, which never
 * prints the fallback age. A key with no template falls back by relaxing
 * the age band first, then the change group (flat first); a generic line
 * covers a key no relaxation reaches.
 */
function confidenceLine(row: MultipleRow | undefined, globalMedian: number, ageDays: number, change7d: number | null): string {
  const n = row === undefined ? 0 : row.n;
  // The median the board stores, rounded to 4 decimals like model.multiple_median,
  // so the text quotes the same number the dashboard shows (raw 0.01249x would
  // print 0.012x where the board carries 0.0125x).
  const median = row === undefined || row.median === null ? null : Math.round(row.median * 1e4) / 1e4;
  const g = globalMedian;
  const level = ((): string => {
    if (row === undefined || median === null || n === 0) return 'low';
    const spread = Math.abs(median - g) / g;
    return n >= 5 && spread <= 1 ? 'high' : n <= 1 || spread > 3 ? 'low' : 'medium';
  })();
  const nb = n === 0 ? 'N0' : n === 1 ? 'N1' : n <= 3 ? 'N2' : n <= 6 ? 'N3' : 'N4';
  let sb: string;
  if (median === null) {
    sb = 'none';
  } else {
    const rel = Math.abs(median - g) / g;
    const band = rel <= 0.5 ? 'near' : rel <= 1 ? 'within' : rel <= 3 ? 'far' : 'veryfar';
    sb = `${band}-${median > g ? 'above' : 'below'}`;
  }
  const ab = ageDays < 365 ? 'young' : 'old';
  const cg = change7d === null || (change7d >= -5 && change7d <= 5) ? 'flat' : change7d > 5 ? 'hot' : 'cold';
  const key = `${nb}|${sb}|${ab}|${cg}`;
  const otherAge = ab === 'young' ? 'old' : 'young';
  let tpl = CONFIDENCE_TEMPLATES[key]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${otherAge}|${cg}`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${ab}|flat`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${otherAge}|flat`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${ab}|hot`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${otherAge}|hot`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${ab}|cold`]
    ?? CONFIDENCE_TEMPLATES[`${nb}|${sb}|${otherAge}|cold`]
    ?? `low \u2014 no live comparable backs this category (board median ${g.toFixed(3)}x)`;
  let text = tpl
    .replaceAll('{n}', String(n))
    .replaceAll('{med}', median === null ? g.toFixed(3) : median.toFixed(3))
    .replaceAll('{g}', g.toFixed(3))
    .replaceAll('{age}', String(ageDays))
    .replaceAll('{C}', signedPct(change7d))
    .replaceAll('{CF}', flatPhrase(change7d));
  const firstWord = text.split(' ')[0]!;
  if (firstWord !== level) text = level + text.slice(firstWord.length);
  return text;
}

/** A dollar value shortened for one line: billions and millions to two decimals, thousands rounded. */
function usdShort(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

/**
 * One-line verdict (rebuild 2026-12-06, research/brainstorm-20261206.md idea 2).
 * The template branches on the row's biggest contribution factor — the factor
 * that moves its implied value most — and every verdict carries the row's TVL
 * and implied value, so the board reads as analyst notes, not numbers alone.
 * All inputs are snapshot fields or model outputs; nothing here predicts a
 * launch or repeats the launch note, which is factor-free by construction.
 */
export function verdictFor(
  p: SnapshotProtocol,
  implied: number,
  multiple: number,
  growthPct: number,
  growthMult: number,
  maturityMult: number,
  age: number | null,
  row: MultipleRow | undefined,
  globalMedian: number,
): string {
  const tvl = usdShort(p.tvl_usd);
  const imp = usdShort(implied);
  const growth = p.change_7d === null ? 'no 7d reading on file' : `7d ${signedPct(p.change_7d)}`;
  const n = row === undefined ? 0 : row.n;
  const median = row === undefined || row.median === null ? null : Math.round(row.median * 1e4) / 1e4;
  const cat = p.category === null ? 'its' : `the ${p.category}`;
  const comp = row !== undefined && row.source === 'curator-group'
    ? 'its curator-group live comparables'
    : p.category === null
      ? 'its live comparables'
      : `its ${p.category} live comparables`;
  if (age === null) {
    return `No listed date on record, so the model uses a 365-day stand-in age and the maturity multiplier is ${maturityMult}x. ${tvl} of TVL at a ${multiple}x multiple gives ${imp} of implied value.`;
  }
  if (n === 0) {
    return `No live name in ${cat} category, so the multiple falls back to the ${globalMedian.toFixed(3)}x global median and lands at ${multiple}x. ${tvl} of TVL with ${growth} gives ${imp} of implied value.`;
  }
  if (n === 1) {
    return `Only one live name sets ${cat} multiple, so ${multiple}x rests on a single comparable. ${tvl} of TVL with ${growth} gives ${imp} of implied value.`;
  }
  if (growthPct >= 50) {
    return `A ${growth} move is a thin-base spike, capped at +100% before it enters the model, so the growth multiplier is ${growthMult}x. ${tvl} of TVL at ${multiple}x gives ${imp} of implied value.`;
  }
  if (growthPct <= -50) {
    return `A ${growth} move is a sharp fall, floored at -50% before it enters the model, so the growth multiplier is ${growthMult}x. ${tvl} of TVL at ${multiple}x gives ${imp} of implied value.`;
  }
  if (multiple >= globalMedian * 1.5) {
    return `${comp} sit at ${median === null ? globalMedian.toFixed(3) : median}x, lifting the multiple to ${multiple}x. ${tvl} of TVL with ${growth} gives ${imp} of implied value.`;
  }
  if (median !== null && median <= globalMedian / 2) {
    if (growthPct >= 0) {
      return `${comp} sit at ${median}x, pressing the multiple down to ${multiple}x despite ${growth}. ${tvl} of TVL with ${growth} gives ${imp} of implied value.`;
    }
    return `${comp} sit at ${median}x, pressing the multiple down to ${multiple}x, and ${growth} drags it further. ${tvl} of TVL with ${growth} gives ${imp} of implied value.`;
  }
  if (growthPct <= -20) {
    return `A ${growth} move drags the growth multiplier to ${growthMult}x. ${tvl} of TVL at a ${multiple}x multiple gives ${imp} of implied value.`;
  }
  if (p.tvl_usd >= 1_000_000_000) {
    return `The ${tvl} of TVL does the work: even at a ${multiple}x multiple it implies ${imp}. ${growth} and ${age} days of age barely move it.`;
  }
  if (age >= 1095) {
    return `${age} days of pre-token operation puts the maturity multiplier at the ${maturityMult}x ceiling. ${tvl} of TVL at ${multiple}x with ${growth} gives ${imp} of implied value.`;
  }
  if (age < 90) {
    return `Only ${age} days on record, so the maturity multiplier is ${maturityMult}x. ${tvl} of TVL at ${multiple}x with ${growth} gives ${imp} of implied value.`;
  }
  if (age >= 365) {
    return `Nothing dominates after ${age} days: ${tvl} of TVL at a ${multiple}x multiple, ${growth}, and a ${maturityMult}x maturity multiplier give ${imp} of implied value.`;
  }
  return `Nothing dominates yet at ${age} days: ${tvl} of TVL at a ${multiple}x multiple, ${growth}, and a ${maturityMult}x maturity multiplier give ${imp} of implied value.`;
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
      cost: chain === 'Ethereum' ? 'under $1 of gas for the first transaction' : chain === 'Bitcoin' ? 'about $1 of gas for the first transaction' : 'under $3 of gas for the first transaction',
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
    verdict: row.verdict,
    naive_implied: row.naive_implied,
    naive_rank: row.naive_rank,
    rank_delta_vs_naive: row.rank_delta_vs_naive,
    launch_note: row.launch_note,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const { globalMedian, byCategory } = liveMultiples(snapshot, model);
  const setAside = setAsideRows(snapshot);
  // The live set is wider than the top 24 the dashboard shows, and wider than
  // the comparables: every protocol that records a token, then the subset with
  // a positive market cap and TVL that the multiples are shrunk from.
  const liveTotal = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const comparableCount = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0).length;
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
    live_total: liveTotal,
    comparable_count: comparableCount,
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
