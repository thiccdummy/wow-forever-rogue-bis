/* ==========================================================================
   Shadowledger — WoW Forever Rogue BiS
   Vanilla JS. No build step. Reads window.WOW_ROGUE_DATA from data.js.
   ========================================================================== */
(function () {
  'use strict';

  var D = window.WOW_ROGUE_DATA;
  var root = document.getElementById('explorer');
  if (!D || !root || !D.compiled) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:24px;color:#fff">Could not load <code>data.js</code>. Keep index.html, styles.css, app.js and data.js in the same folder.</p>');
    return;
  }

  /* ------------------------------------------------------------------ utils */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function svg(name, cls) { return '<svg class="' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function item(id) { return D.items[String(id)] || { id: id, n: 'Item ' + id, q: 4, lines: [], il: null, slot: '', url: '' }; }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function pctTxt(d) { return d === 0 ? '±0.00%' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + '%'; }
  function hexToRgb(hex) {
    var h = String(hex || '#f0b64a').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
  }
  function storeGet(key, fallback) {
    try { var raw = localStorage.getItem('wfrogue.' + key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem('wfrogue.' + key, JSON.stringify(value)); } catch (e) { /* file:// may block storage */ }
  }

  /* ------------------------------------------------------------------ data shortcuts */
  var SETS = D.sets;
  var ITEMS = D.items;
  var C = D.compiled;
  var SPEC_ORDER = ['combat', 'assassination', 'subtlety'];
  var SPEC_RGB = { combat: '240,182,74', assassination: '224,98,93', subtlety: '181,140,242' };
  var SPEC_ICON = { combat: 'swords', assassination: 'dagger', subtlety: 'eye' };
  var SPEC_GOALS = {};
  SPEC_ORDER.forEach(function (k) { SPEC_GOALS[k] = Object.keys(C[k].goals); });
  var GOAL_BTN = { t1: 'Tier 1 Raid', pre: 'Pre-Raid', budget: 'Budget' };
  var CAT_META = {
    raid: { label: 'Raid', cls: 'raid' }, tier: { label: 'Token', cls: 'tier' }, token: { label: 'Token', cls: 'token' },
    crafted: { label: 'Crafted', cls: 'crafted' }, dungeon: { label: 'Dungeon', cls: 'dungeon' },
    quest: { label: 'Quest', cls: 'quest' }, world: { label: 'BoE / AH', cls: 'world' },
    vendor: { label: 'Vendor', cls: 'vendor' }, rep: { label: 'Reputation', cls: 'rep' },
    pvp: { label: 'PvP', cls: 'pvp' }, other: { label: 'Other', cls: 'other' }
  };
  var CAT_ORDER = ['raid', 'tier', 'crafted', 'dungeon', 'world', 'vendor', 'rep', 'quest', 'pvp', 'other'];
  var CAT_GROUP_TITLE = {
    raid: 'Raid drops', tier: 'Tier tokens', crafted: 'Crafted / Auction House', dungeon: 'Dungeons',
    world: 'BoE / world drops', vendor: 'Vendors & badges', rep: 'Reputation', quest: 'Quest rewards', pvp: 'PvP', other: 'Other'
  };

  /* ------------------------------------------------------------------ state */
  var state = {
    spec: 'combat',
    goal: 't1',
    movesSpec: 'subtlety',
    combo: storeGet('combo', {}) || {},
    horde: storeGet('horde', false) === true,
    openAlts: {},
    checks: {},
    raid: D.raids[0].id,
    planner: Object.assign({ routes: { Head: 'token', Shoulders: 'token', Chest: 'none', Hands: 'none', Legs: 'craft', Feet: 'token' }, seedPod: false }, storeGet('planner', {}))
  };
  function checkKey(spec, goal) { return spec + '.' + goal; }
  SPEC_ORDER.forEach(function (spec) {
    SPEC_GOALS[spec].forEach(function (goal) {
      var key = checkKey(spec, goal);
      var saved = storeGet('check.' + key, []);
      var valid = {};
      C[spec].goals[goal].slots.forEach(function (sl) { valid[sl.slot] = true; });
      var set = {};
      (Array.isArray(saved) ? saved : []).forEach(function (k) { if (valid[k]) set[k] = true; });
      state.checks[key] = set;
    });
  });
  if (SPEC_GOALS[state.spec].indexOf(state.goal) === -1) state.goal = 't1';

  function activeGoalObj() { return C[state.spec].goals[state.goal]; }
  function activeSetId() { return activeGoalObj().baseSet; }
  function goalKey() { return checkKey(state.spec, state.goal); }
  function saveChecks() { storeSet('check.' + goalKey(), Object.keys(state.checks[goalKey()] || {})); }
  function checkCount() {
    var c = state.checks[goalKey()] || {};
    var n = 0;
    activeGoalObj().slots.forEach(function (sl) { if (c[sl.slot]) n++; });
    return n;
  }
  function activeCombo() {
    var goal = activeGoalObj();
    var key = state.spec + '|' + state.goal;
    var id = state.combo[key];
    for (var i = 0; i < goal.combos.length; i++) if (goal.combos[i].id === id) return goal.combos[i];
    return goal.combos[0];
  }
  /* Base slots with the selected weapon combo applied to Main hand / Off hand. */
  function getSlots() {
    var goal = activeGoalObj();
    var combo = activeCombo();
    return goal.slots.map(function (sl) {
      if (sl.slot === 'Main hand') {
        var e = combo.mhEntry;
        return { slot: sl.slot, alts: [], combo: true, weapon: true,
          best: { id: e.id, delta: 0, cat: e.cat, how: e.how, rate: e.rate, rateKind: e.rateKind, note: 'Combo: ' + combo.label, picked: sl.best.picked, tokens: [] } };
      }
      if (sl.slot === 'Off hand') {
        var o = combo.ohEntry;
        var note = combo.subIdOH ? '' : '';
        return { slot: sl.slot, alts: [], combo: true, weapon: true,
          best: { id: o.id, delta: 0, cat: o.cat, how: o.how, rate: o.rate, rateKind: o.rateKind, note: note, picked: sl.best.picked, subId: combo.subIdOH || null } };
      }
      return sl;
    });
  }

  /* ------------------------------------------------------------------ formatting helpers */
  function normalizeTalents(t) {
    var m = String(t || '').match(/(\d+\s*\/\s*\d+\s*\/\s*\d+)/);
    return m ? m[1].replace(/\s+/g, '') : '';
  }
  function prettyWeapon(w) {
    var s = String(w || '');
    if (!s) return '';
    var sp = s.indexOf(' ');
    var hand = sp === -1 ? s : s.slice(0, sp);
    var type = sp === -1 ? '' : s.slice(sp + 1);
    var map = { MainHand: 'Main hand', OffHand: 'Off hand', OneHand: 'One-hand', TwoHand: 'Two-hand', Ranged: 'Ranged' };
    var h = map[hand] || hand;
    return (h + ' ' + type.toLowerCase()).trim();
  }
  function statLines(it) {
    var out = [];
    (it.lines || []).forEach(function (l) {
      var m;
      if ((m = l.match(/^\+(\d+) (.+)$/))) {
        var name = m[2].replace('Agility', 'Agi').replace('Stamina', 'Sta').replace('Strength', 'Str').replace('Intellect', 'Int').replace('Spirit', 'Spi');
        out.push('+' + m[1] + ' ' + name);
      } else if ((m = l.match(/chance to hit by ([\d.]+)%/))) {
        if (out.indexOf('+' + m[1] + '% hit') === -1) out.push('+' + m[1] + '% hit');
      } else if ((m = l.match(/chance to get a critical strike by ([\d.]+)%/))) {
        out.push('+' + m[1] + '% crit');
      } else if ((m = l.match(/Reduces chance to be Dodged or Parried by ([\d.]+)%/))) {
        out.push('+' + m[1] + '% dodge/parry');
      } else if ((m = l.match(/^\+?(\d+) Attack Power/))) {
        out.push('+' + m[1] + ' AP');
      } else if ((m = l.match(/^\(([\d.]+) damage per second\)/))) {
        out.unshift(m[1] + ' DPS');
      } else if ((m = l.match(/^Speed ([\d.]+)/))) {
        out.splice(out.length ? 1 : 0, 0, m[1] + ' speed');
      }
    });
    return out;
  }
  function itemMeta(it, slotName) {
    var parts = [];
    if (it.il) parts.push('ilvl ' + it.il);
    var w = prettyWeapon(it.weapon);
    if (w) parts.push(w); else if (slotName) parts.push(slotName);
    var st = statLines(it).filter(function (x) { return !/ DPS$| speed$/.test(x); });
    return parts.concat(st).join(' · ');
  }
  /* Drop-rate / acquisition lookup for sections outside the explorer (raids, weapons, trinkets). */
  var RATE_BY_ID = null;
  function rateMap() {
    if (RATE_BY_ID) return RATE_BY_ID;
    RATE_BY_ID = {};
    SPEC_ORDER.forEach(function (spec) {
      Object.keys(C[spec].goals).forEach(function (gk) {
        C[spec].goals[gk].slots.forEach(function (sl) {
          [sl.best].concat(sl.alts || []).forEach(function (e) {
            if (e && e.id && e.rate && !RATE_BY_ID[e.id]) RATE_BY_ID[e.id] = { rate: e.rate, rateKind: e.rateKind || 'unk' };
          });
        });
      });
    });
    return RATE_BY_ID;
  }
  function rateOf(id, sourceText) {
    var m = rateMap()[id];
    if (m) return m;
    var it = ITEMS[String(id)] || {};
    var dm = String(it.drop || '').match(/\(([\d.]+)%\)/);
    if (dm) return { rate: dm[1] + '%', rateKind: 'rng' };
    var s = sourceText || '';
    if (/pix xizzix|reals|badge/i.test(s)) return { rate: 'Vendor', rateKind: 'guar' };
    if (/^quest|turn in|tribute chest|darkmoon faire/i.test(s)) return { rate: 'Quest reward', rateKind: 'guar' };
    if (/craft|blacksmithing|leatherworking/i.test(s)) return { rate: 'Crafted', rateKind: 'craft' };
    if (/auction|boe/i.test(s)) return { rate: 'AH / world', rateKind: 'gold' };
    return { rate: 'Not recorded', rateKind: 'unk' };
  }

  function pickNote(goal, b) {
    var total = goal.sources.length;
    var picked = b.picked || [];
    if (goal.key === 'budget') return { cls: 'chip-green', text: 'Budget pick' };
    if (picked.length >= total) return { cls: 'chip-green', text: total > 1 ? 'All ' + total + ' lists agree' : 'Sim pick' };
    if (picked.length >= 2) return { cls: 'chip-gold', text: 'Split pick · ' + picked.length + '/' + total + ' lists' };
    return { cls: 'chip-gold', text: 'MythicSim pick' };
  }

  /* ------------------------------------------------------------------ icons & chips */
  function iconHTML(it, size) {
    var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
    var name = String(it.n || '?').replace(/[^A-Za-z0-9]/g, '');
    var letter = (name[0] || '?').toUpperCase();
    var img = it.i ? '<img src="https://wow.zamimg.com/images/wow/icons/medium/' + esc(it.i) + '.jpg" alt="" loading="lazy" onerror="this.remove()">' : '';
    return '<span class="icon q' + q + (size ? ' ' + size : '') + '"><span class="icon-mono">' + letter + '</span>' + img + '</span>';
  }
  function tipSpan(id, text, cls) {
    return '<span class="tip ' + (cls || '') + '" tabindex="0" data-tip="' + esc(id) + '">' + esc(text) + '</span>';
  }
  function catBadge(cat) {
    var m = CAT_META[cat] || CAT_META.other;
    return '<span class="cat cat-' + m.cls + '">' + m.label + '</span>';
  }
  function rateChip(rate, kind) {
    var k = kind || 'unk';
    var suffix = k === 'rng' && /%$/.test(String(rate)) && String(rate).indexOf('%') === String(rate).length - 1 ? ' drop' : '';
    return '<span class="rate rate-' + k + '" title="Drop chance / how to obtain">' + esc(rate) + suffix + '</span>';
  }
  function tagChips(tags) {
    return (tags || []).map(function (t) {
      var cls = /horde/i.test(t) ? 'chip-red' : (/alliance/i.test(t) ? 'chip-blue' : 'chip-mut');
      return '<span class="chip ' + cls + '">' + esc(t) + '</span>';
    }).join('');
  }

  /* ------------------------------------------------------------------ tooltip */
  var tipEl = $('#tooltip');
  var tipCurrent = null;
  function isMetaLine(l) { return /^(Binds when|Unique|Classes:|Durability|Requires|Sell Price|Item Level|Crafted$)/.test(l); }
  function isEffectLine(l) { return /^(Equip:|Use:|Chance on hit:|Grants|Increases|Improves|Restores)/.test(l); }
  function tipHTML(id) {
    var it = item(id);
    var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
    var h = '<div class="tt-head"><span class="tt-name q' + q + '">' + esc(it.n) + '</span>';
    var sub = [];
    if (it.il) sub.push('Item Level ' + it.il);
    if (it.slot) sub.push(it.slot);
    if (it.weapon) sub.push(prettyWeapon(it.weapon));
    if (sub.length) h += '<div class="tt-sub">' + esc(sub.join(' · ')) + '</div>';
    h += '</div>';
    (it.lines || []).forEach(function (l) {
      var cls = isMetaLine(l) ? 'meta' : (isEffectLine(l) ? 'effect' : 'stat');
      h += '<div class="tt-line ' + cls + '">' + esc(l) + '</div>';
    });
    if (it.drop) h += '<div class="tt-drop">Dropped by ' + esc(it.drop) + '</div>';
    if (it.setName) {
      h += '<div class="tt-set"><b>' + esc(it.setName) + (it.setBonuses && it.setBonuses.length ? ' (' + it.setBonuses.length + ' bonuses)' : '') + '</b>';
      (it.setBonuses || []).forEach(function (b) { h += '<span>' + esc(b) + '</span>'; });
      h += '</div>';
    }
    h += '<div class="tt-foot">Wowhead Forever tooltip data · click the name to open the item page</div>';
    return h;
  }
  function placeTip(x, y) {
    if (!tipEl || !tipEl.classList.contains('show')) return;
    var pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = x + 18, top = y + 16;
    if (left + w + pad > vw) left = x - w - 18;
    if (left < pad) left = pad;
    if (top + h + pad > vh) top = y - h - 14;
    if (top < pad) top = pad;
    tipEl.style.left = Math.round(left) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
  }
  function showTip(id, x, y) {
    if (!tipEl || (!ITEMS[String(id)] && !/^\d+$/.test(String(id)))) return;
    tipCurrent = String(id);
    tipEl.innerHTML = tipHTML(id);
    tipEl.classList.add('show');
    tipEl.setAttribute('aria-hidden', 'false');
    placeTip(x, y);
  }
  function hideTip() {
    if (!tipEl) return;
    tipCurrent = null;
    tipEl.classList.remove('show');
    tipEl.setAttribute('aria-hidden', 'true');
  }
  document.addEventListener('pointerover', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t) showTip(t.getAttribute('data-tip'), e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', function (e) {
    if (tipCurrent) placeTip(e.clientX, e.clientY);
  });
  document.addEventListener('pointerout', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t && !(e.relatedTarget && t.contains(e.relatedTarget))) hideTip();
  });
  document.addEventListener('focusin', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t) {
      var r = t.getBoundingClientRect();
      showTip(t.getAttribute('data-tip'), r.left + Math.min(r.width, 160), r.bottom - 6);
    }
  });
  document.addEventListener('focusout', function (e) {
    if (e.target.closest && e.target.closest('[data-tip]')) hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ------------------------------------------------------------------ hero */
  function renderHero() {
    var rows = D.dps.bis.rows.map(function (r) {
      var rgb = hexToRgb(r.color);
      var hasT1 = r.t1 != null;
      var value = hasT1 ? r.t1 : r.pre;
      var w = Math.max(8, Math.round((value / 1250) * 100));
      return '<div class="snap-row" style="--rgb:' + rgb + '">' +
        '<div class="nm">' + esc(r.spec) + '<small>' + (hasT1 ? esc(r.pct) + ' to Tier 1' : 'no Tier 1 BiS (16 Dec)') + '</small></div>' +
        '<div class="snap-bar"><i style="width:' + w + '%"></i></div>' +
        '<div class="val" style="color:' + esc(r.color) + '">' + fmt(value) + '<small>' + (hasT1 ? 'DPS · Tier 1' : 'DPS · pre-raid') + '</small></div>' +
      '</div>';
    }).join('');
    $('#hero-panel').innerHTML =
      '<div class="snapshot">' +
        '<div class="snap-head"><div><h3>DPS snapshot</h3><p>MythicSim 16 Dec 2026 sims, with trinkets · engine 9ba158bdd</p></div><span class="chip chip-gold">Provisional</span></div>' +
        '<div class="snap-rows">' + rows + '</div>' +
        '<div class="snap-foot"><span>Tier 1 vs pre-raid: Subtlety 1,187 → 1,235 (+4.3%) · Assassination 1,124 → 1,166 (+4.1%) · Combat no Tier 1 BiS list — its tier-list raid build is 1,166 DPS.</span><a href="#dps">Read the caveats →</a></div>' +
      '</div>' +
      '<div class="snap-float">' +
        '<span class="icon sm q5"><span class="icon-mono">B</span></span>' +
        '<div><b>851 DPS</b>Budget pre-raid · Teddys</div>' +
      '</div>';
  }

  /* == APP PART 2 == */
  /* ------------------------------------------------------------------ gear explorer (compiled) */
  function baseSetObj(goal) { for (var i = 0; i < SETS.length; i++) if (SETS[i].id === goal.baseSet) return SETS[i]; return null; }

  function dpsTileHTML(goal, combo) {
    var sub;
    var bs = baseSetObj(goal);
    if (combo && combo.delta !== 0) {
      if (combo.dps != null) {
        return { val: '≈' + fmt(combo.dps), sub: '≈ ' + pctTxt(combo.delta) + ' vs BiS (' + fmt(goal.dps) + ') · ' + combo.label };
      }
      return { val: '—', sub: 'Combo not simmed — ' + combo.label };
    }
    if (goal.dpsSub) sub = goal.dpsSub;
    else if (goal.key === 't1') sub = (bs && bs.vsPre ? bs.vsPre + ' vs pre-raid (' + fmt(bs.preDps) + ')' : 'Tier 1 BiS');
    else if (goal.key === 'pre') sub = 'MythicSim · with trinkets';
    else sub = 'Teddys’ own sim profile';
    return { val: fmt(goal.dps), sub: sub };
  }
  function raceSub(goal) {
    var race = goal.race || '—';
    if (/gnome/i.test(race)) return 'simmed on a Gnome — matches you';
    if (/^any$/i.test(race)) return goal.key === 'budget' ? 'budget list · any race' : 'race-agnostic list';
    return 'simmed as ' + race + ' — see caveats';
  }
  function tallyHidden(goal) {
    var n = 0;
    goal.slots.forEach(function (sl) {
      (sl.alts || []).forEach(function (a) { if ((a.tags || []).indexOf('Horde only') !== -1) n++; });
    });
    return n;
  }
  function hordeNote(hidden) {
    if (hidden === 0) return 'No Horde-only alternatives in this list.';
    return state.horde
      ? 'Showing <b>' + hidden + '</b> Horde-only option' + (hidden === 1 ? '' : 's') + ' — you are Alliance, so plan around the Alliance-friendly rows.'
      : '<b>' + hidden + '</b> Horde-only option' + (hidden === 1 ? '' : 's') + ' hidden for your Alliance rogue.';
  }

  function renderSetHero() {
    var goal = activeGoalObj();
    var sp = D.specInfo[state.spec];
    var combo = activeCombo();
    var total = goal.slots.length;
    var prog = checkCount();
    var pct = Math.round((prog / total) * 100);
    var talents = normalizeTalents(goal.talents) || normalizeTalents(sp.talents) || sp.talents;
    var hidden = tallyHidden(goal);
    var dt = dpsTileHTML(goal, combo);
    var specChips = goal.sources.map(function (s, i) {
      return '<span class="chip ' + (i === 0 ? 'chip-gold' : 'chip-mut') + '">' + (i === 0 ? 'Base · ' : '') + esc(s) + '</span>';
    }).join('');

    var tiles =
      '<div class="stat-tiles stat-tiles-4">' +
        '<div class="stat-tile gold"><div class="st-label">DPS</div><div class="st-val">' + dt.val + '</div><div class="st-sub">' + esc(dt.sub) + '</div></div>' +
        '<div class="stat-tile"><div class="st-label">Hit total</div><div class="st-val">' + goal.hit.total + '<small>%</small></div><div class="st-sub">' + (goal.hit.withPrecision != null ? '+3% Precision → <b>' + goal.hit.withPrecision + '%</b>' : 'gear + set bonuses') + '</div></div>' +
        '<div class="stat-tile"><div class="st-label">Talents</div><div class="st-val" style="font-size:18px">' + esc(talents) + '</div><div class="st-sub">' + esc(raceSub(goal)) + '</div></div>' +
        '<div class="stat-tile track"><div><div class="st-label">Collected</div><div class="st-val" id="set-progress-text">' + prog + '<small>/ ' + total + '</small></div></div><div class="bar"><i id="set-progress-fill" style="width:' + pct + '%"></i></div></div>' +
      '</div>';

    var comboSeg = goal.combos.map(function (c) {
      var d = c.delta;
      var dTxt = d == null ? 'not simmed' : (d === 0 ? 'BiS' : pctTxt(d));
      var cls = c.delta == null ? ' c-unknown' : (c.delta === 0 ? ' c-best' : '');
      return '<button type="button" data-action="combo" data-combo="' + esc(c.id) + '"' + (c.id === combo.id ? ' class="active"' : '') + ' title="' + esc(c.note) + '">' +
        esc(c.label) + '<i class="c-delta' + cls + '">' + dTxt + '</i></button>';
    }).join('');
    var comboNote = combo.note;

    var html = '<div class="set-hero-top"><div>' +
        '<div class="sh-kicker">' + specChips +
          (goal.unconfirmed ? '<span class="chip chip-warn" title="MythicSim could not confirm every drop source for this list">' + goal.unconfirmed + ' drop' + (goal.unconfirmed === 1 ? '' : 's') + ' unconfirmed</span>' : '') +
        '</div>' +
        '<h3>' + esc(goal.title) + '</h3>' +
        '<p class="sh-summary">' + esc(goal.summary) + '</p>' +
      '</div><span class="chip chip-mut">' + esc(goal.sourceLabel || (goal.key === 'budget' ? 'Teddys · 15 Dec 2026' : 'MythicSim · simmed 16 Dec 2026 · provisional')) + '</span></div>' +
      tiles +
      '<div class="variant-bar combo-bar"><b>Weapon combo</b><div class="seg">' + comboSeg + '</div><span class="combo-note">' + esc(comboNote) + '</span></div>' +
      '<div class="hit-note">' + svg('info') + '<span><b>Hit (' + goal.hit.total + '%):</b> ' + esc(goal.hit.note) + '</span></div>' +
      '<div class="toolbar"><div class="toolbar-left">' +
        '<label class="switch"><input type="checkbox" id="horde-toggle"' + (state.horde ? ' checked' : '') + '><span class="switch-ui"></span><span>Show Horde-only alternatives</span></label>' +
        '<span class="hidden-note" id="hidden-note">' + hordeNote(hidden) + '</span>' +
      '</div><div class="toolbar-right">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="reset-checks">Reset checklist</button>' +
      '</div></div>';

    return '<section class="card set-hero" aria-live="polite">' + html + '</section>';
  }

  function altRowHTML(a, i) {
    var it = item(a.id);
    var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
    var isHorde = (a.tags || []).indexOf('Horde only') !== -1;
    var d = a.delta;
    var hasNum = typeof d === 'number';
    var deltaCls = 'delta' + (hasNum ? (d === 0 ? ' tie' : (d <= -1.5 ? ' big' : '')) : ' none');
    var deltaTxt = hasNum ? (d === 0 ? '±0.00% DPS' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + '% DPS') : '—';
    var chips = '';
    if (a.tag) chips += '<span class="chip chip-blue">' + esc(a.tag) + '</span>';
    (a.also || []).forEach(function (t) { chips += '<span class="chip chip-blue">also ' + esc(t) + '</span>'; });
    chips += tagChips(a.tags);
    var note = a.note ? '<span class="alt-note">' + esc(a.note) + '</span>' : '';
    var sub = '';
    if (a.subId) sub = '<span class="alt-note">Substitute: ' + tipSpan(a.subId, item(a.subId).n) + ' (quest Jail Break!, Blackrock Depths)</span>';
    return '<div class="alt-item' + (isHorde ? ' horde' : '') + '">' +
      iconHTML(it, 'sm') +
      '<div class="alt-name"><span class="q' + q + '">' + tipSpan(a.id, it.n) + '</span>' + chips + '</div>' +
      '<span class="' + deltaCls + '" title="' + (hasNum ? 'DPS change if this item is swapped in for the BiS piece' : 'No DPS delta published for this item') + '">' + deltaTxt + '</span>' +
      '<div class="alt-src">' + (it && a.cat ? catBadge(a.cat) : '') + rateChip(a.rate, a.rateKind) + '<span class="src-text">' + esc(a.how || '—') + '</span>' + note + sub + '</div>' +
    '</div>';
  }

  function slotRowHTML(st, slot) {
    var goal = activeGoalObj();
    var b = slot.best;
    var it = item(b.id);
    var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
    var done = !!(state.checks[goalKey()] && state.checks[goalKey()][slot.slot]);
    var sid = goalKey();

    /* item chips */
    var chips = '';
    if (b.picked && b.picked.length) {
      var pn = pickNote(goal, b);
      if (slot.combo) {
        chips += '<span class="chip chip-mut">' + esc(slot.slot) + ' · ' + esc(activeCombo().label) + '</span>';
      } else {
        chips += '<span class="chip ' + pn.cls + '">' + esc(pn.text) + '</span>';
      }
    }
    if (b.unconfirmed) chips += '<span class="chip chip-warn" title="MythicSim flags this drop as unconfirmed">Drop unconfirmed</span>';
    if (b.note) chips += '<span class="chip chip-mut">' + esc(b.note) + '</span>';

    /* source cell */
    var srcTags = tagChips(b.tags);
    var subNote = b.subId ? '<span class="alt-note">Substitute: ' + tipSpan(b.subId, item(b.subId).n) + ' (quest Jail Break!, Blackrock Depths)</span>' : '';

    /* alternatives cell */
    var alts = slot.alts || [];
    var hiddenAlts = alts.filter(function (a) { return (a.tags || []).indexOf('Horde only') !== -1; }).length;
    var visAlts = state.horde ? alts : alts.filter(function (a) { return (a.tags || []).indexOf('Horde only') === -1; });
    var altCell = '';
    var expanded = !!state.openAlts[sid + '|' + slot.slot];
    if (slot.combo) {
      altCell = '<span class="alt-none" title="Use the weapon-combo buttons above to swap both weapons">combo ↕</span>';
    } else if (alts.length) {
      altCell = '<button class="alt-toggle" type="button" data-action="toggle-alts" data-slot="' + esc(slot.slot) + '" aria-expanded="' + (expanded ? 'true' : 'false') + '" title="Show alternatives for ' + esc(slot.slot) + '">' +
        visAlts.length + ' option' + (visAlts.length === 1 ? '' : 's') + ' ' + svg('chev') + '</button>';
    } else {
      altCell = '<span class="alt-none">—</span>';
    }

    var html = '<div class="gear-row' + (done ? ' done' : '') + '" data-slot-row="' + esc(slot.slot) + '">' +
      '<div class="g-check"><label class="check" title="Mark ' + esc(it.n) + ' as collected"><input type="checkbox" data-check-slot="' + esc(slot.slot) + '"' + (done ? ' checked' : '') + ' aria-label="Mark ' + esc(it.n) + ' as collected"><span></span></label></div>' +
      '<div class="g-item">' + iconHTML(it) +
        '<div class="g-item-main">' +
          '<div class="item-name"><span class="slot-tag">' + esc(slot.slot) + '</span><span class="q' + q + '">' + tipSpan(b.id, it.n) + '</span></div>' +
          '<div class="item-meta">' + esc(itemMeta(it, slot.slot)) + '</div>' +
          '<div class="chips">' + chips + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="g-src">' +
        '<div class="src-top">' + catBadge(b.cat) + rateChip(b.rate, b.rateKind) + srcTags + '</div>' +
        '<div class="src-how">' + (b.how ? esc(b.how) : '<span class="small">Source not listed yet</span>') + '</div>' +
        subNote +
      '</div>' +
      '<div class="g-alt">' + altCell + '</div>' +
    '</div>';

    if (expanded) {
      var inner;
      if (visAlts.length) {
        var hiddenVisible = hiddenAlts && state.horde;
        var explain = (goal.key === 'budget' && (state.spec === 'subtlety' || state.spec === 'assassination'))
          ? 'Deltas are our 50,000-iteration one-item sims on the budget base (MythicSim engine 9ba158bdd, 95% CI ≈ ±0.4–0.5 DPS): positive = DPS gained over this budget list. Deltas under ~1 DPS are marked within noise. Blue tags say what kind of swap it is.'
          : '% deltas are MythicSim one-item swaps (negative = DPS lost vs the BiS piece; a swap can break a set bonus). Blue tags show which other guide also picks that item.';
        inner = '<div class="alts-head"><b>Alternatives for ' + esc(slot.slot) + '</b><span>' + explain + '</span></div>' +
          '<div class="alt-list">' + visAlts.map(function (a, i) { return altRowHTML(a, i); }).join('') + '</div>' +
          (hiddenVisible ? '<p class="note" style="margin-top:8px">' + hiddenAlts + ' Horde-only option' + (hiddenAlts === 1 ? ' is' : 's are') + ' now visible — irrelevant for your Alliance rogue.</p>' : '');
      } else {
        inner = '<div class="empty-alts"><span>All alternatives for this slot are Horde-only and currently hidden.</span></div>';
      }
      html += '<div class="alts-row"><div class="alts-inner">' + inner + '</div></div>';
    }
    return html;
  }

  function whereCardHTML(slots) {
    var goal = activeGoalObj();
    var groups = {};
    slots.forEach(function (sl) {
      var b = sl.best;
      var it = item(b.id);
      var key = CAT_META[b.cat] ? b.cat : 'other';
      if (!groups[key]) groups[key] = [];
      groups[key].push({ id: b.id, slot: sl.slot, how: b.how || '', rate: b.rate || '', rateKind: b.rateKind || 'unk', q: it.q });
    });
    var ordered = CAT_ORDER.filter(function (k) { return groups[k] && groups[k].length; });
    var cols = ordered.map(function (k) {
      var rows = groups[k].map(function (x) {
        return '<li><b class="q' + Math.max(0, Math.min(6, Number(x.q == null ? 4 : x.q))) + '">' + tipSpan(x.id, item(x.id).n) + '</b>' +
          '<small>' + esc(x.slot) + ' · ' + esc(x.how) + '</small><span class="wl-rate">' + rateChip(x.rate, x.rateKind) + '</span></li>';
      }).join('');
      return '<div class="where-group"><h5>' + catBadge(k) + CAT_GROUP_TITLE[k] + '<span>' + groups[k].length + (groups[k].length === 1 ? ' item' : ' items') + '</span></h5><ul>' + rows + '</ul></div>';
    }).join('');
    var totalHow = slots.length;
    return '<details class="where-card">' +
      '<summary><span class="wh-left">' + svg('bag') + '<span>Where to get everything in this list <small>· grouped farming plan for all ' + totalHow + ' slots</small></span></span><span style="display:inline-flex;align-items:center;gap:8px"><small>tap to open / close</small>' + svg('chev', 'chev') + '</span></summary>' +
      '<div class="where-body"><div class="where-grid">' + cols + '</div>' +
      '<p class="note" style="margin-top:12px">How to read the chips: <b>' + rateChip('15.27%', 'rng') + '</b> = boss/mob drop chance from Wowhead Forever; <b>' + rateChip('Quest reward', 'guar') + '</b> / <b>' + rateChip('75 Reals', 'guar') + '</b> / <b>' + rateChip('Exalted', 'guar') + '</b> = deterministic reward; <b>' + rateChip('Crafted / AH', 'craft') + '</b> = craft or Auction House; <b>' + rateChip('AH / world', 'gold') + '</b> = BoE world drop; <b>' + rateChip('Not recorded', 'unk') + '</b> = no public drop data yet.</p></div>' +
    '</details>';
  }

  function renderExplorer() {
    var sp = D.specInfo[state.spec];
    var goal = activeGoalObj();
    var slots = getSlots();
    var rgb = SPEC_RGB[state.spec];

    var specTabs = SPEC_ORDER.map(function (k) {
      var info = D.specInfo[k];
      var goals = SPEC_GOALS[k];
      return '<button class="spec-tab' + (state.spec === k ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (state.spec === k ? 'true' : 'false') + '" data-action="spec" data-spec="' + k + '" style="--rgb:' + SPEC_RGB[k] + '">' +
        '<span class="spec-glyph">' + svg(SPEC_ICON[k]) + '</span>' +
        '<span><b>' + esc(info.name) + '</b><small>' + esc(info.sub) + '</small></span>' +
        '<span class="spec-count">' + goals.length + ' list' + (goals.length === 1 ? '' : 's') + '</span>' +
      '</button>';
    }).join('');

    var goalBar = '<div class="goal-bar"><b>Goal</b><div class="seg goal-seg">' + SPEC_GOALS[state.spec].map(function (g) {
      var gg = C[state.spec].goals[g];
      var sub = g === 'budget' ? fmt(gg.dps) + ' DPS · low gold' : (g === 't1' ? 'Raid BiS' : 'Before raids');
      return '<button type="button" data-action="goal" data-goal="' + g + '"' + (state.goal === g ? ' class="active"' : '') + '>' + esc(GOAL_BTN[g]) + '<i>' + esc(sub) + '</i></button>';
    }).join('') + '</div><span class="goal-note">' + esc(goal.key === 'budget' ? 'Teddys’ low-effort list — no Darkmantle, no AV Exalted, no Felstriker.' : (state.goal === 't1' ? 'What to wear once Hyjal, Barrow Deeps and Onyxia are on farm.' : 'The best you can wear before setting foot in a raid.')) + '</span></div>';

    var specBrief = '<div class="card spec-brief" style="--rgb:' + rgb + '">' +
      '<div class="sb-main"><h4>' + esc(sp.name) + ' · ' + esc(sp.talents) + '</h4><p>' + esc(sp.tagline) + '</p>' +
        '<div class="sb-meta"><span class="chip chip-mut">Sim reference: ' + esc(sp.simRace) + '</span></div></div>' +
      '<ul>' + sp.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
    '</div>';

    var rows = slots.map(function (sl) { return slotRowHTML(goal, sl); }).join('');
    var table = '<section class="card gear-table" aria-label="BiS list for ' + esc(goal.title) + '">' +
      '<div class="gear-head" aria-hidden="true"><span></span><span>Slot / item &amp; stats</span><span>Where to get it · drop rate</span><span style="text-align:right">Alternatives</span></div>' +
      rows +
    '</section>';

    root.innerHTML = '<div class="spec-tabs" role="tablist" aria-label="Rogue specialisation">' + specTabs + '</div>' +
      specBrief +
      goalBar +
      renderSetHero() +
      table +
      whereCardHTML(slots);

    renderTopProgress();
  }

  function renderTopProgress() {
    var goal = activeGoalObj();
    var n = checkCount();
    var total = goal.slots.length;
    var el = $('#top-progress-text');
    if (el) el.innerHTML = '<span class="pill-label">Checklist </span><b>' + n + '/' + total + '</b><span class="pill-set"> · ' + esc(C[state.spec].name + ' ' + GOAL_BTN[state.goal]) + '</span>';
    var pill = $('#top-progress');
    if (pill) pill.title = goal.title + ' — ' + n + ' of ' + total + ' collected. Click to jump to the gear explorer.';
  }
  function updateChecklistUI() {
    var goal = activeGoalObj();
    var n = checkCount();
    var total = goal.slots.length;
    var txt = $('#set-progress-text');
    if (txt) txt.innerHTML = n + '<small>/ ' + total + '</small>';
    var fill = $('#set-progress-fill');
    if (fill) fill.style.width = Math.round((n / total) * 100) + '%';
    renderTopProgress();
  }

  /* == APP PART 3 == */
  /* ------------------------------------------------------------------ Grimstitch tier set */
  var PLANNER_SLOTS = [
    { slot: 'Head', token: { itemId: 280877, hint: 'Onyxia', state: 'live' } },
    { slot: 'Shoulders', token: { itemId: 280876, hint: 'Kathris the Haunted', state: 'live' }, craft: { itemId: 273930, essence: 9 } },
    { slot: 'Chest', token: { itemId: 280879, hint: 'The Wild King · drop unrecorded', state: 'unconfirmed' } },
    { slot: 'Hands', craft: { itemId: 273929, essence: 9 }, token: { itemId: 280875, hint: 'no hands token boss open yet', disabled: true } },
    { slot: 'Legs', craft: { itemId: 273928, essence: 13 }, token: { itemId: 280872, hint: 'no legs token boss open yet', disabled: true } },
    { slot: 'Feet', token: { itemId: 280878, hint: 'Tracker Stillwind', state: 'live' }, craft: { itemId: 273931, essence: 9 } }
  ];
  var PLANNER_PRESETS = {
    before: { label: 'CC build · before Seed Pod', routes: { Head: 'token', Shoulders: 'token', Chest: 'none', Hands: 'none', Legs: 'craft', Feet: 'token' }, seedPod: false },
    seed: { label: 'CC build · with Seed Pod (5pc)', routes: { Head: 'token', Shoulders: 'token', Chest: 'none', Hands: 'craft', Legs: 'craft', Feet: 'token' }, seedPod: true },
    full: { label: 'Maxed · 6pc, 4 tokens + 2 crafts', routes: { Head: 'token', Shoulders: 'token', Chest: 'token', Hands: 'craft', Legs: 'craft', Feet: 'token' }, seedPod: true }
  };
  function hitFromItem(id) {
    var it = item(id);
    var t = 0;
    (it.lines || []).forEach(function (l) {
      var m = l.match(/chance to hit by ([\d.]+)%/);
      if (m) t += parseFloat(m[1]);
    });
    return t;
  }
  function sanitizePlanner() {
    if (!state.planner || typeof state.planner !== 'object') state.planner = { routes: {}, seedPod: false };
    if (!state.planner.routes) state.planner.routes = {};
    PLANNER_SLOTS.forEach(function (ps) {
      var r = state.planner.routes[ps.slot] || 'none';
      if (r === 'token' && (!ps.token || ps.token.disabled)) r = 'none';
      if (r === 'craft' && !ps.craft) r = 'none';
      if (['token', 'craft', 'none'].indexOf(r) === -1) r = 'none';
      state.planner.routes[ps.slot] = r;
    });
    state.planner.seedPod = state.planner.seedPod === true;
  }
  function plannerCompute() {
    var routes = state.planner.routes;
    var limit = state.planner.seedPod ? 2 : 1;
    var selected = [];
    PLANNER_SLOTS.forEach(function (ps) {
      var r = routes[ps.slot] || 'none';
      if (r === 'token' && ps.token && !ps.token.disabled) {
        selected.push({ slot: ps.slot, kind: 'token', itemId: ps.token.itemId, unconfirmed: ps.token.state === 'unconfirmed', hint: ps.token.hint });
      } else if (r === 'craft' && ps.craft) {
        selected.push({ slot: ps.slot, kind: 'craft', itemId: ps.craft.itemId, essence: ps.craft.essence });
      }
    });
    var craftedSeen = 0;
    var equipped = [];
    selected.forEach(function (s) {
      if (s.kind === 'token') { equipped.push(s); return; }
      craftedSeen++;
      if (craftedSeen <= limit) equipped.push(s);
    });
    var craftedTotal = selected.filter(function (s) { return s.kind === 'craft'; }).length;
    var tokens = equipped.filter(function (s) { return s.kind === 'token'; }).length;
    var craftedEquipped = equipped.length - tokens;
    var hit = 0;
    equipped.forEach(function (s) { hit += hitFromItem(s.itemId); });
    if (equipped.length >= 2) hit += 1;
    var essence = 0;
    equipped.forEach(function (s) { if (s.kind === 'craft') essence += s.essence; });
    var invalids = selected.filter(function (s) { return s.kind === 'craft' && equipped.indexOf(s) === -1; });
    return {
      limit: limit, selected: selected, equipped: equipped, pieces: equipped.length, tokens: tokens, craftedTotal: craftedTotal,
      craftedEquipped: craftedEquipped, over: Math.max(0, craftedTotal - limit), hit: Math.round(hit * 100) / 100, essence: essence
    };
  }
  function renderPlanner() {
    sanitizePlanner();
    var el = $('#planner');
    if (!el) return;
    var c = plannerCompute();
    var selectedIds = c.equipped.map(function (s) { return s.itemId; });
    var isPreset = function (p) {
      if (state.planner.seedPod !== p.seedPod) return false;
      return PLANNER_SLOTS.every(function (ps) { return (state.planner.routes[ps.slot] || 'none') === p.routes[ps.slot]; });
    };
    var presets = Object.keys(PLANNER_PRESETS).map(function (k) {
      var p = PLANNER_PRESETS[k];
      return '<button class="preset' + (isPreset(p) ? ' on' : '') + '" type="button" data-action="planner-preset" data-preset="' + k + '">' + esc(p.label) + '</button>';
    }).join('');

    var slotsHTML = PLANNER_SLOTS.map(function (ps) {
      var r = state.planner.routes[ps.slot] || 'none';
      var opts = '';
      if (ps.token) {
        var dis = !!ps.token.disabled;
        var on = r === 'token';
        var cls = 'ps-opt' + (on ? (ps.token.state === 'unconfirmed' ? ' on warn' : ' on') : '');
        var label = dis ? 'Token (not open)' : (ps.token.state === 'unconfirmed' ? 'Token ?' : 'Token');
        opts += '<button class="' + cls + '" type="button" data-action="planner-route" data-slot="' + esc(ps.slot) + '" data-route="token"' + (dis ? ' disabled' : '') + ' title="' + esc(dis ? ps.token.hint : 'Sentinel ' + ps.slot + ' token — ' + ps.token.hint) + '">' + label + '</button>';
      }
      if (ps.craft) {
        var onC = r === 'craft';
        opts += '<button class="ps-opt' + (onC ? ' on craft' : '') + '" type="button" data-action="planner-route" data-slot="' + esc(ps.slot) + '" data-route="craft" title="BoE Leatherworking craft — Artisan’s Tier (1)">Crafted</button>';
      }
      opts += '<button class="ps-opt none' + (r === 'none' ? ' on' : '') + '" type="button" data-action="planner-route" data-slot="' + esc(ps.slot) + '" data-route="none">None</button>';
      var out;
      if (r === 'token' && ps.token && !ps.token.disabled) {
        var it = item(ps.token.itemId);
        out = '<b>' + tipSpan(ps.token.itemId, it.n) + '</b> · token' + (ps.token.state === 'unconfirmed' ? ' · unrecorded' : '');
      } else if (r === 'craft' && ps.craft) {
        var itc = item(ps.craft.itemId);
        out = '<b>' + tipSpan(ps.craft.itemId, itc.n) + '</b> · crafted';
      } else {
        out = 'Empty — use another slot';
      }
      return '<div class="planner-slot" data-pslot="' + esc(ps.slot) + '"><span class="ps-name">' + esc(ps.slot) + '</span><div class="ps-opts">' + opts + '</div><span class="ps-out">' + out + '</span></div>';
    }).join('');

    var bonusesHTML = D.tierSet.bonuses.map(function (b) {
      var on = c.pieces >= b.n;
      return '<div class="pr-bonus' + (on ? ' on' : '') + '"><i>' + b.n + 'pc</i><span>' + esc(b.title) + '<small>' + esc(b.text) + '</small></span></div>';
    }).join('');

    var warns = [];
    if (c.over > 0) warns.push({ err: true, text: 'You picked ' + c.craftedTotal + ' crafted Grimstitch pieces, but Artisan’s Tier lets you equip only ' + c.limit + '. ' + (c.limit === 1 ? 'Buy the Rousing Seed Pod (10g, Revered with Guardians of Hyjal) to raise the limit to 2 — or swap one craft for a token / another item.' : 'Only two crafted pieces can ever be worn at once.') + ' Effective set count shown above: ' + c.pieces + '.' });
    c.equipped.forEach(function (s) {
      if (s.unconfirmed) warns.push({ err: false, text: 'The Grimstitch Chestpiece token is shown as coming from The Wild King, but no public drop record exists yet — treat the 5th/6th piece as theorycraft until it is confirmed in-game.' });
    });
    if (c.pieces < 2) warns.push({ err: false, text: 'Equip at least 2 Grimstitch pieces to switch on the +1% hit set bonus.' });
    if (c.tokens + c.craftedTotal >= 5 && c.limit === 1 && c.craftedTotal <= 1 && c.tokens >= 4) warns.push({ err: false, text: 'All four token slots (head, shoulders, chest, feet) are currently available; hands and legs tokens have no open source, so your 5th piece has to be a craft.' });

    var badges = '<span class="chip ' + (c.pieces >= 2 ? 'chip-gold' : 'chip-mut') + '">' + c.pieces + ' / 6 pieces</span>' +
      '<span class="chip ' + (c.craftedEquipped >= c.limit ? 'chip-warn' : 'chip-mut') + '">Artisan’s Tier ' + c.craftedEquipped + ' / ' + c.limit + '</span>' +
      (c.pieces >= 2 ? '<span class="chip chip-teal">+' + c.hit.toFixed(1) + '% hit from set</span>' : '') +
      (c.over > 0 ? '<span class="chip chip-red">Over the equip limit</span>' : '');

    el.innerHTML =
      '<div class="planner-head"><div><h3>Set planner</h3><p>Build a Grimstitch loadout and see which bonuses and hit you actually get — including the Artisan’s Tier limit. Start from a preset or mix your own.</p></div></div>' +
      '<div class="presets">' + presets + '</div>' +
      '<div class="planner-slots">' + slotsHTML + '</div>' +
      '<div class="seed-row"><div class="seed-txt"><b>Rousing Seed Pod</b> — raises Artisan’s Tier limit from 1 to 2<small>10g · Revered with Guardians of Hyjal · Rhylin Stonethorn (70.6, 51.2), Mount Hyjal · item 274379</small></div>' +
        '<label class="switch"><input type="checkbox" id="seed-toggle"' + (state.planner.seedPod ? ' checked' : '') + '><span class="switch-ui"></span><span>Equipped</span></label></div>' +
      '<div class="planner-result" aria-live="polite">' +
        '<div class="pr-top"><div class="pr-count"><b>' + c.pieces + '</b><span>/ 6 Grimstitch pieces equipped' + (c.over > 0 ? ' (after limit)' : '') + '</span></div><div class="pr-badges">' + badges + '</div></div>' +
        '<div class="pr-bonuses">' + bonusesHTML + '</div>' +
        '<div class="pr-meta">' +
          '<span>Hit from Grimstitch: <b>' + c.hit.toFixed(1) + '%</b>' + (c.pieces >= 2 ? ' <small>(pieces + 1% 2pc)</small>' : '') + '</span>' +
          '<span>Crafted equipped: <b>' + c.craftedEquipped + '</b>' + (c.over > 0 ? ' of ' + c.craftedTotal + ' picked' : '') + '</span>' +
          '<span>First-craft Malleable Essence: <b>' + c.essence + '</b>' + (c.essence ? ' <small>(patterns + mats)</small>' : '') + '</span>' +
          '<span>Token pieces: <b>' + c.tokens + '</b></span>' +
        '</div>' +
        (warns.length ? '<div class="pr-warn">' + warns.map(function (w) { return '<div' + (w.err ? ' class="err"' : '') + '>' + esc(w.text) + '</div>'; }).join('') + '</div>' : '') +
      '</div>';
  }

  function renderTierSet() {
    var T = D.tierSet;
    var bonusHTML = T.bonuses.map(function (b) {
      return '<div class="bonus-item"><div class="b-num">' + b.n + '<small>pieces</small></div><div><h4>' + esc(b.title) + '</h4><div class="b-text">' + esc(b.text) + '</div><div class="b-why"><b>Why it matters:</b> ' + esc(b.why) + '</div></div></div>';
    }).join('');

    var piecesHTML = T.pieces.map(function (p) {
      var it = item(p.id);
      var stCls = p.status === 'live' ? 'live' : (p.status === 'craft' ? 'craft' : 'unconfirmed');
      var routes = '';
      if (p.token) {
        routes += '<div class="piece-route token"><div class="pr-label">Token route <b>' + esc(p.token.type) + '</b></div>' +
          '<span class="pr-line"><b>' + esc(p.token.boss) + '</b> <em>· ' + esc(p.token.where) + ' · ' + esc(p.token.drop) + '</em></span>' +
          '<span class="pr-line">Turn-in quest: <b>' + esc(p.token.quest) + '</b> — Loren Ravenlock, Mount Hyjal (68.6, 47.6)</span>' +
          '<ul>' + p.token.items.map(function (pair) { return '<li>' + esc(pair[0]) + '<span>' + esc(pair[1]) + '</span></li>'; }).join('') + '</ul></div>';
      }
      if (p.craft) {
        var cardCraft = '';
        T.craft.recipes.forEach(function (r) { if (r.slot === p.slot) cardCraft = r; });
        var matsShort = cardCraft ? cardCraft.mats.map(function (m) { return m[0] + ' ' + m[1]; }).join(' · ') : '';
        routes += '<div class="piece-route craft"><div class="pr-label">Craft route <b>Leatherworking 300 · BoE</b></div>' +
          '<span class="pr-line">Pattern: <b>' + (cardCraft ? cardCraft.pattern : '?') + ' Malleable Essence</b> <em>· mats: ' + esc(matsShort) + ' · first craft ' + (cardCraft ? cardCraft.first : '?') + ' Essence total</em></span>' +
          '<span class="pr-line">Sold by <b>Aisarra Nightmeadow</b> (71, 51.2), Mount Hyjal · crafted at the <b>Sewing Machine</b> (Hyjal camp)</span></div>';
      }
      return '<article class="card piece-card">' +
        '<div class="piece-head">' + iconHTML(it) +
          '<div style="min-width:0;flex:1"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><span class="p-slot">' + esc(p.slot) + ' · ilvl ' + esc(it.il || '') + '</span><span class="piece-status ' + stCls + '">' + esc(p.statusText) + '</span></div>' +
          '<h4>' + tipSpan(p.id, it.n) + '</h4><div class="p-stats">' + esc(p.armor || '') + ' armor · ' + esc(p.stats || '') + '</div></div>' +
        '</div>' + routes +
        '<p class="piece-note">' + esc(p.note || '') + '</p>' +
      '</article>';
    }).join('');

    var turnInRows = T.pieces.filter(function (p) { return p.token; }).map(function (p) {
      return '<tr><td><b>' + esc(p.slot) + '</b><small>' + esc(p.name) + '</small></td>' +
        '<td>' + esc(p.token.type) + '<small>' + esc(p.token.boss) + ' — ' + esc(p.token.where) + '</small></td>' +
        '<td><b>' + esc(p.token.quest) + '</b><small>' + p.token.items.map(function (pair) { return esc(pair[0]) + ' (' + esc(pair[1]) + ')'; }).join('<br>') + '</small></td></tr>';
    }).join('');
    var craftRows = T.craft.recipes.map(function (r) {
      return '<tr><td><b>' + esc(r.slot) + '</b><small>' + esc(item(r.id).n) + ' · item ' + r.id + '</small></td>' +
        '<td class="num">' + r.pattern + ' <small>Malleable Essence</small></td>' +
        '<td class="num">' + r.first + ' <small>first craft</small></td>' +
        '<td>' + r.mats.map(function (m) { return m[0] + '× ' + esc(m[1]); }).join('<br>') + '</td></tr>';
    }).join('');
    var tokenTypes = T.tokenTypes.map(function (tt) {
      return '<div class="token-type' + (tt.rogue ? ' rogue' : '') + '"><b>' + esc(tt.name) + (tt.rogue ? ' ← rogue' : '') + '</b><span>' + esc(tt.classes) + '</span></div>';
    }).join('');

    $('#tier-set-content').innerHTML =
      '<div class="tier-top">' +
        '<section class="card bonus-card"><h3>' + esc(T.name) + '</h3><p class="tagline">' + esc(T.tagline) + ' · Set ' + T.setId + '</p>' +
          '<p class="small" style="margin-bottom:14px">' + esc(T.intro) + '</p>' +
          '<div class="bonus-list">' + bonusHTML + '</div>' +
          '<p class="bonus-foot"><b>Note:</b> ' + esc(T.bonusNote) + '</p>' +
        '</section>' +
        '<div id="planner"></div>' +
      '</div>' +
      '<div class="subhead"><div><h3>The six pieces — token or craft?</h3><p>Four slots have a live Sentinel token source. Hands and legs have no open token boss yet, so the BoE crafts are the only route to 5-piece or 6-piece bonuses today.</p></div></div>' +
      '<div class="pieces-grid">' + piecesHTML + '</div>' +
      '<div class="tier-details">' +
        '<section class="card table-card"><h3>Token turn-ins — Loren Ravenlock, Mount Hyjal (68.6, 47.6)</h3>' +
          '<p>Sentinel tokens are the rogue ones (also Paladin and Priest). 18 tokens exist in total: 6 slots × 3 versions (Harbinger / Sentinel / Warden), all ilvl 65 BoP. Each token asks for two dungeon or raid items to complete the turn-in.</p>' +
          '<div class="table-scroll"><table class="data-table"><thead><tr><th>Slot</th><th>Token &amp; boss</th><th>Turn-in quest &amp; required items</th></tr></thead><tbody>' + turnInRows + '</tbody></table></div>' +
          '<div class="token-types">' + tokenTypes + '</div>' +
          '<p class="note" style="margin-top:10px">' + esc(T.tokenNote) + ' Chest token drop not yet recorded on public trackers; hands and legs token sources are not open yet. Item names link to live tooltips.</p>' +
        '</section>' +
        '<div class="craft-side">' +
          '<section class="card seed-card"><div class="sc-head">' + iconHTML(item(T.seedPod.id), 'sm') + '<div><h3>' + esc(T.seedPod.name) + '</h3><span class="chip chip-green">' + esc(T.seedPod.cost) + ' · Revered</span></div></div>' +
            '<p>' + esc(T.seedPod.effect) + '</p>' +
            '<p>Sold by <b>' + esc(T.seedPod.vendor) + '</b> at (' + esc(T.seedPod.coords) + '), ' + esc(T.seedPod.zone) + '. Needs <b>' + esc(T.seedPod.req) + '</b>.</p>' +
            '<p>Without it, a hit-capped 5-piece CC build wears one craft (Pants) and keeps Darkmantle Grips in hands. With it, crafted Gloves + Pants fit together.</p>' +
          '</section>' +
          '<section class="card table-card"><h3>Crafting Grimstitch</h3>' +
            '<p><b>' + esc(T.craft.profession) + '</b> at the <b>' + esc(T.craft.station) + '</b>. Patterns from <b>' + esc(T.craft.vendor) + '</b> (' + esc(T.craft.vendorCoords) + '), ' + esc(T.craft.vendorZone) + '. ' + esc(T.craft.tierNote) + '</p>' +
            '<div class="table-scroll"><table class="data-table"><thead><tr><th>Craft</th><th>Pattern</th><th>Essence</th><th>Materials</th></tr></thead><tbody>' + craftRows + '</tbody></table></div>' +
            '<p class="note" style="margin-top:10px"><b>' + esc(T.craft.essence.name) + ':</b> ' + esc(T.craft.essence.source) + '. Patterns are BoP; “first craft” essence includes the pattern cost plus the essence in its materials — later crafts only need the materials.</p>' +
          '</section>' +
        '</div>' +
      '</div>';
    renderPlanner();
  }

  /* == APP PART 4 == */
  /* ------------------------------------------------------------------ raids */
  var RAID_RULES = [
    { icon: 'clock', title: 'Schedule & reset', text: 'All three raids opened <b>9 Dec 2026</b>. Weekly reset is <b>Tuesday 7:00 AM PST / Wednesday 5:00 AM CET</b>.' },
    { icon: 'users', title: 'Fixed sizes, no heroic', text: 'Barrow Deeps is <b>10-player</b>, Hyjal Summit <b>20-player</b>, Onyxia’s Lair <b>40-player</b>. There is no heroic mode.' },
    { icon: 'bag', title: 'Loot & rewards', text: '<b>Group loot</b>, no GDKP. Raids award <b>Legacy Points</b> — 1 per raid. Tier 1 gear runs ilvl 65–72 (Grimstitch is ilvl 70–72 after the 16 Dec update), with ilvl 75 chase items.' },
    { icon: 'flame', title: 'Buffs & debuffs', text: '<b>No world buffs</b>. Raid buffs last 1 hour, Shaman totems are raid-wide, and <b>Blessing of Salvation is gone</b>.' },
    { icon: 'lock', title: 'What is not in Tier 1', text: '<b>Molten Core is not part of the first tier.</b> Onyxia drops Tier 1 helm tokens here — not Tier 2 helms.' },
    { icon: 'scroll', title: 'Roadmap', text: 'Legendary <b>Taldramir, the Whispering Wood</b> (healing staff) questline arrives spring 2027. Two new raids and two dungeons are planned for spring 2027, more in summer.' },
    { icon: 'spark', title: 'Rogue tokens', text: 'Rogue uses the <b>Sentinel</b> token (shared with Paladin and Priest). Turn-ins are at <b>Loren Ravenlock, Mount Hyjal (68.6, 47.6)</b>.' },
    { icon: 'coin', title: 'Come prepared', text: 'Bring the <b>Drakefire Amulet</b> for Onyxia, hit-cap food and potions, and spare bag space for shards and token items.' }
  ];
  function renderRaids() {
    var tabs = D.raids.map(function (r) {
      var rgb = hexToRgb(r.accent);
      return '<button class="raid-tab' + (state.raid === r.id ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (state.raid === r.id ? 'true' : 'false') + '" data-action="raid-tab" data-raid="' + esc(r.id) + '" style="--rgb:' + rgb + '">' +
        '<span class="rt-mark">' + svg('skull') + '</span>' +
        '<span><b>' + esc(r.name) + '</b><small>' + esc(r.size) + ' · ' + esc(r.bosses) + '</small></span>' +
      '</button>';
    }).join('');

    var r = D.raids.filter(function (x) { return x.id === state.raid; })[0] || D.raids[0];
    var rgb = hexToRgb(r.accent);
    var bosses = r.bossesList.map(function (g) {
      return '<div class="boss-group"><div class="bg-name">' + esc(g.name) + '</div><div class="boss-chips">' + g.list.map(function (b) { return '<span class="boss-chip">' + esc(b) + '</span>'; }).join('') + '</div></div>';
    }).join('');
    var loot = r.loot.map(function (row) {
      var it = item(row[0]);
      var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
      var rt = rateOf(row[0], row[2]);
      return '<div class="loot-item">' + iconHTML(it, 'sm') +
        '<div class="lt-main"><div class="lt-name"><span class="q' + q + '">' + tipSpan(row[0], it.n) + '</span></div><div class="lt-note">' + esc(row[2]) + '</div></div>' +
        '<div class="lt-right"><span class="lt-boss">' + esc(row[1]) + '</span>' + rateChip(rt.rate, rt.rateKind) + '</div></div>';
    }).join('');
    var rules = RAID_RULES.map(function (x) {
      return '<article class="card rule-card"><div class="rc-ico">' + svg(x.icon) + '</div><h4>' + esc(x.title) + '</h4><p>' + x.text + '</p></article>';
    }).join('');

    $('#raids-content').innerHTML =
      '<div class="raid-tabs" role="tablist" aria-label="Current raids">' + tabs + '</div>' +
      '<article class="card raid-detail" style="--c:' + esc(r.accent) + ';--rgb:' + rgb + '">' +
        '<div class="raid-detail-head"><div><h3>' + esc(r.name) + '</h3><div class="raid-facts">' +
          '<span class="chip chip-gold">' + esc(r.size) + '</span><span class="chip chip-mut">' + esc(r.bosses) + '</span>' +
          '<span class="chip chip-teal">' + esc(r.open) + '</span><span class="chip chip-mut">' + esc(r.lootIlvl) + '</span>' +
        '</div></div></div>' +
        '<p style="color:var(--ink-2);font-size:14px;max-width:900px;margin-bottom:18px">' + esc(r.summary) + '</p>' +
        '<div class="raid-detail-grid">' +
          '<div>' +
            '<div class="raid-block"><h4>How to get in</h4><p>' + esc(r.entrance) + '</p></div>' +
            '<div class="raid-block"><h4>Attunement</h4><p>' + esc(r.attunement) + '</p></div>' +
            '<div class="raid-block"><h4>Bosses</h4><div class="boss-groups">' + bosses + '</div></div>' +
            '<div class="raid-block"><h4>What changes in this raid</h4><ul>' + r.mechanics.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' +
          '</div>' +
          '<div>' +
            '<div class="raid-block"><h4>Rogue-relevant loot</h4><div class="loot-list">' + loot + '</div>' +
              '<p class="note" style="margin-top:8px">Hover any item for its 1.60.1 tooltip. Drop percentages differ between trackers — e.g. Vis’kag is 1.38% on the Wowhead Forever tooltip and 4% in the ConquestCapped guide — so treat all rare-drop numbers as rough.</p></div>' +
          '</div>' +
        '</div>' +
        '<div class="raid-fit"><h4>What this means for your Gnome rogue</h4><ul>' + r.fit.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' +
      '</article>' +
      '<div class="subhead"><div><h3>Tier 1 house rules</h3><p>How WoW Forever’s first raid tier is structured, per the 13–15 December ConquestCapped raid overview.</p></div></div>' +
      '<div class="rules-grid">' + rules + '</div>';
  }

  /* ------------------------------------------------------------------ DPS data */
  function barRow(rgb, label, value, widthPct, extra) {
    return '<div class="chart-row" style="--rgb:' + rgb + '"><div class="cr-top"><b>' + label + '</b><span>' + extra + fmt(value) + '</span></div>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + widthPct + '%"></div></div></div>';
  }
  function renderDps() {
    var T = D.dps.tierList, B = D.dps.bis, G = D.dps.budget;
    var maxT = Math.max.apply(null, T.rows.map(function (r) { return r.dps; }));
    var tierRows = T.rows.map(function (r) {
      var w = Math.round((r.dps / maxT) * 100);
      return barRow(hexToRgb(r.color), '<span style="display:inline-flex;align-items:center;gap:7px">' + esc(r.spec) + '<span class="chip chip-mut">#' + r.rank + '</span></span>', r.dps, w, '<small>DPS · raid gear</small> ');
    }).join('');

    var bisRows = B.rows.map(function (r) {
      var rgb = hexToRgb(r.color);
      if (r.t1 == null) {
        var w0 = Math.round((r.pre / 1250) * 100);
        return '<div class="chart-row" style="--rgb:' + rgb + '">' +
          '<div class="cr-top"><b>' + esc(r.spec) + '</b><span><em>no Tier 1 list</em> ' + fmt(r.pre) + '<small>pre-raid</small></span></div>' +
          '<div class="bar-pair"><div class="bar-track"><div class="bar-fill muted" style="width:' + w0 + '%"></div></div>' +
          '<div class="bp-label"><span>pre-raid only — tiers list raid build 1,166</span><b>' + fmt(r.pre) + '</b></div></div>' +
        '</div>';
      }
      var w1 = Math.round((r.t1 / 1250) * 100), w0 = Math.round((r.pre / 1250) * 100);
      return '<div class="chart-row" style="--rgb:' + rgb + '">' +
        '<div class="cr-top"><b>' + esc(r.spec) + '</b><span><em>' + esc(r.pct) + '</em> ' + fmt(r.t1) + '<small>Tier 1</small></span></div>' +
        '<div class="bar-pair">' +
          '<div class="bar-track"><div class="bar-fill" style="width:' + w1 + '%"></div></div>' +
          '<div class="bar-track"><div class="bar-fill muted" style="width:' + w0 + '%"></div></div>' +
          '<div class="bp-label"><span>pre-raid</span><b>' + fmt(r.pre) + '</b></div>' +
        '</div>' +
      '</div>';
    }).join('');

    var maxB = 950;
    var budgetRows = G.rows.map(function (r) {
      var rgb = r.kind === 'budget' ? '139,212,80' : (r.kind === 'mid' ? '57,198,180' : '240,182,74');
      var w = Math.round((r.dps / maxB) * 100);
      var shown = r.display || fmt(r.dps);
      return '<div class="chart-row" style="--rgb:' + rgb + '"><div class="cr-top"><b>' + esc(r.label) + '</b><span>' + esc(shown) + '<small>DPS</small></span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + w + '%"></div></div></div>';
    }).join('');

    var caveats = [
      '<b>Different profiles.</b> MythicSim, ConquestCapped and Teddys use different gear assumptions, fight conditions and reference races. Never rank “MythicSim 1,084” against “Teddys 897” — compare numbers only inside their own source.',
      '<b>Reference races are not Gnome (mostly).</b> Combat and Subtlety are simmed as Skyborne (High Order) and only Assassination as a Gnome. Gnome racials (Eureka!, Expansive Mind) should help rather than hurt, but no public Gnome Combat/Subtlety sim exists yet.',
      '<b>Provisional sims.</b> MythicSim’s BiS pages were re-simmed 16 Dec 2026 over 10,000 iterations with engine 9ba158bdd (tier list, stat priority and consumables: 17 Dec, engine cda33ed) and are marked provisional. Tier 1 launched on 9 Dec; expect revisions.',
      '<b>Tier 1 fights happen in Hyjal.</b> MythicSim’s Tier 1 sims are fought in Hyjal with Flask of Natural Precision replacing the pre-raid flask, so the pre → Tier 1 comparison includes a flask change. The pre-raid BiS tab is its own 16 Dec sim: Subtlety 1,187 · Assassination 1,124 · Combat 1,094 DPS.',
      '<b>One-item swaps.</b> MythicSim’s alternative deltas put one item onto the BiS build; a swap can break a set bonus (Devilsaur, Darkmantle, Dal’Rend’s, Grimstitch).',
      '<b>ConquestCapped publishes no DPS numbers.</b> Its contribution is the hit-capped 16.8% build, the no-gold set, stat weights and hit math — not a competing DPS figure.',
      '<b>Teddys’ numbers are his own.</b> Budget 851 vs all-out ≈897, or ≈877–880 once the 1.2–1.6% Felstriker drop is removed. That is the most useful comparison for a fresh 60: the budget set is ≈30 DPS behind the realistic all-out set.'
    ].map(function (c) { return '<li>' + c + '</li>'; }).join('');

    var methods = ['combat', 'assassination', 'subtlety'].map(function (sp) {
      var info = D.specInfo[sp];
      return '<details class="method"><summary>MythicSim Combat / ' + esc(info.name) + ' methodology ' + svg('chev') + '</summary><div class="m-body"><p>' + esc((D.msMethodRaw && D.msMethodRaw[sp]) || '') + '</p></div></details>';
    }).join('');

    $('#dps-content').innerHTML =
      '<div class="dps-grid">' +
        '<article class="card chart-card"><div class="cc-head"><div><h3>Spec tier list</h3><p class="cc-sub">' + esc(T.source) + ' · raid gear, with the trinket pair</p></div><span class="cc-date">' + esc(T.date) + '</span></div>' +
          '<div class="chart-rows">' + tierRows + '</div>' +
          '<p class="chart-note">' + esc(T.note) + '</p></article>' +
        '<article class="card chart-card"><div class="cc-head"><div><h3>Pre-raid → Tier 1 BiS</h3><p class="cc-sub">' + esc(B.source) + '</p></div><span class="cc-date">' + esc(B.date) + '</span></div>' +
          '<div class="chart-rows">' + bisRows + '</div>' +
          '<p class="chart-note"><b>Solid bar</b> = Tier 1 BiS · <b>faded bar</b> = pre-raid BiS, same simulator build. ' + esc(B.note) + '</p></article>' +
        '<article class="card chart-card"><div class="cc-head"><div><h3>Budget vs all-out pre-raid</h3><p class="cc-sub">' + esc(G.source) + '</p></div><span class="cc-date">' + esc(G.date) + '</span></div>' +
          '<div class="chart-rows">' + budgetRows + '</div>' +
          '<div class="chart-callouts">' + G.callouts.map(function (c, i) { return '<span class="chip ' + (i === 1 ? 'chip-teal' : (i === 0 ? 'chip-warn' : 'chip-gold')) + '">' + esc(c) + '</span>'; }).join('') + '</div>' +
          '<p class="chart-note">' + esc(G.note) + '</p></article>' +
      '</div>' +
      '<section class="card caveat-card"><h3>Read the numbers like a rogue, not a marketer</h3><ul class="caveat-grid">' + caveats + '</ul>' +
        '<div style="margin-top:14px">' + methods + '</div>' +
      '</section>' +
      renderSimonize();
  }

  /* == APP PART 5 == */
  /* ------------------------------------------------------------------ stats */
  var WEAPON_TYPE_ICONS = { 'Swords & Axes': 'swords', 'Maces': 'shield', 'Daggers & Fist weapons': 'dagger' };
  function renderStats() {
    var S = D.stats;
    var epSpecsHTML = ['combat', 'assassination', 'subtlety'].map(function (sp) {
      var e = S.priority.specs[sp];
      var maxEp = Math.max.apply(null, e.rows.map(function (r) { return r.ep; }));
      var rows = e.rows.map(function (r) {
        return '<div class="ep-row"><span class="ep-name">' + esc(r.stat) + '</span><div class="ep-bar"><i style="width:' + Math.max(3, Math.round((r.ep / maxEp) * 100)) + '%"></i></div><span class="ep-val">' + Number(r.ep).toFixed(2) + '</span><div class="ep-why">' + esc(r.note) + '</div></div>';
      }).join('');
      return '<div class="ep-spec"><div class="ep-spec-head"><b>' + esc(e.name) + '</b><small>' + esc(e.build) + '</small></div><p class="ep-order">' + esc(e.order) + '</p><div class="ep-list">' + rows + '</div><p class="note">Weapon damage: <b>' + Number(e.weaponDamage).toFixed(2) + '</b> EP per point — listed separately by MythicSim, and worth more per point than any single stat above.</p></div>';
    }).join('');
    var caps = S.caps.map(function (c) {
      return '<div class="cap-card"><div class="cap-top"><b>' + esc(c.attack) + '</b><span>' + esc(c.cap) + '</span></div><div class="cap-rating">' + esc(c.rating) + '</div><p>' + esc(c.note) + '</p></div>';
    }).join('');
    var ratings = S.ratings.map(function (r) { return '<span class="rating-pill"><b>' + esc(r.label) + '</b> ' + esc(r.per) + '</span>'; }).join('');
    var hm = S.hitMath.map(function (h) {
      return '<div class="hm-row" style="--c:' + esc(h.color) + '"><div class="hm-name">' + esc(h.label) + '<small>' + esc(h.extra) + '</small></div><div class="hm-eq">gear ' + esc(h.gear) + '</div><div class="hm-total">' + esc(h.total) + '</div><div class="hm-verdict">' + esc(h.verdict) + '</div></div>';
    }).join('');
    var msHit = SETS.filter(function (s) { return s.group === 'MythicSim'; }).map(function (s) {
      var sp = D.specInfo[s.spec].name;
      var t = s.hit.total + '%' + (s.hit.withPrecision != null ? ' + 3% Precision = ' + s.hit.withPrecision + '%' : '');
      return '<span class="rating-pill"><b>' + esc(sp + ' · ' + (s.phase === 't1' ? 'Tier 1' : 'Pre-raid')) + '</b> ' + t + '<span style="color:var(--dim)">(' + s.hit.gear + '% gear' + (s.hit.bonusSum ? ' + ' + s.hit.bonusSum + '% set' : '') + ')</span></span>';
    }).join('');
    var wtypes = S.weaponTypes.map(function (w) {
      return '<article class="card weapon-type"><div class="wt-ico">' + svg(WEAPON_TYPE_ICONS[w.type] || 'swords') + '</div><h4>' + esc(w.type) + '</h4><div class="wt-bonus">' + esc(w.bonus) + '</div><p>' + esc(w.note) + '</p></article>';
    }).join('');
    var racials = S.gnome.racial.map(function (r) {
      return '<div class="racial"><div class="ra-top"><h4>' + esc(r.name) + '</h4><span class="ra-kind">' + esc(r.kind) + '</span></div><p>' + esc(r.text) + '</p></div>';
    }).join('');
    var weaponRows = D.weapons.map(function (w) {
      var it = item(w.id);
      var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
      var wrt = rateOf(w.id, w.source);
      var tagCls = /chase|Raid/i.test(w.tag) ? 'chip-purple' : (/MythicSim/i.test(w.tag) ? 'chip-gold' : (/CC/i.test(w.tag) ? 'chip-blue' : (/Realistic|Budget/i.test(w.tag) ? 'chip-green' : (/Crafted|Gold/i.test(w.tag) ? 'chip-warn' : (/Dungeon/i.test(w.tag) ? 'chip-teal' : 'chip-mut')))));
      return '<tr><td><div class="w-name">' + iconHTML(it, 'sm') + '<div><b class="q' + q + '">' + tipSpan(w.id, it.n) + '</b><small>' + esc(w.hand) + '</small></div></div></td>' +
        '<td>' + esc(w.type) + '</td><td>' + esc(w.stats) + '</td><td>' + esc(w.source) + '<div class="wt-rate">' + rateChip(wrt.rate, wrt.rateKind) + '</div></td><td><span class="chip ' + tagCls + ' w-tag">' + esc(w.tag) + '</span></td></tr>';
    }).join('');
    var trinkets = D.trinkets.map(function (t) {
      var it = item(t.id);
      var q = Math.max(0, Math.min(6, Number(it.q == null ? 4 : it.q)));
      var trt = rateOf(t.id, t.source);
      return '<article class="card trinket-card">' + iconHTML(it) + '<div class="tc-main"><div class="tc-top"><h4 class="q' + q + '">' + tipSpan(t.id, it.n || t.name) + '</h4><span class="tc-best">' + esc(t.best) + '</span></div>' +
        '<div class="tc-src">' + esc(t.source) + ' ' + rateChip(trt.rate, trt.rateKind) + '</div><p>' + esc(t.why) + '</p></div></article>';
    }).join('');

    $('#stats-content').innerHTML =
      '<section class="card stat-card"><h3>Stat priority — per spec (EP, Attack Power = 1)</h3><p>' + esc(S.priority.source) + ' — ' + esc(S.priority.note) + '</p><div class="ep-specs">' + epSpecsHTML + '</div></section>' +
      '<section class="card stat-card" style="margin-top:16px"><h3>Hit caps &amp; ratings</h3><p>Against a level 63 raid boss. Hit rating on gear is what to count; the caps are the target. Ratings per 1%: hit 10 · crit 14 · haste 10 · expertise 10 — Forever unifies melee and spell hit/crit.</p><div class="caps-grid">' + caps + '</div><div class="ratings-strip">' + ratings + '</div></section>' +
      '<section class="card stat-card" style="margin-top:16px"><h3>Hit math — how the lists add up</h3><p>ConquestCapped publishes hit totals; for MythicSim and the budget set the explorer adds up the “chance to hit” lines on the listed items’ tooltips, plus set bonuses.</p>' +
        '<div class="hit-math">' + hm + '</div>' +
        '<div style="margin-top:12px"><div class="small" style="margin-bottom:6px;font-weight:650;color:var(--ink-2)">MythicSim lists — tooltip sums</div><div class="ratings-strip">' + msHit + '</div></div>' +
        '<p class="note" style="margin-top:10px"><b>Why Teddys says ≈11%:</b> his video counts “about 11% hit” on the budget set. The tooltip sum for that list is 5.3% from gear + 2% Devilsaur 2pc = 7.3%, and 10.3% with Precision 3/3. The difference is rounding/source bookkeeping, not a different item — both numbers are shown in the explorer.</p>' +
      '</section>' +
      '<div class="weapon-cards">' + wtypes + '</div>' +
      '<section class="card gnome-card"><div class="gnome-head">' + svg('mark') + '<h3>' + esc(S.gnome.title) + '</h3></div><p>' + esc(S.gnome.note) + '</p><div class="racial-grid">' + racials + '</div></section>' +
      '<section class="card weapon-table-wrap"><h3>Best weapons in WoW Forever — Tier 1 &amp; pre-raid</h3><p>Weapon type matters for Combat because of Hack and Slash. Speeds matter because Sinister Strike adds main-hand damage and a fast off hand applies poisons more often.</p>' +
        '<div class="table-scroll"><table class="data-table w-table"><thead><tr><th>Weapon</th><th>Hand &amp; type</th><th>What it does</th><th>Where from</th><th>Verdict</th></tr></thead><tbody>' + weaponRows + '</tbody></table></div></section>' +
      '<div class="subhead"><div><h3>Trinkets &amp; when to swap them</h3><p>Teddys’ rule: trinkets are the easiest swap — match them to the fight, not to a single BiS list. Orc and Ogre fights double Blackhand’s Breadth’s on-use and triple Heart of Wyrmthalak’s proc.</p></div></div>' +
      '<div class="trinket-grid">' + trinkets + '</div>';
  }

  /* ------------------------------------------------------------------ rotation / best moves */
  function renderMoves() {
    var host = document.getElementById('moves-content');
    var R = D.rotation;
    if (!host || !R) return;
    var SPECS = ['combat', 'assassination', 'subtlety'];
    var COUNT = { combat: 'Sinister Strike', assassination: 'Mutilate', subtlety: 'Death Mark' };
    if (SPECS.indexOf(state.movesSpec) === -1) state.movesSpec = 'subtlety';
    var sp = state.movesSpec;
    var x = R.specs[sp];

    var tabs = SPECS.map(function (k) {
      var info = R.specs[k];
      var on = k === sp;
      return '<button class="spec-tab' + (on ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-action="moves-spec" data-spec="' + k + '" style="--rgb:' + info.rgb + '">' +
        '<span class="spec-glyph">' + svg(info.icon) + '</span>' +
        '<span><b>' + esc(info.name) + '</b><small>' + esc(info.talents) + ' · ' + esc(info.style.split(' · ')[0]) + '</small></span>' +
        '<span class="spec-count">' + esc(COUNT[k]) + '</span>' +
      '</button>';
    }).join('');

    function phaseHTML(ph) {
      var steps = ph.steps.map(function (s, i) {
        return (i ? '<span class="mv-arrow" aria-hidden="true">→</span>' : '') +
          '<span class="mv-step">' + esc(s.move) + (s.note ? '<small>' + esc(s.note) + '</small>' : '') + '</span>';
      }).join('');
      return '<div class="mv-phase"><span class="mv-phase-label">' + esc(ph.label) + '</span><div class="mv-chain">' + steps + '</div></div>';
    }

    var pr = x.priority.map(function (p, i) {
      return '<li' + (p.tone === 'key' ? ' class="key"' : '') + '><span class="mv-num">' + (i + 1) + '</span><div><b class="mv-move">' + esc(p.move) + '</b><span class="mv-rule">' + esc(p.rule) + '</span></div></li>';
    }).join('');
    var phases = x.phases.map(phaseHTML).join('');
    var cds = x.cooldowns.map(function (c) {
      return '<div class="mv-cd"><b>' + esc(c.move) + '</b><span>' + esc(c.rule) + '</span></div>';
    }).join('');
    var tips = x.tips.map(function (t) { return '<li>' + t + '</li>'; }).join('');
    var b = x.budget;
    var wp = b.weapons.map(function (w) {
      var base = w.tag === 'base' || w.tag === 'default' || w.tag === 'base · placeholder';
      return '<div class="mv-weapon' + (base ? ' base' : '') + '"><span class="mv-w-name">' + esc(w.label) + '</span>' +
        '<span class="mv-w-meta"><b>' + esc(w.dps) + ' DPS</b><i>' + esc(w.tag) + '</i></span>' +
        '<span class="mv-w-note">' + esc(w.note) + '</span></div>';
    }).join('');
    var callout = x.callout ? '<div class="mv-callout">' + svg('info') + '<span>' + esc(x.callout) + '</span></div>' : '';

    host.innerHTML =
      '<div class="spec-tabs mv-tabs" role="tablist" aria-label="Pick a spec">' + tabs + '</div>' +
      '<article class="card mv-card" style="--rgb:' + x.rgb + '" role="tabpanel">' +
        '<header class="mv-head"><span class="mv-glyph">' + svg(x.icon) + '</span><div><h3>' + esc(x.name) + ' <small>' + esc(x.talents) + '</small></h3><p>' + esc(x.style) + '</p></div></header>' +
        '<p class="mv-tldr">' + esc(x.tldr) + '</p>' +
        '<div class="mv-body">' +
          '<div class="mv-main">' +
            '<div class="mv-block"><h4>Priority <small>top to bottom — first line that applies wins</small></h4><ol class="mv-priority">' + pr + '</ol></div>' +
            '<div class="mv-block"><h4>Openers &amp; loops</h4>' + phases + '</div>' +
            '<div class="mv-block"><h4>Cooldowns &amp; utility</h4><div class="mv-cds">' + cds + '</div></div>' +
          '</div>' +
          '<aside class="mv-side">' +
            callout +
            '<div class="mv-budget"><div class="mv-budget-head"><h4>Budget option <small>' + esc(b.head) + '</small></h4>' +
              '<button class="btn btn-ghost btn-sm" type="button" data-action="open-goal" data-spec="' + sp + '" data-goal="' + esc(b.goal) + '">Open ' + esc(x.name) + ' → Budget</button></div>' +
              '<p class="mv-budget-gear">' + esc(b.gear) + '</p>' +
              '<div class="mv-weapons">' + wp + '</div>' +
              '<p class="mv-budget-rot"><b>What changes in the rotation:</b> ' + esc(b.rotation) + '</p>' +
              '<p class="mv-budget-note">' + esc(b.note) + '</p>' +
            '</div>' +
            '<div class="mv-block"><h4>Notes from the guides</h4><ul class="mv-tips">' + tips + '</ul></div>' +
            '<p class="mv-source">' + esc(x.source) + '</p>' +
          '</aside>' +
        '</div>' +
      '</article>' +
      '<p class="note" style="margin-top:14px">DPS in each budget option belongs to the simulator profile named in the card — compare it only inside that profile. Priority lists are cross-checked against MythicSim’s reference APLs (combat_sinister_strike, forever_mutilate, forever_hemorrhage), Teddys’ 16 Dec Subtlety Death Mark guide, NeverFF’s 22 Dec spec guides and MrBruenj’s 18 Dec raid guide.</p>';
  }

  /* ------------------------------------------------------------------ quick reference */
  function renderQuickref() {
    var host = document.getElementById('quickref-content');
    var Q = D.quickref;
    if (!host || !Q) return;
    var SPEC_ORDER = ['combat', 'assassination', 'subtlety'];
    var SPEC_RGB = { combat: '240,182,74', assassination: '224,98,93', subtlety: '181,140,242' };
    var SPEC_ICON = { combat: 'swords', assassination: 'dagger', subtlety: 'eye' };
    var GOAL_LABEL = { t1: 'Tier 1', pre: 'Pre-raid', budget: 'Budget' };

    /* caps strip */
    var capsHTML = Q.caps.map(function (c) {
      return '<div class="qr-cap"><div class="qr-cap-top"><b>' + esc(c.attack) + '</b><span>' + esc(c.cap) + '</span></div><div class="qr-cap-rating">' + esc(c.rating) + '</div><p>' + esc(c.note) + '</p></div>';
    }).join('');

    var cards = SPEC_ORDER.map(function (sp) {
      var info = Q.specs[sp];
      var ep = D.stats.priority.specs[sp];
      var cons = D.consumables.specs[sp].slots;
      var goal = D.compiled[sp].goals;

      /* talent trees */
      var trees = info.talentTrees.map(function (t) {
        if (!t.points) return '';
        return '<div class="qr-tree"><div class="qr-tree-head"><b>' + esc(t.tree) + '</b><span>' + t.points + '</span></div><ul>' +
          t.talents.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('');

      /* hit totals from the compiled lists */
      var hitRows = Object.keys(goal).map(function (gk) {
        var g = goal[gk];
        var extra = g.hit.withPrecision != null ? ' <small>(+3% Precision → ' + g.hit.withPrecision + '%)</small>' : '';
        var sub = (g.hit.gear + '% gear' + (g.hit.bonusSum ? ' + ' + g.hit.bonusSum + '% set' : '')) + extra;
        return '<div class="qr-hit-row"><span class="qr-hit-name">' + esc(GOAL_LABEL[gk] || gk) + '</span><b>' + g.hit.total + '%</b><small>' + sub + '</small></div>';
      }).join('');

      /* EP rows */
      var maxEp = Math.max.apply(null, ep.rows.map(function (r) { return r.ep; }));
      var epRows = ep.rows.map(function (r) {
        return '<div class="qr-ep-row"><span class="n">' + esc(r.stat.replace(' rating', '')) + '</span><span class="bar"><i style="width:' + Math.max(4, Math.round(r.ep / maxEp * 100)) + '%"></i></span><b>' + Number(r.ep).toFixed(2) + '</b></div>';
      }).join('');

      /* consumes */
      var consRows = cons.map(function (c) {
        var alt = c.alts && c.alts.length ? c.alts[0] : null;
        return '<div class="qr-cons-row"><span class="sl">' + esc(c.slot) + '</span><span class="bs"><b>' + esc(c.name) + '</b> <i>' + esc(c.note) + '</i>' + (alt ? ' <small>alt: ' + esc(alt.name) + ' ' + esc(alt.delta) + '</small>' : '') + '</span><span class="ov">' + esc(c.over) + '</span></div>';
      }).join('');

      /* best moves at a glance */
      var rot = D.rotation && D.rotation.specs[sp];
      var movesHTML = '';
      if (rot) {
        movesHTML = '<div class="qr-block qr-moves"><h4>Best moves <small>priority order · full detail in Rotation</small></h4><ol class="qr-move-list">' +
          rot.quick.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' +
          '<a class="qr-move-link" href="#moves">Open the full rotation ' + svg('arrow') + '</a></div>';
      }

      return '<article class="card qr-card" style="--rgb:' + SPEC_RGB[sp] + '">' +
        '<header class="qr-head"><span class="qr-glyph">' + svg(SPEC_ICON[sp]) + '</span><div class="qr-title"><h3>' + esc(info.name) + ' <small>' + esc(info.talents) + '</small></h3><p>' + esc(ep.build) + ' · reference race: ' + esc(info.race) + '</p></div></header>' +
        movesHTML +
        '<div class="qr-block qr-talents"><h4>Highest-DPS talents <small>' + esc(info.talents) + ' · ' + esc(info.talentsString) + '</small></h4><div class="qr-trees">' + trees + '</div></div>' +
        '<div class="qr-block qr-hit"><h4>Hit cap <small>8% specials (80 rating) · 27% white DW (270) · 6.5% expertise (65)</small></h4><div class="qr-hits">' + hitRows + '</div></div>' +
        '<div class="qr-block qr-ep"><h4>Stat priority <small>EP · Attack Power = 1</small></h4><p class="qr-order">' + esc(ep.order) + '</p>' + epRows + '<p class="qr-small">Weapon damage: <b>' + Number(ep.weaponDamage).toFixed(2) + '</b> EP per point</p></div>' +
        '<div class="qr-block qr-cons"><h4>Raid consumes <small>best per slot · gain over none</small></h4>' + consRows + '<p class="qr-small">Flask: <b>Flask of Supreme Power</b> is the sim default outside Hyjal; in Hyjal the Tier 1 BiS sims use <b>Flask of Natural Precision</b>. Elixirs stack one per slot.</p></div>' +
      '</article>';
    }).join('');

    host.innerHTML =
      '<div class="qr-caps">' + capsHTML + '</div>' +
      '<div class="qr-grid">' + cards + '</div>' +
      '<ul class="qr-notes">' + Q.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>' +
      '<p class="note" style="margin-top:10px">Sources: MythicSim stat priority &amp; consumables (17 Dec 2026, engine cda33ed) · MythicSim BiS pages &amp; tier list (16 Dec 2026, engine 9ba158bdd) · EP = Attack Power 1.00. Consumable percentages are each slot’s gain over using nothing in that slot, simmed on the reference build; your gear can reorder close calls.</p>';
  }

  /* ------------------------------------------------------------------ Simonize cross-check */
  function renderSimonize() {
    var S = D.simonize;
    if (!S) return '';
    function f2(n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function list(title, small, rows, n, start) {
      var html = '<div class="sim-list"><h5><span>' + esc(title) + '</span>' + (small ? '<small>' + esc(small) + '</small>' : '') + '</h5><ol>';
      rows.slice(start || 0, (start || 0) + (n || 8)).forEach(function (r, i) {
        html += '<li' + (i === 0 && !start ? ' class="top"' : '') + '><span class="r">' + ((start || 0) + i + 1) + '</span><span class="n">' + esc(r[0]) + '</span><span class="v">' + f2(r[1]) + '</span></li>';
      });
      return html + '</ol></div>';
    }
    function trinketList(rows) {
      var html = '<div class="sim-trows"><div class="sim-trow head"><span class="r">#</span><span class="n">Trinket (condition)</span><span class="g">+DPS</span><span class="v">DPS</span></div>';
      rows.slice(0, 14).forEach(function (r, i) {
        html += '<div class="sim-trow' + (i === 0 ? ' top' : '') + '"><span class="r">' + (i + 1) + '</span><span class="n">' + esc(r[0]) + '</span><span class="g">+' + f2(r[2]) + '</span><span class="v">' + f2(r[1]) + '</span></div>';
      });
      return html + '</div>';
    }

    /* armor table */
    var AR = S.armor.rows, best = [-1, -1, -1], bestRow = [-1, -1, -1];
    AR.forEach(function (r, i) {
      for (var c = 0; c < 3; c++) if (r[c + 1] != null && r[c + 1] > best[c]) { best[c] = r[c + 1]; bestRow[c] = i; }
    });
    var armorHead = S.armor.specs.map(function (sp) { return '<th class="num">' + esc(sp) + '</th>'; }).join('');
    var armorBody = AR.map(function (r, i) {
      var isTop = bestRow.indexOf(i) !== -1;
      return '<tr' + (isTop ? ' class="top"' : '') + '><td class="num">' + (i + 1) + '</td><td>' + esc(r[0]) + '</td>' +
        [1, 2, 3].map(function (c) { return '<td class="num' + (bestRow[c - 1] === i ? ' best' : '') + '">' + f2(r[c]) + '</td>'; }).join('') + '</tr>';
    }).join('');

    var W = S.weapons;
    var weaponsHTML =
      list('Subtlety · main hand', 'DPS', W.subtlety.mh, 10) +
      list('Subtlety · off hand', 'DPS', W.subtlety.oh, 8) +
      list('Combat Venom · main hand', 'DPS', W.combat.mh, 8) +
      list('Combat Venom · off hand', 'DPS', W.combat.oh, 8) +
      list('Assassination · main hand', 'Stormshroud · DPS', W.assassination.mh, 7) +
      list('Assassination · off hand', 'Stormshroud · DPS', W.assassination.oh, 7);

    var M = S.misc;
    var miscHTML =
      list('Amulets', 'DPS', M.amulets, 7) +
      list('Rings', 'DPS', M.rings, 8) +
      list('Cloaks', 'DPS', M.cloaks, 7) +
      list('Ranged', 'DPS', M.ranged, 7);

    var takeaways = [
      '<b>Where it agrees.</b> His top armor setups are exactly our lists: <i>4 Darkmantle, 2 Devilsaur, Assassin’s Waistguard, Dawn Armor</i> for Combat and Subtlety, and <i>4 Darkmantle, 3 Stormshroud, Assassin’s Waistguard</i> for Assassination. Subtlety off hand = Distracting Dagger; Heart of Wyrmthalak and Maelstrom are the top two trinkets; Cape of the Black Baron beats Howler’s Furs; Cutthroat’s Signet &gt; Blackstone Ring &gt; Tarnished Elven Ring; Mark of Fordring is 0.45 DPS behind Amulet of the Darkmoon; the ranged weapons are all within 0.4% (Boomstick +0.3 over Bloodseeker on his sheet; our Subtlety budget sim: +0.11%).',
      '<b>Where it differs — Subtlety main hand.</b> His 124-buff sims put <b>Persuader</b> (1,074.99) just ahead of Felstriker (1,072.29) and rate slow non-daggers (Teebu’s, Sword of Zeal, Ironfoe) highly. MythicSim and our engine profile keep <b>Felstriker #1</b>: on the pre-raid BiS set, Persuader sims −3.72% and Teebu’s −3.67% in our runs, and MythicSim’s 16 Dec list still keeps Felstriker #1 (Ironfoe −2.44%, Teebu’s −2.90%, Persuader −2.99%). On the much lower-AP <i>budget</i> set our sims agree with him: Heartseeker, Persuader and Teebu’s all beat Barman Shanker by +1.6% and Ironfoe by +2.0% — we added them as weapon combos.',
      '<b>Budget armor swap.</b> His sheet puts <i>5 Shadowcraft + 2 Devilsaur + Dawn Armor</i> (Shadowcraft Belt) 0.4% ahead of <i>5 Shadowcraft + 2 Devilsaur + Assassin’s Waistguard</i> for Subtlety (1,051.72 vs 1,047.40). Our 50k budget sim: +0.47% (1,078 → 1,084 DPS) for Subtlety and +0.34% (1,009 → 1,013) for Assassination. Real, but Dawn Armor costs ≈300g, so it is listed as a Waist alternative (Shadowcraft Belt) rather than made the budget default.',
      '<b>Trinkets we had not covered.</b> Added <b>Highborne Research Tablet</b> (Alliance quest, Azshara), <b>Bolt’s Charged Eyeball</b> (The Shaper’s Terrace), <b>Seal of the Dawn</b> (Undead only), <b>Flamebreak Talisman</b> (Blackmaw Hold) and <b>Molten Heart of the Mountain</b> (Enchanting) to the trinket cards and to every Tier 1 / pre-raid Trinket 2 list, tagged “Simonize · 124 buffs”. Validated on the 50k budget sims: Bolt’s Eyeball +0.45% (Subtlety) / +0.32% (Assassination) and Highborne Tablet +0.40% / +0.51% beat Blackhand’s Breadth; Seal of the Dawn is −0.75% / −0.78% on a non-undead boss.'
    ].map(function (t) { return '<li>' + t + '</li>'; }).join('');

    return '<section class="card simonize-card" id="simonize">' +
      '<div class="cc-head"><div><h3>Simonize’s rogue sheet — cross-check</h3><p class="cc-sub">' + esc(S.source) + ' · wowsims.com/forever · 124 buffs</p></div>' +
        '<a class="cc-date" href="' + esc(S.url) + '" target="_blank" rel="noopener noreferrer">Open sheet ' + svg('ext') + '</a></div>' +
      '<p class="sim-intro">Simonize’s spreadsheet is the rogue Discord’s community comparison sheet: <b>wowsims.com/forever</b> runs at <b>124 buffs</b> for armor combinations, main-hand and off-hand weapons, and trinkets (both with and without their conditional bonus), plus an older amulet/ring/cloak/ranged sheet that predates the 4 Dec buff updates. It is an independent third opinion — we do not treat it as gospel. Where its numbers disagreed with MythicSim or our lists, we re-ran them on the MythicSim engine (same Subtlety reference profile as the budget tab) before changing anything.</p>' +

      '<div class="sim-block"><h4>Armor combinations <small>8 armor slots (head → feet) · DPS per spec · 124 buffs · gold = best for that spec</small></h4>' +
        '<div class="table-scroll"><table class="data-table sim-table"><thead><tr><th class="num">#</th><th>Armor setup</th>' + armorHead + '</tr></thead><tbody>' + armorBody + '</tbody></table></div>' +
        '<p class="note" style="margin-top:8px">' + esc(S.armor.note) + '</p></div>' +

      '<div class="sim-block"><h4>Weapons <small>main hand and off hand by spec · 124 buffs · DPS</small></h4><div class="sim-grid sim-weapons">' + weaponsHTML + '</div></div>' +

      '<div class="sim-two">' +
        '<div class="sim-block"><h4>Trinkets · Subtlety Hemorrhage <small>gain over no trinket (1,044.05 DPS)</small></h4>' + trinketList(S.trinkets.subtlety) + '</div>' +
        '<div class="sim-block"><h4>Trinkets · Combat Sinister Strike <small>gain over no trinket (944.42 DPS)</small></h4>' + trinketList(S.trinkets.combat) + '</div>' +
      '</div>' +
      '<p class="note" style="margin-top:8px">' + esc(S.trinkets.note) + '</p>' +

      '<div class="sim-block"><h4>Amulets · rings · cloaks · ranged <small>' + esc(M.note) + '</small></h4><div class="sim-grid">' + miscHTML + '</div></div>' +

      '<div class="sim-block sim-takeaway"><h4>What we took from it — and what changed on this page</h4><ul>' + takeaways + '</ul></div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------ enchants & consumables */
  function renderExtras() {
    var E = D.enchants, C = D.consumables;
    var rows = E.slots.map(function (s) {
      var none = s.ench === '—';
      var alt = s.alt && s.alt !== '—' ? esc(s.alt) + (s.note ? '<small>' + esc(s.note) + '</small>' : '') : (s.note ? '<small>' + esc(s.note) + '</small>' : '<span class="ench-none">—</span>');
      return '<tr><td class="en-slot">' + esc(s.slot) + '</td><td class="en-name' + (none ? ' ench-none' : '') + '">' + esc(none ? '—' : s.ench) + '</td><td class="en-alt">' + alt + '</td></tr>';
    }).join('');
    var consSpecs = ['combat', 'assassination', 'subtlety'].map(function (sp) {
      var nm = D.specInfo[sp].name;
      var rowsC = C.specs[sp].slots.map(function (c) {
        var alt = c.alts && c.alts.length ? c.alts[0] : null;
        return '<tr><td class="cons-slot">' + esc(c.slot) + '</td><td><b>' + esc(c.name) + '</b> <span class="cons-over">' + esc(c.over) + '</span><small>' + esc(c.note) + (alt ? ' · next: ' + esc(alt.name) + ' ' + esc(alt.delta) : '') + '</small></td></tr>';
      }).join('');
      return '<div class="cons-spec"><h4>' + esc(nm) + '</h4><table class="data-table cons-table"><tbody>' + rowsC + '</tbody></table></div>';
    }).join('');
    var refC = C.reference;
    $('#extras-content').innerHTML =
      '<div class="extras-grid">' +
        '<section class="card table-card"><h3>Enchants by slot</h3><p>Exactly what MythicSim’s 16 Dec BiS pages list for the simulated builds. Where a list differs by spec, the alternative is noted.</p>' +
          '<div class="table-scroll"><table class="data-table enchant-table"><thead><tr><th>Slot</th><th>Enchant</th><th>Alternative / notes</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
          '<div class="extras-note">' + esc(E.note) + '</div>' +
        '</section>' +
        '<section class="card table-card"><h3>What the reference sim uses</h3><p>The full consumable loadout behind MythicSim’s reference sims — what a “fully buffed” raid night looks like.</p>' +
          '<div class="cons-list">' +
            '<div class="cons-item"><div class="ci-kind">Flask</div><div><b>' + esc(refC.flask) + '</b><span>Rogue sim default. In Hyjal the Tier 1 BiS sims swap to Flask of Natural Precision (+30 Sta, 2% less dodge/parry in Hyjal zones).</span></div></div>' +
            '<div class="cons-item"><div class="ci-kind">Elixirs</div><div><b>' + esc(refC.battle) + ' · ' + esc(refC.spellPower) + ' · ' + esc(refC.school) + ' · ' + esc(refC.strength) + ' · ' + esc(refC.attackPower) + '</b><span>Battle, spell power, school and strength elixir slots — one elixir per slot — plus the Blasted Lands buff ' + esc(refC.blastedLands) + '.</span></div></div>' +
            '<div class="cons-item"><div class="ci-kind">Food &amp; potion</div><div><b>' + esc(refC.food) + ' · ' + esc(refC.extraFood) + ' · ' + esc(refC.potion) + ' · ' + esc(refC.tea) + '</b><span>Well-fed food, extra food buff, DPS potion on cooldown and Thistle Tea for an Energy refill.</span></div></div>' +
            '<div class="cons-item"><div class="ci-kind">Weapons</div><div><b>' + esc(refC.weapons) + '</b><span>Poison in each hand plus Shadow Oil for the weapon-oil slot.</span></div></div>' +
            '<div class="cons-item"><div class="ci-kind">Explosives</div><div><b>' + esc(refC.explosives) + '</b><span>Engineering damage on cooldown (Goblin Sapper Charge, Dense Dynamite).</span></div></div>' +
          '</div>' +
          '<div class="extras-note"><b>Gnome burst window:</b> pool Energy with Expansive Mind (105 max), then fire Eureka! together with Adrenaline Rush / Blade Flurry, Blackhand’s Breadth and a Major Frenzy Potion.</div>' +
        '</section>' +
      '</div>' +
      '<section class="card table-card" style="margin-top:16px"><h3>Best consumable per slot — by spec</h3><p>MythicSim’s 17 Dec 2026 ranking (engine cda33ed, 10,000 iterations, 5-minute boss fight): every slot’s best choice and its gain over using nothing in that slot. The Quick reference section has the same table on each spec card.</p><div class="cons-specs">' + consSpecs + '</div><div class="extras-note">' + esc(C.note) + '</div></section>';
  }

  /* ------------------------------------------------------------------ sources, changelog, FAQ */
  var FAQ = [
    ['What changed in the 22 December update?', 'Added the <a href="#moves">Rotation (Best moves)</a> section: priority lists, openers, cooldown rules, tips and a budget option for every spec. <b>Subtlety</b> follows Teddys’ 16 Dec Death Mark guide — 3/3 Improved Slice &amp; Dice over Lethality, Death Mark on cooldown, SnD only when it is free, Vanish held for Garrote, and a slow main hand over daggers. <b>Assassination</b> now has a <b>Budget Pre-Raid tab</b>, re-simmed on the MythicSim engine with the Gnome 31/20/0 Mutilate profile at 50,000 iterations (1,009 DPS base; Alcor’s Sunrazor +1.67%, Heartseeker +1.47%, Bonescraper +1.26%, Felstriker +6.85%). The <b>Subtlety budget</b> notes now say the same as the video: Barman Shanker is a placeholder — Heartseeker / Persuader / Teebu’s sim +1.6% over it (1,096 DPS), Ironfoe +1.96% (1,100), Felstriker +6.14% (1,145); Sword of Zeal (+0.32%) and Dal’Rend’s pair (−0.13%) were added as zero-gold slow-weapon combos. Every Subtlety and Assassination budget number was re-simmed at <b>50,000 iterations</b>; deltas under ~1 DPS are marked as noise. Combat’s 851 is Teddys’ own figure — our 50k engine check on the same Combat budget list puts Dal’Rend’s swords at 980.5 vs 924.9 for Shanker + Distracting, so pick swords for Combat.'],
    ['How do I play each spec? What are the best moves?', 'The <a href="#moves">Rotation</a> section has one card per spec. <b>Combat:</b> keep Slice &amp; Dice up, Shank on cooldown, Sinister Strike → Eviscerate at 4–5 CP, Blade Flurry on 2+ targets. <b>Assassination:</b> Mutilate → Slice &amp; Dice opener, Shank on cooldown, Mutilate → Eviscerate at 4–5 CP, Cold Blood with a 5-CP Eviscerate — no stealth and no bleeds in the reference rotation. <b>Subtlety:</b> Death Mark on cooldown, Garrote and Rupture rolling, Hemorrhage to build, Shank on cooldown, and Slice &amp; Dice only when it is free (Thistle Tea in the second Death Mark window, 2+ Darkmantle procs, a dying target). Each card also lists that spec’s budget option and what changes with budget gear.'],
    ['I just got Barman Shanker — why does Subtlety now say to drop daggers?', 'Because Hemo scales with <b>weapon damage</b>, not weapon DPS. A dagger gets 210% Hemo and a non-dagger 145%, but 210% of a dagger’s small damage is still less than 145% of a 2.8–2.9 speed weapon. Windfury and SnD also feed off main-hand damage, and the recent patch gave both weapon types the same +45% — which helps big slow weapons more. On the budget armor our 50k sims have Barman Shanker at 1,078 DPS, Heartseeker / Persuader / Teebu’s at 1,096 (+1.61–1.66%), Ironfoe at 1,100 (+1.96%) and Felstriker at 1,145 (+6.14%). Shanker is still a perfectly fine zero-gold placeholder — and a genuinely good Assassination budget weapon, where Mutilate needs daggers in both hands. See the Subtlety budget card in <a href="#moves">Rotation</a>.'],
    ['Is there a budget list for Assassination now?', 'Yes — the <a href="#gear" data-action="open-goal" data-spec="assassination" data-goal="budget">Assassination Budget Pre-Raid</a> tab. It is Teddys’ low-effort plan (Shadowcraft 5pc + Devilsaur 2pc, badge gear, Mark of Fordring, Blackhand’s Breadth + Heart of Wyrmthalak, Bloodseeker) with daggers, simmed by us on the MythicSim engine with the Gnome 31/20/0 Mutilate profile at 50,000 iterations (95% CI ≈ ±0.4–0.5 DPS). Base 1,009 DPS; Alcor’s Sunrazor 1,026 (+1.67%), Heartseeker 1,024 (+1.47%), Bonescraper 1,022 (+1.26%), Felstriker 1,078 (+6.85%). The same profile checks at 1,137.4 DPS against MythicSim’s published pre-raid 1,135 (22 Dec).'],
    ['What changed in the 16–17 December update?', 'MythicSim re-ran its BiS sims on <b>16 Dec</b> (engine 9ba158bdd). Subtlety and Assassination Tier 1 are now <b>12-slot raid sets</b> built around Thaloruun, Crown of the Wild King and the Grimstitch set — <b>Subtlety 1,235 DPS (+4.3%)</b> and <b>Assassination 1,166 DPS (+4.1%)</b>. Pre-raid lists are unchanged in items; the pre-raid DPS numbers are now Combat 1,094, Assassination 1,124 and Subtlety 1,187. MythicSim’s Combat pages have <b>no Tier 1 BiS list</b> (“no matching result” for the reference build), so the Combat Tier 1 tab is built from the raid build on MythicSim’s DPS tier list (13 raid slots, 1,166 DPS) with ConquestCapped’s hit-capped picks in the alternatives. The same update buffed the Grimstitch pieces to ilvl 70–72 and changed a number of item stats and drop chances — those are re-read from the 17 Dec Wowhead Forever tooltips. We also added the <a href="#quickref">Quick reference</a> section: per-spec talents, hit caps, stat priority and consumes.'],
    ['Is this page for my character?', 'Yes — it is written for a level 60 <b>Gnome Rogue on Alliance</b> in WoW Forever patch 1.60.1. All three specs are covered. Horde-only alternatives (for example the Revantusk trinket or Defilers cloak) are hidden by default; flip “Show Horde-only alternatives” in the gear explorer to see them. Alliance-only items are tagged and shown.'],
    ['Which list should I actually follow?', '<b>Fresh 60 with little gold:</b> every spec now has a budget path — <a href="#gear" data-action="open-goal" data-spec="combat" data-goal="budget">Combat Budget Pre-Raid</a> (Teddys, 851 DPS on his profile; use Dal’Rend’s swords — our engine check has them ~56 DPS ahead of the dagger variant), <a href="#gear" data-action="open-goal" data-spec="assassination" data-goal="budget">Assassination Budget Pre-Raid</a> (1,009 DPS, simmed by us) or <a href="#gear" data-action="open-goal" data-spec="subtlety" data-goal="budget">Subtlety Budget Pre-Raid</a> (1,078 DPS, simmed by us — then swap off Barman Shanker as soon as a slow main hand is affordable). Step into pre-raid BiS, then the Tier 1 list as raid pieces drop. <b>Pure sim ceiling and willing to farm rare drops:</b> the MythicSim Tier 1 / pre-raid lists. <b>Hit-capped, more realistic Combat raid set:</b> the ConquestCapped swaps in Combat Tier 1’s alternatives (16.8% total hit). <b>Best single-target spec on the sims:</b> Subtlety Death Mark (simmed on a Skyborne, not a Gnome — treat it as an upper bound).'],
    ['Why do MythicSim, ConquestCapped and Teddys disagree?', 'They answer different questions. <b>MythicSim</b> simulates raw single-target DPS and lets rare raid drops win. <b>ConquestCapped</b> builds around the hit cap and avoids Onyxia/farming where it can, publishing no DPS number. <b>Teddys</b> minimises gold, time and RNG — guaranteed badge gear, solo-farmable drops, no Darkmantle, no AV Exalted. This page folds all three into one list per spec and goal: the base is the sim best-in-slot, and the other guides’ picks appear in each slot’s <b>alternatives</b> with a blue tag (Budget, CC hit-cap, CC all-out, CC no-gold) so you can see exactly where they diverge.'],
    ['What is Artisan’s Tier and do I need the Rousing Seed Pod?', 'Crafted Grimstitch pieces are BoE and carry <b>Unique-Equipped: Artisan’s Tier (1)</b> — you can wear only one crafted piece at a time. The <b>Rousing Seed Pod</b> (item 274379, 10g, Revered with Guardians of Hyjal, sold by Rhylin Stonethorn at 70.6, 51.2 on Mount Hyjal) raises the limit to 2. ConquestCapped’s 5-piece hit-capped build uses two crafts (Gloves + Pants), so it assumes the Seed Pod; without it, wear crafted Pants + Darkmantle Grips. Try it in the <a href="#tier-set">set planner</a>.'],
    ['Where do Grimstitch gloves and legs come from?', 'The 16 Dec item update raised the Grimstitch pieces to <b>ilvl 70–72</b>, and the 16 Dec Tier 1 lists now wear the token versions of the Gloves (280875) and Pants (280872) — but <b>no boss dropping those two tokens is recorded on Wowhead yet</b>. Until one opens, the <b>BoE crafted versions</b> (Gloves 273929, Pants 273928, ilvl 60) are the obtainable stand-in and count toward the set. Patterns are sold by <b>Aisarra Nightmeadow</b> (71, 51.2) on Mount Hyjal and crafted at the <b>Sewing Machine</b> at the Hyjal camp. The Pants pattern needs Friendly with Guardians of Hyjal plus the “Friendly Advice” quest; the other patterns need more reputation and the matching Leatherworking specialization.'],
    ['Is Felstriker worth farming?', 'Only as a lottery ticket. It is a 1.62% drop on Wowhead (1.2% per ConquestCapped) from Warchief Rend Blackhand in Upper Blackrock Spire and MythicSim’s assumed main hand for Assassination and Subtlety (pre-raid and Tier 1). Teddys skips it: his all-out set loses only ≈30 DPS once Felstriker is removed (≈877–880 vs 897), and the Combat budget set sits at 851. In our Subtlety budget sims it is the single biggest upgrade: swapping Barman Shanker for Felstriker (with Distracting Dagger kept) moves the budget list from 1,078 to 1,145 DPS (+6.14%). Still a 1.62% drop — use Barman Shanker, Heartseeker or Alcor’s Sunrazor until it shows up.'],
    ['Where do the Subtlety budget list and its numbers come from?', 'We took the gear choices of Teddys’ budget video (Shadowcraft 5pc, Devilsaur 2pc, badge gear, Mark of Fordring, a solo-farmable ring, Blackhand’s Breadth + Heart of Wyrmthalak, Bloodseeker) and gave the list Subtlety’s daggers: Barman Shanker + Distracting Dagger. We then ran MythicSim’s open-source engine (forever-engine commit <code>9ba158bdd</code> — the revision the 16 Dec BiS pages cite) with the Skyborne (High Order) Hemorrhage reference profile: 12/8/31 talents, the standard pre-raid fight, no raid buffs beyond the reference setup, <b>50,000 iterations</b> (95% CI ≈ ±0.4 DPS on each mean). The same profile reproduces the published Subtlety pre-raid BiS at 1,184.0 DPS (published 1,183.8). Result: the budget list sims <b>1,078 DPS</b> — 8.9% behind the 1,183 pre-raid BiS. <b>Updated 22 December:</b> Teddys’ 16 Dec Death Mark guide and our own sims agree that Barman Shanker is a placeholder, not the finish line. Heartseeker / Persuader / Teebu’s + Distracting sim 1,096 (+1.61–1.66%), Ironfoe + Distracting 1,100 (+1.96%), Felstriker + Distracting 1,145 (+6.14%); Sword of Zeal + Distracting 1,082 (+0.32%) and Dal’Rend’s pair 1,077 (−0.13%) are the zero-gold slow-weapon options. Every alternative in that list is its own one-item sim; swapping a single Shadowcraft piece for a Darkmantle or Dawn Armor piece loses DPS because it breaks the 5pc bonus — those upgrades only work as a full set swap (Shadowcraft Belt + Dawn Armor is +0.47% for ≈300g). Deltas under ~1 DPS are within simulation noise and marked as such.'],
    ['What did Simonize’s rogue sheet change?', 'It is an independent wowsims.com/forever sheet at 124 buffs (Rogue Discord), so we added it as a cross-check — not as gospel. <b>Where it agrees:</b> its top armor setups match ours for all three specs, Subtlety off hand is Distracting Dagger, Heart of Wyrmthalak + Maelstrom are the top trinkets, and its ring/cloak/amulet/ranged ordering matches. <b>Where it differs:</b> it ranks Persuader just ahead of Felstriker for Subtlety main hand; our runs on the MythicSim engine keep Felstriker #1 on the pre-raid BiS set (Persuader −3.72% in our check; MythicSim’s 16 Dec list has Persuader at −2.99% and Teebu’s at −2.90%) but agree with Simonize on the <i>budget</i> set, where Heartseeker, Persuader and Teebu’s beat Barman Shanker by +1.6% and Ironfoe by +2.0% — those are now weapon combos. It also flagged trinkets we had not covered: Highborne Research Tablet (Alliance quest), Bolt’s Charged Eyeball (The Shaper’s Terrace), Seal of the Dawn (Undead only), Flamebreak Talisman and Molten Heart of the Mountain — now in the trinket cards and Trinket 2 alternatives. Our 50k budget sims confirmed Bolt’s Eyeball (+0.45% Subtlety, +0.32% Assassination) and Highborne Tablet (+0.40% / +0.51%) beat Blackhand’s Breadth. Finally, its Shadowcraft Belt + Dawn Armor budget variant sims +0.47% for us on Subtlety (+0.34% on Assassination; sheet: +0.41%) — listed as a Waist alternative, but Dawn Armor costs ≈300g. Full tables are in <a href="#dps">DPS &amp; stats → Simonize’s rogue sheet</a>.'],
    ['Do I need AV Exalted, Darkmantle or Devilsaur?', '<b>Not with the budget path.</b> Don Julio’s Band needs Exalted with Stormpike Guard in Alterac Valley (Teddys calls it a 10–20 hour grind), the Darkmantle Tier 0.5 questline costs roughly 700–800g+, and the Devilsaur pair is about 50g on an Alliance PvP realm per Teddys. Budget uses badge gear (250 Tarnished Undermine Reals for cloak + ring + belt), a solo-farmable Blackstone Ring, Shadowcraft 5pc and the Devilsaur pair — no Darkmantle, no Dawn Armor, no AV.'],
    ['What are Tarnished Undermine Reals and Pix Xizzix?', 'Badges from WoW Forever content, spent at <b>Pix Xizzix</b> in Stranglethorn Vale. Howler’s Furs (cloak) and Cutthroat’s Signet (ring) cost 75 each, Assassin’s Waistguard (belt) 100, and the Adaptive Combat Assistant trinket 125.'],
    ['Is Molten Core out? Where is Tier 2?', 'No. Phase 1 (opened 9 Dec 2026) has Barrow Deeps, Hyjal Summit and Onyxia’s Lair. Onyxia drops <b>Tier 1 helm tokens</b> instead of Tier 2 helms, and Molten Core is not part of this tier. The roadmap has a legendary Taldramir questline plus two raids and two dungeons in spring 2027, with more in summer.'],
    ['Why don’t the hit totals always match the guides?', 'MythicSim does not publish hit totals, so the explorer adds up the “Improves your chance to hit by X%” lines on each listed item’s tooltip and adds set bonuses (Grimstitch 2pc +1%, Devilsaur 2pc +2%). Teddys says “we’re already at 11% hit” in the video; the tooltip sum on his list is 5.3% + 2% Devilsaur = 7.3%, or 10.3% with Precision 3/3. Both are shown so you can judge for yourself.'],
    ['How do the checklists work?', 'Every list has its own checklist stored in your browser’s <code>localStorage</code> (keys starting <code>wfrogue.check.</code>). Nothing leaves your device. Marks survive reloads in the same browser; <b>Reset checklist</b> clears the current list. If your browser blocks storage on <code>file://</code>, the checkboxes still work for the session.'],
    ['Are drop rates and token sources final?', 'No. Drop rates on Wowhead Forever tooltips moved with the 16 Dec data update, and every rate chip on this page is read from the fresh 17 Dec tooltip snapshot (for example Deathbringer is now 4.62% on the tooltip, Ironfoe 0.98%, Barman Shanker 23.83%, while ConquestCapped still lists its own older figures). Some sources are still unrecorded — the Grimstitch chest/gloves/legs tokens, and a few drops MythicSim flags as “drop unconfirmed”. Re-check before committing to a long farm.'],
  ];
  function renderSources() {
    var srcs = D.sources.map(function (s, i) {
      return '<a class="card source-card" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer"><span class="so-num">' + (i + 1) + '</span><div><h3>' + esc(s.name) + '</h3><p>' + esc(s.what) + '</p><span class="so-link">' + esc(s.url.replace(/^https?:\/\//, '').replace(/\/$/, '')) + ' ' + svg('ext') + '</span></div></a>';
    }).join('');
    var timeline = D.changelog.map(function (c) {
      return '<div class="tl-item"><span class="tl-date">' + esc(c.date) + '</span><span class="tl-dot"></span><p>' + esc(c.text) + '</p></div>';
    }).join('');
    var faq = FAQ.map(function (q, i) {
      return '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q[0]) + ' ' + svg('spark') + '</summary><div class="faq-a">' + q[1] + '</div></details>';
    }).join('');
    $('#sources-content').innerHTML =
      '<div class="sources-grid">' + srcs + '</div>' +
      '<div class="sources-foot">' +
        '<section class="card timeline-card"><h3>Changelog &amp; what changed in the game</h3><div class="timeline">' + timeline + '</div></section>' +
        '<section class="card faq-card"><h3>FAQ</h3><div class="faq-list">' + faq + '</div></section>' +
      '</div>' +
      '<div class="disclaimer"><b>Disclaimers:</b> ' + esc(D.meta.disclaimer) + ' Drop rates and item tooltips are pulled from Wowhead’s Forever database and the WoW Forever 1.60.1 client data, and may differ from in-game reality after hotfixes. DPS numbers belong to their respective simulators and profiles. Checklists and planner choices are stored only in your browser. Icons load from Zamimg when you are online and fall back to monogram tiles offline. <b>No WoW or Battle.net files were read or modified to build this page.</b></div>';
  }

  /* ------------------------------------------------------------------ events */
  function scrollToEl(sel) {
    var el = $(sel);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!t) return;
    var act = t.getAttribute('data-action');
    if (e.preventDefault) e.preventDefault();
    if (act === 'spec') {
      state.spec = t.getAttribute('data-spec');
      if (SPEC_GOALS[state.spec].indexOf(state.goal) === -1) state.goal = 't1';
      state.openAlts = {};
      renderExplorer();
    } else if (act === 'goal') {
      state.goal = t.getAttribute('data-goal');
      state.openAlts = {};
      renderExplorer();
    } else if (act === 'combo') {
      state.combo[state.spec + '|' + state.goal] = t.getAttribute('data-combo');
      storeSet('combo', state.combo);
      renderExplorer();
      var cb = $('.combo-bar [data-action="combo"].active');
      if (cb) cb.focus({ preventScroll: true });
    } else if (act === 'moves-spec') {
      state.movesSpec = t.getAttribute('data-spec');
      renderMoves();
      var mt = $('.mv-tabs [data-action="moves-spec"][data-spec="' + state.movesSpec + '"]');
      if (mt) mt.focus({ preventScroll: true });
    } else if (act === 'open-goal') {
      state.spec = t.getAttribute('data-spec');
      state.goal = t.getAttribute('data-goal');
      state.openAlts = {};
      renderExplorer();
      scrollToEl('#explorer');
    } else if (act === 'toggle-alts') {
      var slotName = t.getAttribute('data-slot');
      var key = goalKey() + '|' + slotName;
      state.openAlts[key] = !state.openAlts[key];
      renderExplorer();
      var btn = $('.alt-toggle[data-slot="' + (window.CSS && CSS.escape ? CSS.escape(slotName) : slotName) + '"]');
      if (btn) btn.focus({ preventScroll: true });
    } else if (act === 'reset-checks') {
      state.checks[goalKey()] = {};
      saveChecks();
      renderExplorer();
    } else if (act === 'scroll-gear') {
      scrollToEl('#explorer');
    } else if (act === 'to-top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (act === 'planner-route') {
      state.planner.routes[t.getAttribute('data-slot')] = t.getAttribute('data-route');
      storeSet('planner', state.planner);
      renderPlanner();
    } else if (act === 'planner-preset') {
      var p = PLANNER_PRESETS[t.getAttribute('data-preset')];
      if (p) {
        state.planner = { routes: Object.assign({}, p.routes), seedPod: p.seedPod };
        storeSet('planner', state.planner);
        renderPlanner();
      }
    } else if (act === 'raid-tab') {
      state.raid = t.getAttribute('data-raid');
      renderRaids();
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'horde-toggle') {
      state.horde = !!t.checked;
      storeSet('horde', state.horde);
      renderExplorer();
    } else if (t.id === 'seed-toggle') {
      state.planner.seedPod = !!t.checked;
      storeSet('planner', state.planner);
      renderPlanner();
    } else if (t.matches && t.matches('input[data-check-slot]')) {
      var ck = goalKey();
      var slotName = t.getAttribute('data-check-slot');
      if (!state.checks[ck]) state.checks[ck] = {};
      if (t.checked) state.checks[ck][slotName] = true; else delete state.checks[ck][slotName];
      saveChecks();
      var row = t.closest('.gear-row');
      if (row) row.classList.toggle('done', !!t.checked);
      updateChecklistUI();
    }
  });

  /* nav highlight + back to top */
  function initChrome() {
    var top = $('#to-top');
    window.addEventListener('scroll', function () {
      if (top) top.classList.toggle('show', window.scrollY > 700);
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      var links = $$('.nav a[data-nav]');
      var map = {};
      links.forEach(function (a) { map[a.getAttribute('data-nav')] = a; });
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (a) { a.classList.remove('active'); });
          var a = map[en.target.id];
          if (a) a.classList.add('active');
        });
      }, { rootMargin: '-38% 0px -55% 0px', threshold: 0 });
      ['gear', 'moves', 'quickref', 'tier-set', 'raids', 'dps', 'extras', 'sources'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) spy.observe(el);
      });
    }
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    renderHero();
    renderExplorer();
    renderMoves();
    renderTierSet();
    renderRaids();
    renderQuickref();
    renderDps();
    renderStats();
    renderExtras();
    renderSources();
    initChrome();
  }

  init();
})();
