// The page: what the visitor picks and types, and the list that follows from it. The answers themselves come from verdict.js.
(function () {
  'use strict';

  const V = window.Verdict;
  const ITEMS = [...window.ITEMS].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const ICONS = 'https://guide.rolc.maxion.gg/wp-content/themes/rolc-guide/assets/ro/item/';
  const GUIDE = 'https://guide.rolc.maxion.gg/items/#item-';
  const STORE = 'sell-or-keep.v1';
  const KINDS = [['', 'ทั้งหมด'], ['keep', 'เก็บ'], ['depends', 'แล้วแต่อาชีพ'], ['hold', 'เก็บไว้ก่อน'], ['sell', 'ขาย']];
  const $ = (id) => document.getElementById(id);

  /** Text only ever goes in as text. */
  function make(tag, props = {}, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  }

  function load() {
    const first = { line: '', off: [...V.OFF_AT_FIRST] };
    try {
      const saved = JSON.parse(localStorage.getItem(STORE));
      const known = saved && V.LINES.some((l) => l.key === saved.line);
      return saved ? { line: known ? saved.line : '', off: Array.isArray(saved.off) ? saved.off.filter((k) => typeof k === 'string') : first.off } : first;
    } catch (e) {
      console.warn('The saved choices could not be read, starting afresh.', e);
      return first;
    }
  }

  function save({ line, off }) {
    try { localStorage.setItem(STORE, JSON.stringify({ line, off })); } catch (e) { console.warn('The choices will not be remembered.', e); }
  }

  let state = { ...load(), kind: '', query: '' };
  const number = (n) => n.toLocaleString('en-US');

  function change(more) {
    const lineChanged = more.line !== undefined && more.line !== state.line;
    state = { ...state, ...more, ...(lineChanged ? { kind: '' } : {}) };
    save(state);
    if (lineChanged) drawPlans();
    else countPlans();
    drawItems();
  }

  // ---- what one can choose

  function drawLines() {
    const pick = (key, name) => make('label', { className: 'pick' },
      make('input', { type: 'radio', name: 'line', value: key, checked: state.line === key, onchange: () => change({ line: key }) }), make('span', { textContent: name }));
    $('lines').append(pick('', 'ทุกสาย'), ...V.LINES.map((l) => pick(l.key, l.name)));
  }

  function drawPlans() {
    const plans = V.plansOf(ITEMS, state.line, Date.now());
    $('planhint').textContent = state.line ? 'เอาเครื่องหมายออกจากสิ่งที่ทำแล้วหรือไม่คิดจะทำ' : 'เลือกสายก่อน แล้วจะบอกจำนวนที่ต้องเก็บ';
    $('ticks').replaceChildren(...plans.map(({ key, label }) => {
      const flip = (e) => change({ off: e.target.checked ? state.off.filter((k) => k !== key) : [...state.off, key] });
      return make('label', { className: 'tick' }, make('input', { type: 'checkbox', checked: !state.off.includes(key), onchange: flip }), make('span', { textContent: label }));
    }));
    countPlans();
  }

  function countPlans() {
    const plans = V.plansOf(ITEMS, state.line, Date.now());
    $('plancount').textContent = `${plans.filter((p) => !state.off.includes(p.key)).length} จาก ${plans.length}`;
  }

  function drawFilter(counts, total) {
    $('filter').replaceChildren(...KINDS.filter(([kind]) => !kind || counts[kind] || state.kind === kind).map(([kind, name]) => {
      const button = make('button', { type: 'button', onclick: () => { change({ kind }); $('filter').querySelector('[aria-pressed=true]').focus(); } }, make('b', { textContent: number(kind ? counts[kind] || 0 : total) }), name);
      button.setAttribute('aria-pressed', String(state.kind === kind));
      return button;
    }));
  }

  // ---- the answers

  const useText = (u) => {
    const who = u.closed ? `${u.cls} ${u.label} (ยังไม่เปิด)` : !state.line && u.cls && !u.label.includes(u.cls) ? `${u.cls} ${u.label}` : u.label;
    return [who, u.n ? number(u.n) : '', u.what && !u.what.startsWith(u.label) ? `(${u.what})` : ''].filter(Boolean).join(' ');
  };

  function reason(item, verdict) {
    if (item.system) return 'ใช้ในระบบของเกม อย่าขาย';
    if (item.refine) return item.refine;
    if (verdict.kind === 'depends') return `${[...new Set(verdict.uses.map((u) => u.cls))].join(', ')} ใช้`;
    if (verdict.uses.length) return [...new Set(verdict.uses.map(useText))].join(', ');
    if (verdict.kind === 'hold') return item.chance ? `หายาก ดรอปไม่เกิน ${item.chance}%` : 'ยังไม่รู้ว่าหาได้จากไหน';
    const others = [...new Set((item.uses || []).map((u) => u.cls).filter(Boolean))];
    if (others.length) return `ใช้เฉพาะ ${others.join(', ')}`;
    if ((item.uses || []).some((u) => u.key === 'craft')) return 'ใช้คราฟต์หมวกหรือคอสตูมเท่านั้น';
    return 'ไม่พบที่ใช้ใน ROLC ตอนนี้';
  }

  function answer(item, { kind, amount, uses }) {
    const box = (big, small, long) => make('span', { className: long ? 'answer long' : 'answer' }, make('b', { textContent: big }), ...(small ? [small] : []));
    if (kind === 'sell') return box('ขาย', item.zeny ? `ราว ${number(item.zeny)} z` : 'ไม่ได้ราคา');
    if (kind === 'depends') return box('แล้วแต่อาชีพ', '', true);
    if (kind === 'hold') return box('เก็บไว้ก่อน', amount ? `${number(amount)} ชิ้น` : '', true);
    if (amount === null) return box('เก็บ', 'ทั้งหมด');
    if (!amount) return box('เก็บ', 'เท่าที่ใช้');
    return box('เก็บ', `${number(amount)}${uses.some((u) => !u.n) ? ' ขึ้นไป' : ''} ชิ้น`);
  }

  function details(item) {
    const rows = [
      ['ใช้ทำอะไร', [...new Set((item.uses || []).map((u) => [u.cls, u.closed ? '(ยังไม่เปิด)' : '', u.label, u.n ? number(u.n) : '', u.what && !u.what.startsWith(u.label) ? `(${u.what})` : ''].filter(Boolean).join(' ')))].join(', ')],
      ['ร้านรับซื้อ', item.zeny ? `ราว ${number(item.zeny)} z ต่อชิ้น` : '0 z'],
      ['โอกาสดรอปสูงสุด', item.chance ? `${item.chance}%` : 'ไม่รู้'],
      ['RO เดิมเคยใช้', item.old || ''],
      ['ผู้เล่นเกาหลีแนะนำ', item.korea || ''],
    ].filter(([, text]) => text);
    const link = item.guide ? [make('dd', { className: 'link' }, make('a', { href: GUIDE + item.id, target: '_blank', rel: 'noopener', textContent: 'ดูว่าดรอปจากตัวไหนในไกด์ทางการ' }))] : [];
    return make('dl', { className: 'more' }, ...rows.flatMap(([name, text]) => [make('dt', { textContent: name }), make('dd', { textContent: text })]), ...link);
  }

  function row(item, verdict) {
    const img = make('img', { alt: '', loading: 'lazy', decoding: 'async', width: 24, height: 24, onerror: (e) => e.target.remove() });
    img.src = `${ICONS}${item.id}.png`;
    const summary = make('summary', {}, make('span', { className: 'icon' }, img),
      make('span', { className: 'about' }, make('span', { className: 'name', textContent: item.name }), make('span', { className: 'why', textContent: reason(item, verdict) })), answer(item, verdict));
    const box = make('details', {}, summary);
    box.addEventListener('toggle', () => { if (box.open && box.childElementCount === 1) box.append(details(item)); });
    return make('li', { className: verdict.kind }, box);
  }

  function drawItems() {
    const active = new Set(V.plansOf(ITEMS, state.line, Date.now()).map((p) => p.key).filter((k) => !state.off.includes(k)));
    const found = ITEMS.filter((i) => V.matches(i, state.query)).map((item) => ({ item, verdict: V.verdictOf(item, state.line, active) }));
    const counts = found.reduce((c, { verdict: { kind } }) => ({ ...c, [kind]: (c[kind] || 0) + 1 }), {});
    const shown = found.filter(({ verdict }) => !state.kind || verdict.kind === state.kind);
    drawFilter(counts, found.length);
    $('items').replaceChildren(...shown.map(({ item, verdict }) => row(item, verdict)));
    $('count').textContent = `พบ ${shown.length} ชิ้น`;
    $('empty').hidden = shown.length > 0;
    $('empty').textContent = found.length ? 'ไม่มีไอเทมในกลุ่มนี้ กด "ทั้งหมด" เพื่อดูกลุ่มอื่น' : `ไม่พบ "${state.query}" ลองพิมพ์ชื่ออังกฤษแค่บางส่วน ลิสต์นี้ไม่มีอุปกรณ์ การ์ด ยาและอาหาร`;
  }

  $('q').addEventListener('input', (e) => {
    const query = e.target.value.trim();
    document.body.classList.toggle('searching', query !== '');
    change({ query });
  });
  $('plans').open = window.matchMedia('(min-width: 56rem)').matches;
  $('choices').addEventListener('submit', (e) => e.preventDefault());
  drawLines();
  drawPlans();
  drawItems();
})();
