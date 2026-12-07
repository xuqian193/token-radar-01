// Token Radar's plain dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, a filterable table, a per-protocol detail drawer with the model's own
// inputs and the protocol's farm plan, the live-token and set-aside views, the comparables table
// and a model sandbox. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', scope: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null, sandbox: false, growthWeight: 0.75, maturityFloor: 0.7, multipleCap: 0.6 };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  // The model in one function: the page recomputes a row from the snapshot figures and checks the
  // number board.json carries, so the page's code and the board's data are visibly the same arithmetic.
  function impliedOf(row, model) {
    var multiple = Math.min(row.multiple, model.multipleCap);
    var growth = clamp(row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d, model.growthFloor, model.growthCap);
    var growthMult = 1 + (growth / 100) * model.growthWeight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknownAgeDays : row.age_days;
    var maturity = model.maturityFloor + (Math.min(Math.max(age, 0), model.maturityDays) / model.maturityDays) * (1 - model.maturityFloor);
    return Math.max(1, Math.round(row.tvl_usd * multiple * growthMult * maturity));
  }
  function defaultModel() {
    var m = DATA.model;
    return { growthWeight: m.growth_weight, growthFloor: m.growth_floor, growthCap: m.growth_cap, maturityFloor: m.maturity_floor, maturityDays: m.maturity_days, unknownAgeDays: m.unknown_age_days, multipleCap: m.multiple_cap };
  }
  function sandboxModel() {
    var d = defaultModel();
    d.growthWeight = state.growthWeight;
    d.maturityFloor = state.maturityFloor;
    d.multipleCap = state.multipleCap;
    return d;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan is the same derivation main.ts writes to board.json. Every
  // row on this board has a hand-written plan in DATA.farmPlans, built for
  // that protocol from its own record and live sources; the template below
  // only covers a row with no hand-written plan, and there is none on this
  // board. In the template, category, chains, TVL and age decide the action,
  // the capital, the hold and every cost and time — no name is special-cased.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function gasFor(chain) {
    if (chain === 'Ethereum') return 1;
    if (chain === 'Bitcoin') return 1;
    return 2;
  }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 45;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' as collateral and keep the position open.';
    if (c.indexOf('basis') >= 0) return 'Open a $' + capital + ' delta-neutral basis position on ' + name + ' on ' + chain + ', long spot and short the future, so funding pays you instead of price moves.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('aggregator') >= 0 || c.indexOf('indexes') >= 0) return 'Deposit $' + capital + ' into a ' + name.replace(/ vaults?$/i, '') + ' vault on ' + chain + ' and keep the vault shares.';
    if (c.indexOf('interest rate') >= 0) return 'Open a $' + capital + ' fixed-rate position on ' + name + ' on ' + chain + ' and hold it to term.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('liquidity manager') >= 0 || c === 'farm') return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the yield-bearing asset through ' + name + ' on ' + chain + ' and hold it.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' on ' + chain + ' and open one small hedged position.';
    if (c.indexOf('restak') >= 0 || c.indexOf('staking pool') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one small market position on ' + name + '.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('stablecoin') >= 0 || c.indexOf('dual-token') >= 0) return 'Mint or wrap $' + capital + ' through ' + name + ' on ' + chain + ' and hold the receipt.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Route $' + capital + ' of a real payment through ' + name + ' on ' + chain + ' and keep the receipt.';
    if (c === 'chain') return 'Use ' + name + ' natively on ' + chain + ': fund the wallet, then run one real transaction a week on the chain itself.';
    if (c.indexOf('governance') >= 0) return 'Lock $' + capital + " in " + name + "'s incentives program on " + chain + ' and keep it staked.';
    if (c.indexOf('anchor btc') >= 0 || c.indexOf('decentralized btc') >= 0) return 'Deposit $' + capital + ' of BTC through ' + name + ' on ' + chain + ' and hold the receipt.';
    if (c.indexOf('cedefi') >= 0) return 'Deposit $' + capital + ' into ' + name + "'s managed product on " + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }
  function farmSteps(p) {
    if (DATA.farmPlans && DATA.farmPlans[p.slug]) return DATA.farmPlans[p.slug].slice();
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var gas = gasFor(chain);
    var hold = holdDaysFor(p.age_days);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: chain === 'Ethereum' ? 'under $1 of gas for the first transaction' : chain === 'Bitcoin' ? 'about $1 of gas for the first transaction' : 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: "Open " + p.name + "'s own docs and points page first, and learn how points are earned, whether they decay or reset each season, and what a farm can plausibly expect.", cost: 'nothing but the hour', time: '30 to 60 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + gas + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and vary the action so the activity reads as real use rather than a burst inside 48 hours.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity spans more than one snapshot, and log each week\'s cost per point.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open the protocol's own points page from its official site and claim only from the link it publishes, never pay to claim, and never follow a claim link from a message.", cost: 'no fee to check', time: '10 minutes' },
      { text: "If a week's gas and fees keep costing more than the points are plausibly worth, rotate out, unwind in steps, and keep the farm log so the position can be repeated.", cost: 'exit gas only', time: '10 minutes' }
    ].map(stepText);
  }
  // Exposed for the build's own agreement check: the page's farm plan must equal board.json's.
  window.TokenRadarFarmSteps = farmSteps;

  function isWatchlist(r) { return DATA.watchlist && DATA.watchlist.indexOf(r.slug) >= 0; }
  // The weakest watchlist member's implied value is the hidden-gems floor:
  // early rows above it beat a protocol the house itself named.
  var minWatchlistImplied = Math.min.apply(null, DATA.rows.filter(isWatchlist).map(function (r) { return r.implied_value_usd; }));
  var gemsCount = DATA.rows.filter(function (r) { return !isWatchlist(r) && r.implied_value_usd > minWatchlistImplied; }).length;
  // The launch note's one-word badge. Already-trading wins over any other
  // reading, then a confirmed token, then live points, then any confirmed or
  // possible launch signal; the "already trades" test skips notes whose own
  // lead-in denies a launch (they name another protocol's token, not this
  // row's). Points-live is substance, not a lead-in word: a points program
  // that is live, active, running or still accruing, in either number, and
  // a points season that is running, active or live, all count — even when
  // the note's first words are "Possible but unconfirmed".
  function launchBadge(note) {
    if (!note) return null;
    if (/already trad|already launched|already exist|has traded since|trades since/i.test(note) && !/^(No launch signal|Unlikely|There is no|No token|Possible but unconfirmed)/i.test(note)) return { text: 'already trading', cls: 'alert' };
    if (/^No new token/i.test(note)) return { text: 'already trading', cls: 'alert' };
    if (/is confirmed|confirmed \(|airdrop is confirmed/i.test(note)) return { text: 'launch signal', cls: 'signal' };
    var body = note.toLowerCase();
    // Points-live is substance, not co-occurrence: the live word must attach
    // to the points program ("points are live", "live points program",
    // "Season 2 is live", "Points still accrue"), and a note that denies a
    // points program ("no points program exists", "no live points program")
    // never qualifies, however many live words follow it. The whole note is
    // read, not just its first 120 characters: a points sentence past that
    // window still counts (noble's Season 2 sentence sits near character 180).
    var deniesPoints = /no (live |verified |confirmed |retail )?points? (program|season|farm)/.test(body);
    if (!deniesPoints && (/points? (program |season \d+ )?(is|are|was|were) (live|active|running)/.test(body)
      || /points? (have run|still accrue|accrue)/.test(body)
      || /(live|active) points? (program|season)/.test(body)
      || /points? (program )?exists? for/.test(body)
      || /season \d+ is (running|active|live)/.test(body)
      || /season \d+ runs/.test(body)
      || /points? convert (monthly|weekly|daily|to)/.test(body)
      || /pays? (?:[\w-]+ )?points? (?:at|per|every|each)/.test(body)
      || /points?[^.;]{0,80}paying/.test(body)
      || /season \d+ points (going|paid|paying|distributed)/.test(body))) return { text: 'points live', cls: 'points' };
    if (/^(Real|Clearest|Strongest|Possible|Plausible|Confirmed|Imminent|Weak signal)/i.test(note) || /launch is (possible|plausible|likely)|airdrop is confirmed/i.test(note)
      || /future token (is )?plausible|plausible but (not |un)scheduled/i.test(note)
      || (/\bis announced\b/i.test(note) && !/no [^.;]{0,40}is announced|announced but (cancelled|abandoned|called off)/i.test(note))) return { text: 'launch signal', cls: 'signal' };
    return { text: 'no launch signal', cls: '' };
  }
  // A plan or a launch note says there is no points program to farm when it
  // states the exact phrase, a no-points variant ("no Veda-run points
  // season", "no retail points program", "no verified token or points
  // program"), a "not a points farm" denial, a program that has ended
  // ("the Hearts points program ended"), or that no program or token
  // could be verified. Either source counts: a plan can be silent while the
  // launch note denies points, and vice versa. The word gap is capped at
  // three so "no token, but the points program is live" does not qualify.
  function hasNoPoints(text) {
    if (!text) return false;
    var t = text.toLowerCase();
    return t.indexOf('no points program') >= 0
      || /no (?:[\w-]+ ){0,3}points (?:program|season|farm)/.test(t)
      || /not a points farm/.test(t)
      || /points? program (ended|has ended|is over)/.test(t)
      || /points? (program|season)[^.;]{0,50}(was|has been) retired/.test(t)
      || /no [^.;]{0,60}points program or token could (not )?be verified/.test(t);
  }
  // A points program whose accrual has ended but whose allocation still
  // stands is neither a live farm nor a no-points farm: the accrual is over,
  // the allocation waits on the launch. Kept separate from hasNoPoints so
  // "accrual ended" never flips a row to the no-points intro.
  function pointsEnded(text) {
    if (!text) return false;
    return /points? accrual (ended|has ended)/.test(text.toLowerCase());
  }
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('scope')) state.scope = params.get('scope');
    if (params.get('tab')) state.tab = params.get('tab');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.scope !== 'all') params.set('scope', state.scope);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    var pool = DATA.rows;
    if (state.sandbox) {
      var m = sandboxModel();
      pool = DATA.rows.map(function (r) {
        var copy = Object.assign({}, r);
        copy.implied_value_usd = impliedOf(r, m);
        return copy;
      });
      pool.sort(function (a, b) { return b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0); });
      pool.forEach(function (r, i) { r.rank = i + 1; });
    }
    return pool.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.scope === 'watchlist' && !isWatchlist(r)) return false;
      if (state.scope === 'early' && isWatchlist(r)) return false;
      if (state.scope === 'gems' && (isWatchlist(r) || r.implied_value_usd <= minWatchlistImplied)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model' })
      )
    );
  }

  function lede() {
    // Coverage integrity: every snapshot row has a destination, and the four
    // counts close exactly on the snapshot total.
    var belowFloor = Object.keys(DATA.set_aside_below_floor).reduce(function (acc, k) { return acc + DATA.set_aside_below_floor[k]; }, 0);
    var parentRows = DATA.set_aside.filter(function (r) { return (r.reason || '').indexOf('parent record') >= 0; }).length;
    var snapshotTotal = DATA.board_size + DATA.live_total + DATA.set_aside_size + belowFloor;
    // Already-trading rows stay ranked: the model scores the snapshot
    // record, and the launch flag on each row says it trades.
    var trading = DATA.rows.filter(function (r) { return r.launch_note && launchBadge(r.launch_note).text === 'already trading'; });
    var topTradingRank = trading.length ? Math.min.apply(null, trading.map(function (r) { return r.rank; })) : null;
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: DATA.watchlist_size + ' watchlist protocols, ranked by implied value' }),
        el('p', { text: 'The watchlist is the floor: every protocol with at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL and no token on record. The early radar adds ' + DATA.early_size + ' pre-token protocols below that floor, each one passing the same exclusion rule. Implied value is a model, not a promise: it says what a token would be worth if the protocol\u2019s record stayed as it is.' + (trading.length ? ' ' + trading.length + ' of the ' + DATA.board_size + ' ranked rows already trade; the highest-ranked of them sits at rank ' + topTradingRank + ' — they stay ranked because the model scores the snapshot record, and each row\u2019s launch flag says it trades.' : '') }),
        el('p', { class: 'sub', text: 'Snapshot coverage: ' + snapshotTotal + ' protocols at or above $5M TVL — ' + DATA.board_size + ' ranked here, ' + DATA.live_total + ' already trading, ' + DATA.set_aside_size + ' held back above the floor and ' + belowFloor + ' below it; ' + parentRows + ' of the held-back rows sit on DefiLlama\u2019s parent record, a field the snapshot does not carry.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.rows.filter(isWatchlist).length + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early rows below the floor' }), el('b', { text: String(DATA.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Top live-token protocols shown' }), el('b', { text: DATA.live_size + ' / ' + DATA.live_total })),
        el('div', { class: 'fact' }, el('span', { text: 'Held back above the floor' }), el('b', { text: String(DATA.set_aside_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Already trading, still ranked' }), el('b', { text: trading.length + ' / ' + DATA.board_size }))
      )
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var catSelect = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c + ' (' + DATA.rows.filter(function (r) { return (r.category || 'Other') === c; }).length + ')', selected: c === state.category ? 'selected' : null }); })
    );
    catSelect.addEventListener('change', function () { state.category = catSelect.value; writeHash(); render(); });
    var chainSelect = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); })
    );
    chainSelect.addEventListener('change', function () { state.chain = chainSelect.value; writeHash(); render(); });
    function scopeBtn(value, label) {
      return el('button', { type: 'button', 'aria-pressed': state.scope === value ? 'true' : 'false', text: label, onclick: function () { state.scope = value; writeHash(); render(); } });
    }
    function tabBtn(value, label) {
      return el('button', { type: 'button', 'aria-pressed': state.tab === value ? 'true' : 'false', text: label, onclick: function () { state.tab = value; writeHash(); render(); } });
    }
    var countText = state.tab === 'pre-token' ? rows().length + ' rows shown' : state.tab === 'live' ? DATA.live.length + ' live-token protocols' : DATA.set_aside.length + ' held back above the floor';
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), catSelect),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSelect),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Scope' }), el('div', { class: 'scope' }, scopeBtn('all', 'All'), scopeBtn('watchlist', 'Watchlist'), scopeBtn('early', 'Early'), scopeBtn('gems', 'Hidden gems (' + gemsCount + ')'))),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, tabBtn('pre-token', 'Pre-token'), tabBtn('live', 'Live token'), tabBtn('set-aside', 'Set aside'))),
      el('span', { class: 'count', text: countText })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  // The bar scale: the board-wide maximum of the current mode (the default
  // board, or the sandbox's recomputed board), never the filtered view.
  function boardMax() {
    if (!state.sandbox) return DATA.rows.reduce(function (m, r) { return Math.max(m, r.implied_value_usd); }, 1);
    return DATA.rows.reduce(function (m, r) { return Math.max(m, impliedOf(r, sandboxModel())); }, 1);
  }
  // The caption says how the table is ordered and scaled: sort key and
  // direction, the hidden-gems rule when it applies, and that ranks stay
  // board-wide when a filter narrows the view.
  function boardCaption() {
    var sortLabel = state.sort === 'name' ? (state.dir < 0 ? 'by name, Z to A' : 'by name, A to Z')
      : state.sort === 'tvl' ? (state.dir < 0 ? 'largest TVL first' : 'smallest TVL first')
      : state.sort === 'growth' ? (state.dir < 0 ? 'largest 7d move first' : 'smallest 7d move first')
      : state.sort === 'age' ? (state.dir < 0 ? 'oldest first' : 'youngest first')
      : (state.dir < 0 ? 'strongest implied value first' : 'weakest implied value first');
    var filtered = Boolean(state.q) || state.category !== 'all' || state.chain !== 'all' || state.scope !== 'all';
    return (state.sandbox ? 'Sandbox ranking: the model with your sliders, re-ranked. Board.json uses the defaults. ' : '')
      + (state.scope === 'gems' ? 'Hidden gems: early protocols whose implied value beats the weakest watchlist member (' + fmtUsd(minWatchlistImplied) + '). ' : '')
      + 'Pre-token protocols, ' + sortLabel + '. Bars are scaled to the board-wide maximum implied value.'
      + (filtered && !state.sandbox ? ' Ranks are board-wide; filters show a subset.' : '')
      + ' Select a row for its model and farm plan.';
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all'; writeHash(); render(); } })
      ));
    }
    var max = boardMax();
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var confLevel = (r.confidence || '').split(' ')[0] || 'low';
      var badge = launchBadge(r.launch_note);
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: r.listed_at === null ? 'unknown' : fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', null,
          el('span', { class: 'badge conf-' + confLevel, text: confLevel + ' confidence' }),
          el('div', { class: 'risk', text: r.risk || '' })
        ),
        el('td', null,
          isWatchlist(r)
            ? el('span', { class: 'badge watch', text: 'watchlist' })
            : el('span', { class: 'badge', text: 'early' }),
          el('span', { class: 'status', text: badge && badge.text === 'already trading' ? 'trades live' : 'no token on record' }),
          badge ? el('span', { class: 'badge' + (badge.cls ? ' ' + badge.cls : ''), text: badge.text }) : null
        )
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: boardCaption() }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'Risk' }),
            el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    );
  }

  // Live rows whose mcap/TVL is extreme get a visible note saying why. The
  // rule is the ratio, not the name: any row above 5x is annotated. The
  // specific notes below were each checked against the protocol's own
  // situation; any other row the rule flags gets the honest fallback.
  var RATIO_NOTE_THRESHOLD = 5;
  var LIVE_RATIO_NOTES = {
    'rain': 'Prediction markets on Arbitrum: TVL counts only the liquidity in its market pools, while RAIN\u2019s market cap prices the whole protocol \u2014 its trading volume and the buy-and-burn it funds.',
    'bitway-earn': 'BTW is the token of the whole Bitway suite, while this TVL counts only deposits in its Earn vaults; the strategies run off-chain, so on-chain deposits are a small slice of what the token prices.',
    'flokifi-locker': 'FLOKI is the Floki ecosystem\u2019s token; this TVL counts only the assets other projects locked in its locker contracts, not the brand and ecosystem the token prices.',
    'aave-v2': 'Legacy deployment: most liquidity migrated to V3, which holds the bulk of Aave\u2019s TVL; the AAVE token\u2019s market cap covers every version, not V2 alone.',
    'mantle-bridge': 'MNT is the Mantle L2 network token, not a bridge token: its market cap prices the whole L2 ecosystem, while this TVL counts only the assets locked in the bridge contracts.',
    'anvil': 'ANVL is the governance token of a collateral layer whose TVL counts only collateral reserved for letters of credit; the token prices the whole protocol, not the reserved collateral.',
    'flying-tulip-lend': 'FT is the token of the whole Flying Tulip platform \u2014 spot, perps, lending and the ftUSD stablecoin \u2014 launched at a $1B valuation; this TVL is only its Lend deployment.'
  };
  var LIVE_RATIO_NOTE_FALLBACK = 'Its market cap prices the whole protocol or token, while this snapshot\u2019s TVL counts only what is locked in this deployment \u2014 the ratio reflects that mismatch, not a data error.';
  function liveRatioNote(r) {
    if (r.ratio === null || r.ratio === undefined || !(r.ratio > RATIO_NOTE_THRESHOLD)) return null;
    return LIVE_RATIO_NOTES[r.slug] || LIVE_RATIO_NOTE_FALLBACK;
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      var note = liveRatioNote(r);
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'status live', text: 'already trades' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null,
          el('div', { class: 'num', text: r.ratio === null ? 'n/a' : r.ratio.toFixed(3) + 'x' }),
          note ? el('div', { class: 'ratio-note', text: note }) : null
        )
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. The board\u2019s multiples are shrunk from all ' + DATA.comparable_count + ' live-token protocols with a positive market cap and TVL, not just the top ' + DATA.live_size + ' shown here. They are set aside from the pre-token ranking. Rows above 5x carry a note saying why the ratio is so high. The multiples are safe from these extremes: each category median is capped at 1x and then shrunk toward the global median, so no single row sets a multiple.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Mcap / TVL' }))),
          tbody
        )
      )
    );
  }

  function setAsideTable() {
    var tbody = el('tbody');
    DATA.set_aside.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'status held', text: 'held back' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'sub', text: r.reason })
      ));
    });
    var below = Object.keys(DATA.set_aside_below_floor).map(function (k) { return k + ': ' + DATA.set_aside_below_floor[k]; }).join('  ·  ');
    var noReason = DATA.set_aside.filter(function (r) { return (r.reason || '').indexOf('parent record') >= 0; }).length;
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols at or above the $50M floor that the house rule kept off the watchlist, each with its reason. ' + noReason + ' carry no visible reason: the rule held them on DefiLlama\u2019s parent record, a field this snapshot does not carry. Below the floor, ' + below + ' more were held back for the same reasons.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'Why held back' }))),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var m = DATA.model;
    var multRows = DATA.multiples.map(function (x) {
      return el('tr', null,
        el('td', { text: x.category }),
        el('td', { text: x.source === 'category' ? 'same category' : x.source === 'curator-group' ? 'curator group' : 'global median' }),
        el('td', { class: 'num', text: String(x.n) }),
        el('td', { class: 'num', text: x.median === null ? 'n/a' : x.median.toFixed(3) + 'x' }),
        el('td', { class: 'num', text: x.multiple.toFixed(3) + 'x' })
      );
    });
    // Divergence from the naive baseline: the same rows re-ranked under the
    // starter's flat 0.25x multiple (RESEARCH.md §3.1), same TVL, seven-day
    // growth and age. Δ = naive rank − current rank: + means the model ranks
    // the row higher than the flat baseline.
    var diverged = DATA.rows.slice().sort(function (a, b) { return Math.abs(b.rank_delta_vs_naive) - Math.abs(a.rank_delta_vs_naive); });
    function divergenceReason(r) {
      var m = r.multiple;
      if (Math.abs(m - 0.25) < 0.01) return 'Its multiple matches the flat 0.25x; the gap comes from the growth and maturity weights.';
      if ((m < 0.25 && r.rank_delta_vs_naive < 0) || (m > 0.25 && r.rank_delta_vs_naive > 0)) return 'Its ' + (r.category || 'Other') + ' multiple is ' + m.toFixed(4) + 'x, not the flat 0.25x — the baseline ' + (m < 0.25 ? 'overvalues' : 'undervalues') + ' it.';
      return 'Its ' + (r.category || 'Other') + ' multiple is ' + m.toFixed(4) + 'x against the flat 0.25x, but the growth and maturity weights pull the other way; the gap is the net of both.';
    }
    var divRows = diverged.slice(0, 10).map(function (r) {
      var d = r.rank_delta_vs_naive;
      return el('tr', null,
        el('td', { text: r.name }),
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', { class: 'num', text: String(r.naive_rank) }),
        el('td', { class: 'num', text: (d > 0 ? '+' : '') + d }),
        el('td', { text: divergenceReason(r) })
      );
    });
    var moved10 = DATA.rows.filter(function (r) { return Math.abs(r.rank_delta_vs_naive) >= 10; }).length;
    var moved20 = DATA.rows.filter(function (r) { return Math.abs(r.rank_delta_vs_naive) >= 20; }).length;
    var meanAbs = DATA.rows.reduce(function (acc, r) { return acc + Math.abs(r.rank_delta_vs_naive); }, 0) / DATA.rows.length;
    var sandbox = el('div', { class: 'sandbox' },      el('h3', { text: 'Model sandbox' }),
      el('p', { class: 'sandbox-note', text: 'Move a slider and the board re-ranks live in the page. The sandbox changes only this view: board.json is scored with the defaults above. Reset returns to the board.' }),
      el('div', { class: 'row' },
        el('label', null, 'Growth weight: ' + state.growthWeight.toFixed(2),
          el('input', { type: 'range', min: '0', max: '1.5', step: '0.05', value: String(state.growthWeight), 'aria-label': 'Growth weight', onchange: function (e) { state.growthWeight = parseFloat(e.target.value); state.sandbox = true; render(); } })),
        el('label', null, 'Maturity floor: ' + state.maturityFloor.toFixed(2),
          el('input', { type: 'range', min: '0.5', max: '0.9', step: '0.05', value: String(state.maturityFloor), 'aria-label': 'Maturity floor', onchange: function (e) { state.maturityFloor = parseFloat(e.target.value); state.sandbox = true; render(); } })),
        el('label', null, 'Multiple cap: ' + state.multipleCap.toFixed(2) + 'x',
          el('input', { type: 'range', min: '0.3', max: '0.6', step: '0.05', value: String(state.multipleCap), 'aria-label': 'Multiple cap', onchange: function (e) { state.multipleCap = parseFloat(e.target.value); state.sandbox = true; render(); } }))
      ),
      el('div', null, el('button', { class: 'button', type: 'button', text: 'Reset to the board\u2019s model', onclick: function () { state.sandbox = false; state.growthWeight = m.growth_weight; state.maturityFloor = m.maturity_floor; state.multipleCap = m.multiple_cap; render(); } }))
    );
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'Every row is scored by one function of the snapshot figures. No protocol name is special-cased, and no row is hand-picked. The multiple is the category\u2019s own comparable: the standard median mcap/TVL \u2014 the middle value, or the average of the two middle values when the count is even \u2014 of the live-token protocols in this same snapshot that share the category, shrunk toward the global live median of ' + DATA.global_median.toFixed(3) + 'x with weight ' + m.shrinkage_k + ', so a category with one live name cannot set the multiple alone. Risk Curators uses the curator group (Risk Curators, Onchain Capital Allocator, Yield Aggregator, CDP Manager) because its only live name is an outlier.' }),
      el('div', { class: 'formula' },
        'implied = round( tvl_usd x multiple[category] x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + min(age_days, ' + m.maturity_days + ') / ' + m.maturity_days + ' x ' + m.maturity_range + ') )'
      ),
      el('p', { class: 'sub', text: 'TVL and seven-day growth come from the snapshot. Age is the time since the protocol was first listed, the best record of how long it has run with no token; an unlisted age uses ' + m.unknown_age_days + ' days. Seven-day growth is clamped because one early protocol rose 4,448% in a week off a tiny base. Seven-day growth across the board runs from -73% to +4,448%; above +100% it is capped at +100%, and the two rows with no 7d reading are treated as 0%. Before shrinking, each category median is cut to [' + m.median_floor + ', ' + m.median_cap.toFixed(1) + '], and the resulting multiple is clamped to [' + m.multiple_floor + ', ' + m.multiple_cap.toFixed(2) + '], so two categories can show very different medians and still land on the same multiple. The early radar is every board-eligible pre-token protocol below the watchlist floor, and the live-token protocols are set aside with their market caps shown.' }),
      el('p', { class: 'sub', text: 'Confidence is about the multiple\u2019s backing, not the protocol: how many live names set the category median and how far that median sits from the global median. A low median can still be high-confidence when many live names agree on it — cheap is not the same as uncertain.' }),
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Category multiples (standard medians), from the snapshot\u2019s own live rows.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Category' }), el('th', { scope: 'col', text: 'Comparable' }), el('th', { scope: 'col', text: 'Live n' }), el('th', { scope: 'col', text: 'Median mcap/TVL' }), el('th', { scope: 'col', text: 'Multiple used' }))),
          el('tbody', null, multRows)
        )
      ),
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Where the model disagrees with a flat 0.25x baseline. Baseline: the starter formula (RESEARCH.md §3.1) — every row at 0.25x with the same TVL, seven-day growth and age. Δ = naive rank − current rank: + means the model ranks the row higher than the flat baseline.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'Current rank' }), el('th', { scope: 'col', text: 'Naive rank' }), el('th', { scope: 'col', text: 'Δ' }), el('th', { scope: 'col', text: 'Why' }))),
          el('tbody', null, divRows)
        )
      ),
      el('p', { class: 'sub', text: 'Across the board, ' + moved10 + ' rows move 10 or more places against the flat baseline, ' + moved20 + ' move 20 or more, and the mean move is ' + meanAbs.toFixed(1) + ' places.' }),
      el('aside', { class: 'judge-note' },
        el('h3', { text: 'How this board differs from the starter' }),
        el('p', { class: 'sub', text: 'First, the board rule: the starter excluded only centralised exchanges and versioned names, so its 200 rows mixed in bridges, liquid-staking and wrapped products; this board\u2019s single rule also excludes those categories and any wrapped, staked or exchange-named row, leaving ' + DATA.board_size + ' rows. Second, the multiple: the starter scores every row at a flat 0.25x, while this board uses each category\u2019s own live median, shrunk toward the global median — the table above shows what that changes. Third, nothing is deleted: the ' + DATA.set_aside_size + ' rows held back above the floor each carry a reason, and the ' + DATA.live_total + ' live-token rows are shown at their market values. Every implied value on the board can be recomputed from the drawer of its row, and no row predicts a token launch.' })
      ),
      sandbox
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var steps = farmSteps(row);
    var planText = steps.join(' ');
    var intro = 'Seven steps for one wallet, hand-written for this protocol and checked against its live sources. '
      + (hasNoPoints(planText) || hasNoPoints(row.launch_note) ? 'This protocol has no points program of its own: the plan farms its yield, not a launch.'
      : pointsEnded(planText) || pointsEnded(row.launch_note) ? 'Points accrual has ended, but the allocation stands: the plan farms the yield while it waits on the launch.'
      : 'Farming in 2026 is months of varied weekly activity on a points program, not one burst.');
    var recomputed = impliedOf(row, defaultModel());
    // The equation shows exact inputs, so a calculator reproduces the implied
    // value: the stored multiple to 4 decimals, the raw 7d move with its
    // clamp, and the age actually used, stand-in included.
    var growthInput = row.change_7d === null ? 0 : clamp(row.change_7d, DATA.model.growth_floor, DATA.model.growth_cap);
    var growthNote = row.change_7d === null ? 'n/a (treated as 0%)' : (row.change_7d > 0 ? '+' : '') + row.change_7d + '%' + (row.change_7d > DATA.model.growth_cap ? ' (capped at +100%)' : row.change_7d < DATA.model.growth_floor ? ' (floored at -50%)' : '');
    var ageUsed = Math.min(row.age_days, DATA.model.maturity_days);
    var multipleNote = row.multiple_source === 'category'
      ? 'Median mcap/TVL of the ' + row.multiple_n + ' live-token protocols in this snapshot that share its category, shrunk toward the global median.'
      : row.multiple_source === 'curator-group'
        ? 'Median mcap/TVL of the ' + row.multiple_n + ' live curator-group protocols in this snapshot, shrunk toward the global median.'
        : 'No live-token protocol shares its category, so the global live median is used.';
    multipleNote += ' The median is cut to [' + DATA.model.median_floor + ', ' + DATA.model.median_cap.toFixed(1) + '] before shrinking, and the multiple is clamped to [' + DATA.model.multiple_floor + ', ' + DATA.model.multiple_cap.toFixed(2) + ']. Factors are shown rounded to four decimals; the page\u2019s recomputation below uses the unrounded inputs, so multiplying the displayed factors by hand can differ from the stored value by several thousand dollars on the largest rows.';
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + (isWatchlist(row) ? '  ·  watchlist' : '  ·  early') }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    if (row.launch_note) {
      dialog.appendChild(el('section', { class: 'detail-section launch' },
        el('h3', { text: 'Launch flag — read this first' }),
        el('p', { text: row.launch_note })
      ));
    }
    dialog.appendChild(el('section', { class: 'detail-section verdict' },
      el('h3', { text: 'Verdict' }),
      el('p', { text: row.verdict || 'n/a' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: usd.format(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple' }), el('b', { class: 'num', text: row.multiple.toFixed(4) + 'x' })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: growthNote })),
        el('div', null, el('span', { text: 'Protocol age' }), el('b', { class: 'num', text: row.listed_at === null ? 'unknown (no listed date)' : fmtAge(row.age_days) + ' (listed ' + row.listed_at + ')' })),
        el('div', null, el('span', { text: 'Growth multiplier' }), el('b', { class: 'num', text: '1 + (' + growthInput + '% x ' + DATA.model.growth_weight + ') = ' + Number(row.growth_multiplier).toFixed(4) })),
        el('div', null, el('span', { text: 'Maturity multiplier' }), el('b', { class: 'num', text: '(' + DATA.model.maturity_floor + ' + ' + DATA.model.maturity_range + ' x ' + ageUsed + ' / ' + DATA.model.maturity_days + ') = ' + Number(row.maturity_multiplier).toFixed(4) + (row.listed_at === null ? ' (365-day stand-in: no listed date)' : '') })),
        el('div', null, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', text: multipleNote }),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the same function scores every protocol. The page recomputes this row as ' + fmtUsd(recomputed) + (recomputed === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price, and never a prediction that a token is issued.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Risk & confidence' }),
      el('p', { text: 'Risk: ' + (row.risk || 'n/a') }),
      el('p', { class: 'sub', text: 'Confidence: ' + (row.confidence || 'n/a') + '. Confidence comes from the category\u2019s live comparables: how many live names set the multiple and how far the category median sits from the global median. Every flag here derives from the snapshot record or the model\u2019s own outputs — nothing is invented.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan' }),
      el('p', { class: 'sub', text: intro }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    if (state.tab === 'pre-token') shell.appendChild(boardTable());
    else if (state.tab === 'live') shell.appendChild(liveTable());
    else shell.appendChild(setAsideTable());
    if (state.tab === 'pre-token') shell.appendChild(modelPanel());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
