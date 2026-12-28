// Says of one thing whether to keep or sell it, for the class line and the plans chosen. Knows nothing of the page.
(function (root) {
  'use strict';

  const LINES = Object.freeze([
    { key: 'novice', name: 'Novice', classes: ['Novice'], closed: [] },
    { key: 'swordman', name: 'Swordman', classes: ['Swordman', 'Knight'], closed: ['Crusader'] },
    { key: 'mage', name: 'Mage', classes: ['Mage', 'Wizard'], closed: ['Sage'] },
    { key: 'archer', name: 'Archer', classes: ['Archer', 'Hunter'], closed: ['Bard', 'Dancer'] },
    { key: 'acolyte', name: 'Acolyte', classes: ['Acolyte', 'Priest'], closed: ['Monk'] },
    { key: 'merchant', name: 'Merchant', classes: ['Merchant', 'Blacksmith'], closed: ['Alchemist'] },
    { key: 'thief', name: 'Thief', classes: ['Thief', 'Assassin'], closed: ['Rogue'] },
  ].map(Object.freeze));

  const OFF_AT_FIRST = Object.freeze(['craft']);
  const EVENT_ENDS = Date.UTC(2027, 0, 13, 17); // the end of 13 January 2027 in Thailand
  const isWork = (use) => /:(forge|arrows)$/.test(use.key); // made one at a time, so the amounts are not added up

  const lineOf = (key) => LINES.find((l) => l.key === key) || null;

  /** Without a line only what everyone can do is a plan. @returns {{key:string, label:string, cls:string}[]} in the order of the classes */
  function plansOf(items, lineKey, now) {
    const line = lineOf(lineKey);
    const classes = [...(line ? line.classes : []), ''];
    const found = new Map();
    for (const cls of classes) {
      for (const use of items.flatMap((i) => i.uses || [])) {
        const over = use.key === 'event' && now >= EVENT_ENDS;
        if (use.cls === cls && !use.closed && !over && !found.has(use.key)) found.set(use.key, { key: use.key, label: use.label, cls });
      }
    }
    return [...found.values()];
  }

  function amountOf(uses) {
    const quests = uses.filter((u) => !isWork(u)).reduce((sum, u) => sum + u.n, 0);
    return quests + Math.max(0, ...uses.filter(isWork).map((u) => u.n));
  }

  /**
   * @param {object} item one of items.js
   * @param {string} lineKey '' = no class chosen
   * @param {Set<string>} active keys of the plans that are on
   * @returns {{kind:'keep'|'hold'|'depends'|'sell', amount:number|null, uses:object[]}} amount null = all of it, 0 = as many as are used
   */
  function verdictOf(item, lineKey, active) {
    const uses = item.uses || [];
    const line = lineOf(lineKey);
    if (item.system || item.refine) return { kind: 'keep', amount: null, uses: [] };
    const mine = uses.filter((u) => !u.closed && active.has(u.key) && (u.cls === '' || (line && line.classes.includes(u.cls))));
    if (mine.length) return { kind: 'keep', amount: amountOf(mine), uses: mine };
    if (!line && uses.some((u) => u.cls && !u.closed)) return { kind: 'depends', amount: null, uses: uses.filter((u) => u.cls && !u.closed) };
    const later = uses.filter((u) => u.closed && (!line || line.closed.includes(u.cls)));
    if (later.length) return { kind: 'hold', amount: amountOf(later), uses: later };
    return { kind: item.rare ? 'hold' : 'sell', amount: null, uses: [] };
  }

  const letters = (text) => text.toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g, '');
  const matches = (item, query) => letters(item.name).includes(letters(query));

  const api = Object.freeze({ LINES, OFF_AT_FIRST, EVENT_ENDS, plansOf, verdictOf, matches });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Verdict = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
