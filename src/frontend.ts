import { advanceWorldTime, buildPipeString, defaultRpgState, normalizeBondName, parseBondLedger, parseRpgState, parseTimers, timerKey, weekdayMismatch } from './state.js';
import { setupNotes } from './notes.js';
import { setupLore } from './lore.js';
import { setupLog } from './log.js';
import { PANEL_CSS, SKINS, normalizeSkin, headHtml, topHtml, tabStrip, itemList, miniUnits, hostiles, pct, fogStarGlyph, sysIcon, emblemLayersHtml, emblemBackground, emblemEditorHtml, EMBLEM_SHAPES, EMBLEM_SLIDERS, EMBLEM_LAYER_DEFAULT, EMBLEM_BUILTIN_DEFAULT, EMBLEM_MAX, saoVitalsHtml, saoClockHtml, SAO_BAR_STYLES, normalizeSaoBarStyle, SAO_FONT_OPTIONS, normalizeSaoFont, saoFontStack, saoWebfontHref, drawSaoBar, SAO_ORBS, saoRailHtml, saoPopoutHtml, statsGrid } from './panel';

/** The minimized widget's size, per skin: a narrow edge-tab shape for Classic/System
 * (matching the original's docked tab), a round orb only for Gray Fog (matching
 * its distinct turning-star orb). */
function minimizedSize(skin) {
  if (skin === 'system') return { w: 26, h: 56 };
  if (skin === 'fog') return { w: 44, h: 44 };
  return { w: 30, h: 56 };
}

/** Gray Fog's Cinzel/Grenze Gotisch pairing needs a webfont; load it the same way the
 * original did -- a <link> appended to <head> the first time Fog is actually selected,
 * rather than an unconditional @import in the injected stylesheet (which some hosts'
 * CSP blocks inside a dynamically-added <style> tag, and which would fetch the fonts
 * even for people who never use this skin). */
let fogWebfontLoaded = false;
function ensureFogWebfont() {
  if (fogWebfontLoaded || typeof document === 'undefined') return;
  fogWebfontLoaded = true;
  try {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=EB+Garamond:wght@400;500;600&family=Grenze+Gotisch:wght@500;600&display=swap';
    document.head.appendChild(link);
  } catch { /* no network access in this host; the font-family fallbacks still apply */ }
}

/** SAO's font is user-selectable (unlike Fog's fixed pairing above), so this re-points
 * one shared <link> to whichever Google Fonts family the current choice needs -- or
 * leaves it alone if the choice needs no fetch (the system sans, or "custom" with
 * nothing typed in yet). */
function ensureSaoWebfont(href) {
  if (!href || typeof document === 'undefined') return;
  try {
    let link = document.getElementById('rpg-sao-webfont');
    if (link && link.getAttribute('href') === href) return;
    if (!link) {
      link = document.createElement('link');
      link.id = 'rpg-sao-webfont';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    link.href = href;
  } catch { /* no network access in this host; the font-family fallbacks still apply */ }
}


const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
function bar(label, current, maximum) {
  const curr = Number.parseFloat(current), max = Number.parseFloat(maximum);
  const percent = Number.isFinite(curr) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(100, curr / max * 100)) : 0;
  return `<div><span>${escapeHtml(label)}: ${escapeHtml(current)}/${escapeHtml(maximum)}</span><div class="bar"><i style="width:${percent}%"></i></div></div>`;
}
function listBlock(title, values) {
  return `<section><h3>${escapeHtml(title)}</h3>${values?.length ? `<ul>${values.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : '<span class="muted">None</span>'}</section>`;
}
const TIMER_KIND_STYLE = {
  DOOM: { color: '#ff5252', icon: '☠️', zero: 'TRIGGERED' },
  EVENT: { color: '#ce93d8', icon: '📅', zero: 'NOW' },
  DEBUFF: { color: '#ff9800', icon: '⚠️', zero: 'ENDED' },
  BUFF: { color: '#69f0ae', icon: '✨', zero: 'ENDED' },
  CD: { color: '#90caf9', icon: '⏳', zero: 'READY' },
};
const TIMER_KIND_RANK = { DOOM: 0, EVENT: 1, DEBUFF: 2, BUFF: 3, CD: 4 };
const TIMER_PERSISTENT_KINDS = ['EVENT', 'DOOM'];
function timerKindStyle(kind) {
  return TIMER_KIND_STYLE[String(kind || 'CD').toUpperCase()] || TIMER_KIND_STYLE.CD;
}
function timerInfo(timer, worldTime) {
  const kind = String(timer.kind || 'CD').toUpperCase();
  const zero = timerKindStyle(kind).zero;
  const value = String(timer.value ?? '').trim();
  // Charges count uses, not time, and (matching the original's TIMER_CHARGE_RE)
  // is only recognized with an explicit x/uses/charges suffix -- a bare "3/5"
  // with no suffix is a turn-count fraction, handled below.
  const charges = value.match(/^(-?\d+)(?:\s*\/\s*(\d+))?\s*(x|×|uses?|charges?)$/i);
  if (charges) {
    const current = Number(charges[1]), total = charges[2] ? Number(charges[2]) : null;
    const done = current <= 0;
    return { kind, mode: 'charges', current, total, done, suffix: charges[3] || '', label: done ? zero : `${current}${total !== null ? `/${total}` : ''}${charges[3] ? ` ${charges[3]}` : ''}`, pct: total ? Math.max(0, Math.min(100, current / total * 100)) : null, sortKey: done ? Infinity : 0.5 + current };
  }
  const fraction = value.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const current = Number(fraction[1]), total = Number(fraction[2]);
    const done = current <= 0;
    return { kind, mode: 'turns', current, total, done, label: done ? zero : `${current}/${total} turns`, pct: total > 0 ? Math.max(0, Math.min(100, current / total * 100)) : 0, sortKey: done ? Infinity : current };
  }
  const number = value.match(/^(-?\d+)\s*(turns?|rounds?)?$/i);
  if (number) {
    const current = Number(number[1]);
    const done = current <= 0;
    return { kind, mode: 'turns', current, done, label: done ? zero : `${current} ${number[2] || 'turns'}`, pct: null, sortKey: done ? Infinity : current };
  }
  const date = value.match(/^(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s*,?\s+)?([a-z]{3,9})\s+(\d{1,2})(?:\s+(\d{1,4}))?(?:\s*,?\s+(\d{1,2}:\d{2}))?$/i);
  const clockOnly = value.match(/^(\d{1,2}):(\d{2})$/);
  if (date || clockOnly) {
    const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    const monthDays = [31,28,31,30,31,30,31,31,30,31,30,31];
    const minuteAt = (month, day, year, clock) => {
      const monthIndex = months.indexOf(String(month).slice(0,3).toLowerCase());
      if (monthIndex < 0) return null;
      const [hour, minute] = String(clock || '00:00').split(':').map(Number);
      return (Number(year) * 365 + monthDays.slice(0, monthIndex).reduce((a,b) => a+b, 0) + Number(day) - 1) * 1440 + hour * 60 + minute;
    };
    const now = minuteAt(worldTime.month || 'Jan', worldTime.day || 1, worldTime.year || 2055, worldTime.clock || '12:00');
    let then = clockOnly ? minuteAt(worldTime.month || 'Jan', worldTime.day || 1, worldTime.year || 2055, value) : minuteAt(date[1], date[2], date[3] || worldTime.year || 2055, date[4]);
    if (clockOnly && then <= now) then += 1440;
    if (date && !date[3] && then <= now) then = minuteAt(date[1], date[2], Number(worldTime.year || 2055) + 1, date[4]);
    if (then !== null) {
      const remaining = Math.max(0, then - now), days = Math.floor(remaining / 1440), hours = Math.floor(remaining % 1440 / 60), minutes = remaining % 60;
      const done = remaining <= 0;
      return { kind, mode: 'time', done, pct: null, label: done ? zero : days ? `${days}d ${hours}h remaining` : hours ? `${hours}h ${minutes}m remaining` : `${minutes}m remaining`, sortKey: done ? Infinity : remaining / 60 };
    }
  }
  return { kind, mode: 'raw', done: false, pct: null, label: value || 'No value', sortKey: Infinity };
}
function manualEditChanges(before, after) {
  const changes = [];
  const clean = (value) => String(value === undefined || value === null ? '∅' : typeof value === 'object' ? JSON.stringify(value) : value).replace(/[;\r\n]/g, ', ').replace(/\s+/g, ' ').trim().slice(0, 140);
  const add = (label, oldValue, newValue) => {
    if (JSON.stringify(oldValue ?? null) !== JSON.stringify(newValue ?? null)) changes.push(`${label}: ${clean(oldValue)} -> ${clean(newValue)}`);
  };
  const listDiff = (label, oldList = [], newList = []) => {
    const oldSet = new Set(oldList.map(String)), newSet = new Set(newList.map(String));
    for (const value of newSet) if (!oldSet.has(value)) changes.push(`${label} added: ${clean(value)}`);
    for (const value of oldSet) if (!newSet.has(value)) changes.push(`${label} removed: ${clean(value)}`);
  };
  add('Location', before.location, after.location);
  add('World time', before.world_time, after.world_time);
  add('Combat', `${before.combat?.active ? `Round ${before.combat.round}` : 'Off'}`, `${after.combat?.active ? `Round ${after.combat.round}` : 'Off'}`);
  const compareEntity = (label, oldEntity, newEntity) => {
    if (!oldEntity || !newEntity) return;
    add(`${label} name`, oldEntity.name, newEntity.name);
    for (const key of ['hp_curr', 'hp_max', 'mp_curr', 'mp_max', 'dankcoin', 'bond']) add(`${label} ${key.replace('_', ' ')}`, oldEntity[key], newEntity[key]);
    for (const key of ['atk', 'matk', 'def', 'satk', 'sdef']) add(`${label} ${key.toUpperCase()}`, oldEntity.stats?.[key], newEntity.stats?.[key]);
    for (const key of ['inventory', 'skills', 'passives', 'masteries', 'status_effects']) listDiff(`${label} ${key.replace('_', ' ')}`, oldEntity[key], newEntity[key]);
  };
  compareEntity('Player', before, after);
  for (const [group, label] of [['party', 'Party member'], ['enemies', 'Enemy'], ['npcs', 'NPC']]) {
    const oldMap = new Map((before[group] || []).map((entity) => [normalizeBondName(entity.name), entity]));
    const newMap = new Map((after[group] || []).map((entity) => [normalizeBondName(entity.name), entity]));
    for (const [key, entity] of newMap) {
      const old = oldMap.get(key);
      if (!old) changes.push(`${label} added: ${clean(entity.name)}`);
      else compareEntity(entity.name || label, old, entity);
    }
    for (const [key, entity] of oldMap) if (!newMap.has(key)) changes.push(`${label} removed: ${clean(entity.name)}`);
  }
  for (const key of ['quests', 'env_effects']) listDiff(key === 'quests' ? 'Quest' : 'Environment effect', before[key], after[key]);
  add('Bond ledger', before.bonds, after.bonds);
  add('Timers', before.timers, after.timers);
  return changes.slice(0, 50);
}
function entityCard(entity) {
  const bond = entity.bond === undefined ? '' : ` <small class="muted">Bond ${Number(entity.bond) >= 101 ? '∞' : escapeHtml(entity.bond)}</small>`;
  const vehicleEnergy = ['car', 'ship'].includes(String(entity.type || '').toLowerCase());
  const energy = vehicleEnergy ? ['EN', entity.en_curr ?? entity.mp_curr ?? '???', entity.en_max ?? entity.mp_max ?? '???'] : ['MP', entity.mp_curr ?? entity.en_curr ?? '???', entity.mp_max ?? entity.en_max ?? '???'];
  const meters = '';
  const statuses = '';
  const details = [['Inventory', entity.inventory], ['Skills', entity.skills], ['Passives', entity.passives], ['Masteries', entity.masteries]]
    .filter(([, values]) => values?.length).map(([label, values]) => `<p><strong>${label}:</strong> ${values.map(escapeHtml).join(', ')}</p>`).join('');
  const type = entity.type ? `<span class="muted">${escapeHtml(entity.type)}</span>` : '';
  return `<section><h3>${escapeHtml(entity.name || 'Unknown')} ${bond}</h3>${type}<div class="grid">${bar('HP', entity.hp_curr ?? '???', entity.hp_max ?? '???')}${bar(energy[0], energy[1], energy[2])}</div><p class="muted">${Object.entries(entity.stats || {}).map(([key, value]) => `${escapeHtml(key.toUpperCase())} ${escapeHtml(value)}`).join(' · ')}</p>${meters ? `<p>${meters}</p>` : ''}${statuses ? `<p>${statuses}</p>` : ''}${details ? `<details><summary>Inventory and abilities</summary>${details}</details>` : ''}</section>`;
}
function entityControls(entity, ref, disabled = false) {
  const energy = ['car', 'ship'].includes(String(entity.type || '').toLowerCase()) ? 'EN' : 'MP';
  const statuses = (entity.status_effects || []).map((status, index) => `<button type="button" class="rpg-pill" data-status-remove="${escapeHtml(ref)}" data-status-index="${index}" title="Remove ${escapeHtml(status)}" ${disabled ? 'disabled' : ''}>${escapeHtml(status)} ×</button>`).join(' ');
  const meterRows = (entity.meters || []).map((meter, index) => `<div class="meter-row"><strong>${escapeHtml(meter.name)}: ${escapeHtml(meter.curr)}/${escapeHtml(meter.max)}</strong><div class="timer-actions"><button type="button" data-meter-adjust="${escapeHtml(ref)}" data-meter-index="${index}" data-delta="-1" ${disabled ? 'disabled' : ''}>−1</button><button type="button" data-meter-adjust="${escapeHtml(ref)}" data-meter-index="${index}" data-delta="1" ${disabled ? 'disabled' : ''}>+1</button><button type="button" data-meter-remove="${escapeHtml(ref)}" data-meter-index="${index}" ${disabled ? 'disabled' : ''}>Remove</button></div>${bar(meter.name, meter.curr, meter.max)}</div>`).join('');
  return `<div class="status-actions"><button type="button" data-resource-change="${escapeHtml(ref)}" data-resource="hp" data-delta="-5" ${disabled ? 'disabled' : ''}>HP −5</button><button type="button" data-resource-change="${escapeHtml(ref)}" data-resource="hp" data-delta="5" ${disabled ? 'disabled' : ''}>HP +5</button><button type="button" data-resource-change="${escapeHtml(ref)}" data-resource="energy" data-delta="-5" ${disabled ? 'disabled' : ''}>${energy} −5</button><button type="button" data-resource-change="${escapeHtml(ref)}" data-resource="energy" data-delta="5" ${disabled ? 'disabled' : ''}>${energy} +5</button></div><div class="meter-list"><h4>Meters</h4>${meterRows || '<span class="muted">No meters</span>'}<div class="status-actions"><label class="status-add"><input data-new-meter="${escapeHtml(ref)}" type="text" placeholder="Name:Current/Max" ${disabled ? 'disabled' : ''}><button type="button" data-meter-add="${escapeHtml(ref)}" ${disabled ? 'disabled' : ''}>Add meter</button></label></div></div><div class="status-actions">${statuses || '<span class="muted">No status effects</span>'}<label class="status-add"><input data-status-value="${escapeHtml(ref)}" type="text" placeholder="Add status effect" ${disabled ? 'disabled' : ''}><button type="button" data-status-add="${escapeHtml(ref)}" ${disabled ? 'disabled' : ''}>Add</button></label></div>`;
}
function interactiveEntityCard(entity, ref, disabled = false) {
  const [group] = String(ref).split(':');
  const roster = ['party', 'enemies', 'npcs'].includes(group) ? `<div class="rpg-actions"><span class="muted">Move to:</span>${[['party','Party'],['enemies','Enemy'],['npcs','NPC']].filter(([key]) => key !== group).map(([key,label]) => `<button type="button" data-move-entity="${escapeHtml(ref)}" data-move-to="${key}" ${disabled ? 'disabled' : ''}>${label}</button>`).join('')}<button type="button" data-remove-entity="${escapeHtml(ref)}" ${disabled ? 'disabled' : ''}>Remove</button></div>` : '';
  return entityCard(entity).replace(/<\/section>$/, `${entityControls(entity, ref, disabled)}${roster}</section>`);
}
function entityGroup(title, group, entities, disabled) {
  const singular = { party: 'party member', enemies: 'enemy', npcs: 'NPC' }[group];
  const cards = (entities || []).map((entity, index) => interactiveEntityCard(entity, `${group}:${index}`, disabled)).join('');
  return `<section><h3>${title}</h3>${cards || '<p class="muted">None in scene</p>'}<div class="status-actions"><label class="status-add"><input type="text" data-new-entity="${group}" placeholder="New ${singular} name" ${disabled ? 'disabled' : ''}><button type="button" data-add-entity="${group}" ${disabled ? 'disabled' : ''}>Add ${singular}</button></label></div></section>`;
}

export function setup(ctx) {
  // ---- panel layout (local to this browser) ----
  const LAYOUT_KEY = 'rpg-hud-layout';
  const layout = { w: 300, bodyH: 220, minimized: false, tab: 'party' };
  try { Object.assign(layout, JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}')); } catch { /* ignore */ }
  layout.w = Math.max(240, Math.min(720, Number(layout.w) || 300));
  layout.bodyH = Math.max(80, Math.min(900, Number(layout.bodyH) || 220));
  const saveLayout = () => { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch { /* ignore */ } };

  // ---- host surface: a floating widget (drawer tab as a fallback) ----
  let widget = null;
  let tab = null;
  try {
    // A saved layout.w from a previous (desktop) session can be wider than today's
    // viewport, so the very first frame we hand the host has to clamp against it too --
    // fit() takes over for every render after this one, but this seeds the first.
    const initVw = Math.max(200, Math.floor(window.visualViewport?.width || window.innerWidth));
    const initW = layout.minimized ? 44 : Math.max(200, Math.min(layout.w, initVw - 8));
    widget = ctx.ui.createFloatWidget({ width: initW, height: layout.minimized ? 44 : 480, initialPosition: { x: Math.max(8, initVw - initW - 20), y: 50 }, snapToEdge: false, tooltip: 'RPG HUD', chromeless: true });
  } catch { widget = null; }
  if (!widget) tab = ctx.ui.registerDrawerTab({ id: 'rpg-hud', title: 'RPG HUD', shortName: 'RPG HUD', description: 'View RPG state from this chat', keywords: ['stats', 'party', 'inventory', 'quests'], headerTitle: 'RPG HUD' });
  const removeStyle = ctx.dom.addStyle(PANEL_CSS);
  const root = document.createElement('div');
  root.className = 'rpg-hud';
  (widget ? widget.root : tab.root).replaceChildren(root);

  // ---- SAO skin: two extra satellite widgets (vitals card, clock), freely draggable and
  // independently positioned via the host's own float-widget drag/position machinery -- the
  // same `widget` above (the tabbed panel) doubles as the third piece ("console"). Created
  // lazily the first time the skin becomes 'sao', torn down when it stops being 'sao'. ----
  let saoVitalsWidget = null, saoClockWidget = null, saoVitalsRoot = null, saoClockRoot = null;
  let saoDragUnsubs = [];
  function saoDefaultPos(piece) {
    // Vitals docks top-left; clock sits just to its right rather than off at the console's own
    // default spot (window width - 320ish), which on a narrow window would otherwise overlap it.
    if (piece === 'vitals') return [16, 50];
    if (piece === 'clock') return [250, 50];
    return [16, 50];
  }
  function destroySaoWidgets() {
    saoDragUnsubs.forEach((unsubscribe) => { try { unsubscribe?.(); } catch { /* ignore */ } });
    saoDragUnsubs = [];
    try { saoVitalsWidget?.destroy(); } catch { /* ignore */ }
    try { saoClockWidget?.destroy(); } catch { /* ignore */ }
    saoVitalsWidget = null; saoClockWidget = null; saoVitalsRoot = null; saoClockRoot = null;
  }
  // Only live, final-position snapping: the host's float-widget API reports a drag's result
  // once it's done (onDragEnd), not continuously while it's in progress, so -- unlike the
  // original's live ghost-guide lines -- this nudges the dropped piece into alignment with
  // the other two pieces' edges/centres and the viewport edges, rather than showing guides
  // as you drag.
  function saoSnapOnRelease(piece, pos, size) {
    const SNAP = 14;
    const rects = [];
    const consolePos = widget?.getPosition?.();
    if (consolePos) {
      const minSize = layout.minimized ? minimizedSize(normalizeSkin(theme)) : null;
      rects.push({ x: consolePos.x, y: consolePos.y, w: minSize ? minSize.w : layout.w, h: minSize ? minSize.h : (root.offsetHeight || 300) });
    }
    for (const [key, handle, el] of [['vitals', saoVitalsWidget, saoVitalsRoot], ['clock', saoClockWidget, saoClockRoot]]) {
      if (key === piece || !handle || !el) continue;
      const p = handle.getPosition?.();
      if (p) rects.push({ x: p.x, y: p.y, w: el.offsetWidth || 0, h: el.offsetHeight || 0 });
    }
    const xs = [0, window.innerWidth], ys = [0, window.innerHeight];
    for (const r of rects) { xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
    const nearest = (value, targets) => targets.reduce((best, t) => { const d = Math.abs(value - t); return d <= SNAP && (!best || d < best.d) ? { d, t } : best; }, null);
    let { x, y } = pos;
    const leftHit = nearest(x, xs), rightHit = nearest(x + size.w, xs);
    if (leftHit) x = leftHit.t; else if (rightHit) x = rightHit.t - size.w;
    const topHit = nearest(y, ys), bottomHit = nearest(y + size.h, ys);
    if (topHit) y = topHit.t; else if (bottomHit) y = bottomHit.t - size.h;
    return { x, y };
  }
  function saoPieceWidget(piece, width, height) {
    const pos = saoPosSetting[piece] || saoDefaultPos(piece);
    const handle = ctx.ui.createFloatWidget({ width, height, initialPosition: { x: pos[0], y: pos[1] }, snapToEdge: false, resizable: false, tooltip: piece === 'vitals' ? 'Vitals' : 'Clock', chromeless: true });
    const el = document.createElement('div');
    handle.root.replaceChildren(el);
    const unsubscribe = handle.onDragEnd?.((droppedPos) => {
      const snapped = saoSnapOnRelease(piece, droppedPos, { w: el.offsetWidth || width, h: el.offsetHeight || height });
      if (snapped.x !== droppedPos.x || snapped.y !== droppedPos.y) handle.moveTo(snapped.x, snapped.y);
      saoPosSetting = { ...saoPosSetting, [piece]: [snapped.x, snapped.y] };
      ctx.sendToBackend({ type: 'set_sao_pos', piece, pos: [snapped.x, snapped.y] });
    });
    if (unsubscribe) saoDragUnsubs.push(unsubscribe);
    return { handle, el };
  }
  // saoVitalsRoot/saoClockRoot live inside their OWN host-provided float-widget roots,
  // separate from the main panel's root entirely -- so neither the fontScale font-size
  // nor any CSS cascading from the main panel ever reaches them, and their box size is
  // whatever literal width/height we hand the host, with no viewport awareness at all.
  // Both need their own scale + clamp applied directly, same inputs as the main panel.
  function saoPieceSize(baseW, baseH) {
    const vw = Math.max(200, viewportW());
    const w = Math.max(70, Math.min(Math.round(baseW * fontScale), vw - 20));
    const h = Math.max(50, Math.round(baseH * fontScale));
    return [w, h];
  }
  function syncSaoWidgets() {
    if (normalizeSkin(theme) !== 'sao') { if (saoVitalsWidget || saoClockWidget) destroySaoWidgets(); return; }
    if (!saoVitalsWidget) { try { ({ handle: saoVitalsWidget, el: saoVitalsRoot } = saoPieceWidget('vitals', ...saoPieceSize(220, 280))); } catch { /* host may not support extra float widgets */ } }
    if (!saoClockWidget) { try { ({ handle: saoClockWidget, el: saoClockRoot } = saoPieceWidget('clock', ...saoPieceSize(116, 108))); } catch { /* ignore */ } }
  }
  function renderSaoSatellites() {
    if (normalizeSkin(theme) !== 'sao' || !state) return;
    const font = saoFontStack(saoFont, saoCustomFont);
    const vm = viewModel('sao');
    if (saoVitalsRoot) {
      saoVitalsRoot.innerHTML = saoVitalsHtml(vm, state);
      saoVitalsRoot.style.setProperty('--sao-font', font);
      saoVitalsRoot.style.fontSize = `${0.9 * fontScale}em`;
      paintSaoBars(saoVitalsRoot);
      saoVitalsWidget?.setSize?.(...saoPieceSize(220, 280));
    }
    if (saoClockRoot) {
      saoClockRoot.innerHTML = saoClockHtml(vm, saoClockStyle);
      saoClockRoot.style.setProperty('--sao-font', font);
      saoClockRoot.style.fontSize = `${0.9 * fontScale}em`;
      saoClockWidget?.setSize?.(...(saoClockStyle === 'digital' ? saoPieceSize(196, 68) : saoPieceSize(116, 108)));
    }
  }

  // A bar's pixel size isn't known from a string template, so saoBarMarkup() (panel.ts)
  // only ever emits an empty, percent/color-tagged container; this measures each one
  // after layout and fills it in via drawSaoBar(), tweening from the bar's last known
  // percentage (keyed by data-key, which survives the element itself being torn down
  // and recreated on every re-render) rather than snapping straight to the new value.
  const saoLastPct = new Map();
  const saoTweenTokens = new Map();
  function paintSaoBars(container) {
    if (!container) return;
    const bars = [...container.querySelectorAll('.sao-svgbar')];
    if (!bars.length) return;
    const animate = saoAnimate && !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const sizes = bars.map((el) => { const q = el.getBoundingClientRect(); return { W: Math.round(q.width * 100) / 100, H: Math.round(q.height * 100) / 100 }; });
    bars.forEach((el, i) => {
      const { W, H } = sizes[i];
      const target = Math.min(100, Math.max(0, Number.parseFloat(el.dataset.pct || '0')));
      const c1 = el.dataset.c1, c2 = el.dataset.c2, key = el.dataset.key;
      const draw = (p) => { el.innerHTML = drawSaoBar(saoBarStyle, W, H, p, c1, c2); };
      if (!animate || !key) { draw(target); if (key) saoLastPct.set(key, target); return; }
      const from = saoLastPct.has(key) ? saoLastPct.get(key) : target;
      if (Math.abs(from - target) < 0.4) { saoLastPct.set(key, target); draw(target); return; }
      const token = (saoTweenTokens.get(key) || 0) + 1; // supersede any running tween for this bar
      saoTweenTokens.set(key, token);
      const t0 = performance.now(), dur = 420;
      const ease = (x) => 1 - (1 - x) ** 3;
      const step = (now) => {
        if (saoTweenTokens.get(key) !== token || !el.isConnected) return;
        const k = Math.min(1, (now - t0) / dur);
        const v = from + (target - from) * ease(k);
        saoLastPct.set(key, v);
        draw(v);
        if (k < 1) requestAnimationFrame(step); else saoLastPct.set(key, target);
      };
      requestAnimationFrame(step);
    });
  }

  // ---- Log / Lore / Notes live inside the HUD as tabs ----
  const embeds = {};
  function embed(id, setupFn) {
    const holder = document.createElement('div');
    holder.className = `hud-embed hud-embed-${id}`;
    const activate = [];
    const handle = {
      root: holder, setBadge() {}, setTitle() {}, setShortName() {}, destroy() {},
      activate() { setTab(id); },
      onActivate(fn) { activate.push(fn); return () => { const index = activate.indexOf(fn); if (index >= 0) activate.splice(index, 1); }; },
    };
    const wrap = (target, overrides) => new Proxy(target, { get(object, property) { if (property in overrides) return overrides[property]; const value = object[property]; return typeof value === 'function' ? value.bind(object) : value; } });
    const uiFacade = wrap(ctx.ui, { registerDrawerTab: () => handle });
    const destroy = setupFn(wrap(ctx, { ui: uiFacade }));
    embeds[id] = { holder, activate, destroy };
  }
  embed('notes', setupNotes);
  embed('lore', setupLore);
  embed('log', setupLog);
  const destroyEmbeds = () => Object.values(embeds).forEach((item) => { try { item.destroy?.(); } catch { /* ignore */ } });

  let state = null;
  let rawBlock = null;
  let diagnostics = [];
  let error = '';
  let scanDebug = null;
  let truncatedBlock = false;
  let autoInject = false;
  let theme = 'classic';
  let compact = false;
  let showFloatWidget = false;
  let sysBigSlot = 'name'; // System/Fog: the big slot shows the character name, or an analog clock
  let saoBarStyle = 'sao'; // SAO skin: Aincrad stepped bars, or ALfheim's "Classic"/"New" flat bars
  let saoFont = 'exo';
  let saoCustomFont = '';
  let saoClockStyle = 'analog'; // the floating clock widget: this port's analog face, or the original's own plain digital readout
  let saoAnimate = true; // SAO skin: bar-fill tweening
  const FONT_SCALE_MIN = 0.5, FONT_SCALE_MAX = 2.5;
  let fontScale = 1.0; // manual text-size multiplier, same mechanism (and range) as the original's uiSettings.fontScale -- the main lever for fitting the whole panel onto a small/mobile screen
  let saoOrb = null; // SAO skin: which orb-rail popout is open (or null)
  let saoStatusSub = 'stats'; // SAO skin: Status popout's internal sub-tab
  let saoGearView = 'settings'; // SAO skin: Settings popout's view (settings/help/log)
  const SAO_RAIL_W = 54, SAO_POPOUT_W = 270 + 10; // rail width, popout width + its right margin
  let blockedBonds = [];
  let editing = false;
  let rawEditing = false;
  let rawDraft = '';
  let selectedEntity = 'player';
  let editSnapshot = null;
  let pendingManualChanges = null;
  let savePending = false;
  let notice = '';
  let pendingCleanup = null;
  let confirmCleanup = false;
  let cleanupPending = false;
  let listChanges = [];
  let changeKey = null;
  let dismissedChangeKey = null;
  let weekdayPending = false;
  let restoringDescription = null;
  let confirmAction = null;

  function settingsControls() {
    const skin = normalizeSkin(theme);
    // SAO's Console is now an orb rail + popout rather than a single boxed panel, so
    // there's no "whole panel" background area left for a layered emblem image to
    // sit behind -- System/Fog keep this feature, SAO drops it like Classic does.
    const emblemButton = skin !== 'classic' && skin !== 'sao' ? `<div class="rpg-actions"><button type="button" data-emblem-open>Background images…</button></div>` : '';
    const bigSlotField = skin !== 'classic' && skin !== 'sao' ? `<label class="rpg-field"><span>Big slot</span><select data-sys-bigslot><option value="name" ${sysBigSlot === 'clock' ? '' : 'selected'}>Character name</option><option value="clock" ${sysBigSlot === 'clock' ? 'selected' : ''}>Analog clock</option></select></label>` : '';
    const saoFields = skin === 'sao' ? `<label class="rpg-field"><span>Bar style</span><select data-sao-barstyle>${SAO_BAR_STYLES.map(([value, label]) => `<option value="${value}" ${normalizeSaoBarStyle(saoBarStyle) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="rpg-field"><span>Font</span><select data-sao-font>${SAO_FONT_OPTIONS.map(([value, label]) => `<option value="${value}" ${normalizeSaoFont(saoFont) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      ${normalizeSaoFont(saoFont) === 'custom' ? `<label class="rpg-field"><span>Custom font name</span><input type="text" data-sao-customfont value="${escapeHtml(saoCustomFont)}" placeholder="A Google Fonts family, e.g. Orbitron"></label>` : ''}
      <label class="rpg-field"><span>Clock style</span><select data-sao-clockstyle><option value="analog" ${saoClockStyle === 'digital' ? '' : 'selected'}>Analog face</option><option value="digital" ${saoClockStyle === 'digital' ? 'selected' : ''}>Digital readout</option></select></label>
      <label><input type="checkbox" data-sao-animate ${saoAnimate ? 'checked' : ''}> Animate bar fills</label>` : '';
    const scalePct = Math.round(fontScale * 100);
    const fontScaleField = `<label class="rpg-field"><span>Text size (${scalePct}%)</span><input type="range" min="${FONT_SCALE_MIN * 100}" max="${FONT_SCALE_MAX * 100}" step="5" data-font-scale value="${scalePct}"></label><label class="rpg-field"><span>Text size, exact %</span><input type="number" min="${FONT_SCALE_MIN * 100}" max="${FONT_SCALE_MAX * 100}" step="5" data-font-scale-num value="${scalePct}"></label>`;
    return `<section><h3>HUD preferences</h3><div class="rpg-grid"><label class="rpg-field"><span>Visual style</span><select data-hud-theme>${SKINS.map(([value, label]) => `<option value="${value}" ${normalizeSkin(theme) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label><input type="checkbox" data-compact ${compact ? 'checked' : ''}> Compact layout</label>${bigSlotField}${saoFields}${fontScaleField}</div><p class="muted">On a small or mobile screen, lowering the text size is the quickest way to shrink the whole panel back onto your screen.</p><label><input type="checkbox" data-inject ${autoInject ? 'checked' : ''}> Add RPG state to generation prompt</label>${emblemButton}<p class="muted">Preferences are saved to your Lumiverse user storage. State is read from the latest assistant message containing &lt;rpg_state&gt;.</p><div class="rpg-actions"><button type="button" data-export-settings>Export settings</button><button type="button" data-import-settings>Import settings</button><button type="button" data-reset-settings>Reset preferences</button><button type="button" data-reset-layout>Reset panel size &amp; position</button></div><label class="rpg-field"><span>Transfer code</span><textarea data-settings-code rows="3" spellcheck="false" placeholder="Paste an RPGHUD-1 transfer code here"></textarea></label>${blockedBonds.length ? `<details><summary>Ignored historical bonds (${blockedBonds.length})</summary><ul>${blockedBonds.map((name, index) => `<li>${escapeHtml(name)} <button type="button" data-unblock-bond="${index}" ${!state?.chatId ? 'disabled' : ''}>Unblock</button></li>`).join('')}</ul></details>` : ''}</section>`;
  }

  const textLines = (value) => (value ?? []).map((item) => typeof item === 'object' ? item.name ?? '' : item).join('\n');
  const inputField = (key, label, value, type = 'text') => `<label class="rpg-field"><span>${label}</span><input data-editor-field="${key}" type="${type}" value="${escapeHtml(value)}"></label>`;
  const listField = (key, label, value) => `<label class="rpg-field rpg-list-field"><span>${label} <small class="muted">one item per line</small></span><textarea data-editor-list="${key}" rows="4">${escapeHtml(textLines(value))}</textarea></label>`;
  const lineValues = (selector) => (root.querySelector(selector)?.value ?? '').split(/\r?\n|;/).map((item) => item.trim()).filter(Boolean);
  function editorTarget() {
    if (selectedEntity === 'player') return state;
    if (selectedEntity === 'vehicle') {
      if (!state.vehicle) state.vehicle = { active: false, type: 'mecha', name: 'Vehicle', hp_curr: 0, hp_max: 0, mp_curr: 0, mp_max: 0, en_curr: 0, en_max: 0, stats: {}, meters: [], inventory: [], skills: [], passives: [], masteries: [], status_effects: [] };
      return state.vehicle;
    }
    const [group, index] = selectedEntity.split(':');
    return state[group]?.[Number(index)] ?? state;
  }
  function entityOptions() {
    const options = [['player', 'Player']];
    for (const [group, title] of [['party', 'Party'], ['enemies', 'Enemy'], ['npcs', 'NPC']]) {
      (state[group] || []).forEach((item, index) => options.push([`${group}:${index}`, `${title}: ${item.name || 'Unknown'}`]));
    }
    options.push(['vehicle', `Vehicle${state.vehicle?.active ? `: ${state.vehicle.name || 'Vehicle'}` : ' (inactive)'}`]);
    return options.map(([value, label]) => `<option value="${value}" ${selectedEntity === value ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
  }
  function createEntity(group) {
    applyEditorFields();
    const key = group === 'party' ? 'party' : group === 'enemy' ? 'enemies' : 'npcs';
    const entity = { name: 'New character', hp_curr: 0, hp_max: 0, mp_curr: 0, mp_max: 0, stats: { atk: 0, matk: 0, def: 0, satk: 0, sdef: 0 }, meters: [], inventory: [], skills: [], passives: [], masteries: [], status_effects: [] };
    state[key].push(entity);
    selectedEntity = `${key}:${state[key].length - 1}`;
    renderEditor();
  }
  function removeEntity() {
    if (selectedEntity === 'player' || selectedEntity === 'vehicle') return;
    applyEditorFields();
    const [group, index] = selectedEntity.split(':');
    state[group].splice(Number(index), 1);
    selectedEntity = 'player';
    renderEditor();
  }
  function applyEditorFields() {
    if (!state) return;
    state.location = root.querySelector('[data-global="location"]')?.value ?? state.location;
    state.world_time = { ...(state.world_time || {}),
      month: root.querySelector('[data-global="month"]')?.value || 'Jan',
      day: Number.parseInt(root.querySelector('[data-global="day"]')?.value, 10) || 1,
      year: root.querySelector('[data-global="year"]')?.value.trim() || '',
      weekday: root.querySelector('[data-global="weekday"]')?.value.trim() || undefined,
      clock: root.querySelector('[data-global="clock"]')?.value.trim() || '12:00',
      weather: root.querySelector('[data-global="weather"]')?.value.trim() || 'Unknown',
    };
    state.combat = { active: Boolean(root.querySelector('[data-global="combat"]')?.checked), round: Number.parseInt(root.querySelector('[data-global="round"]')?.value, 10) || 1 };
    state.quests = lineValues('[data-global-list="quests"]');
    state.env_effects = lineValues('[data-global-list="env_effects"]');
    state.bonds = parseBondLedger(lineValues('[data-global-list="bonds"]').join(';'));
    const bondValues = new Map(state.bonds.map((bond) => [normalizeBondName(bond.name), bond.bond]));
    for (const entity of [...(state.party || []), ...(state.npcs || [])]) {
      const key = normalizeBondName(entity.name);
      if (bondValues.has(key)) entity.bond = bondValues.get(key);
      else if (!bondValues.has(key) && entity.bond !== undefined) delete entity.bond;
    }
    state.timers = parseTimers(lineValues('[data-global-list="timers"]').join(';'));

    const target = editorTarget();
    for (const key of ['name', 'hp_curr', 'hp_max', 'mp_curr', 'mp_max', 'en_curr', 'en_max']) {
      const input = root.querySelector(`[data-editor-field="${key}"]`);
      if (input) target[key] = input.value;
    }
    target.dankcoin = Number.parseInt(root.querySelector('[data-editor-field="dankcoin"]')?.value ?? target.dankcoin, 10) || 0;
    target.stats = { ...(target.stats || {}) };
    for (const key of ['atk', 'matk', 'def', 'satk', 'sdef']) target.stats[key] = root.querySelector(`[data-editor-field="stats.${key}"]`)?.value ?? target.stats[key] ?? 0;
    target.meters = lineValues('[data-editor-list="meters"]').map((row) => {
      const colon = row.indexOf(':');
      const [curr = '0', max = '0'] = (colon < 0 ? '' : row.slice(colon + 1)).split('/');
      return { name: colon < 0 ? row : row.slice(0, colon).trim(), curr: curr.trim(), max: max.trim() };
    });
    for (const key of ['inventory', 'skills', 'passives', 'masteries', 'status_effects']) target[key] = lineValues(`[data-editor-list="${key}"]`);
    if (selectedEntity === 'vehicle') {
      const energyCurr = root.querySelector('[data-editor-field="en_curr"], [data-editor-field="mp_curr"]')?.value;
      const energyMax = root.querySelector('[data-editor-field="en_max"], [data-editor-field="mp_max"]')?.value;
      if (energyCurr !== undefined) target.mp_curr = target.en_curr = energyCurr;
      if (energyMax !== undefined) target.mp_max = target.en_max = energyMax;
      target.type = root.querySelector('[data-editor-field="type"]')?.value || target.type || 'mecha';
      target.active = Boolean(root.querySelector('[data-editor-field="active"]')?.checked);
    }
  }
  function renderEditor() {
    const time = state.world_time || {};
    const target = editorTarget();
    const isVehicle = selectedEntity === 'vehicle';
    const useEn = isVehicle && ['ship', 'car'].includes(String(target.type || '').toLowerCase());
    const fields = [
      inputField('name', 'Name', target.name ?? ''),
      inputField('hp_curr', 'Current HP', target.hp_curr ?? ''), inputField('hp_max', 'Maximum HP', target.hp_max ?? ''),
      isVehicle ? inputField(useEn ? 'en_curr' : 'mp_curr', useEn ? 'Current EN' : 'Current MP', useEn ? target.en_curr ?? target.mp_curr ?? '' : target.mp_curr ?? target.en_curr ?? '') : inputField('mp_curr', 'Current MP', target.mp_curr ?? ''),
      isVehicle ? inputField(useEn ? 'en_max' : 'mp_max', useEn ? 'Maximum EN' : 'Maximum MP', useEn ? target.en_max ?? target.mp_max ?? '' : target.mp_max ?? target.en_max ?? '') : inputField('mp_max', 'Maximum MP', target.mp_max ?? ''),
      inputField('dankcoin', 'Coin', target.dankcoin ?? 0),
      ...['atk', 'matk', 'def', 'satk', 'sdef'].map((key) => inputField(`stats.${key}`, key.toUpperCase(), target.stats?.[key] ?? '0')),
    ].join('');
    const typeFields = isVehicle ? `<div class="rpg-grid"><label class="rpg-field"><span>Vehicle type</span><select data-editor-field="type"><option value="mecha" ${target.type === 'mecha' ? 'selected' : ''}>Mecha</option><option value="ship" ${target.type === 'ship' ? 'selected' : ''}>Ship</option><option value="car" ${target.type === 'car' ? 'selected' : ''}>Car</option><option value="transport" ${target.type === 'transport' ? 'selected' : ''}>Transport</option></select></label><label><input data-editor-field="active" type="checkbox" ${target.active ? 'checked' : ''}> Active</label></div>` : '';
    root.innerHTML = `<h2>Edit RPG state <button type="button" data-cancel>Cancel</button></h2>
      <section><h3>World</h3><div class="rpg-grid">${inputField('location', 'Location', state.location, 'text').replace('data-editor-field="location"', 'data-global="location"')}${inputField('month', 'Month', time.month, 'text').replace('data-editor-field="month"', 'data-global="month"')}${inputField('day', 'Day', time.day, 'text').replace('data-editor-field="day"', 'data-global="day"')}${inputField('year', 'Year', time.year, 'text').replace('data-editor-field="year"', 'data-global="year"')}${inputField('weekday', 'Weekday', time.weekday || '', 'text').replace('data-editor-field="weekday"', 'data-global="weekday"')}${inputField('clock', 'Clock', time.clock, 'text').replace('data-editor-field="clock"', 'data-global="clock"')}${inputField('weather', 'Weather', time.weather, 'text').replace('data-editor-field="weather"', 'data-global="weather"')}</div><label><input data-global="combat" type="checkbox" ${state.combat?.active ? 'checked' : ''}> In combat</label> ${inputField('round', 'Round', state.combat?.round ?? 1, 'text').replace('data-editor-field="round"', 'data-global="round"')}</section>
      <section><h3>Global lists</h3>${listField('quests', 'Quests', state.quests).replace('data-editor-list="quests"', 'data-global-list="quests"')}${listField('env_effects', 'Environment', state.env_effects).replace('data-editor-list="env_effects"', 'data-global-list="env_effects"')}${listField('bonds', 'Bond ledger (Name:Value)', (state.bonds || []).map((bond) => `${bond.name}:${bond.bond >= 101 ? '∞' : bond.bond}`)).replace('data-editor-list="bonds"', 'data-global-list="bonds"')}${listField('timers', 'Timers', (state.timers || []).map((timer) => `${timer.owner ? `${timer.owner}/` : ''}${timer.name}:${timer.value}:${timer.kind}`)).replace('data-editor-list="timers"', 'data-global-list="timers"')}</section>
      <section><h3>Character</h3><label class="rpg-field"><span>Editing</span><select data-target>${entityOptions()}</select></label>${typeFields}<div class="rpg-grid">${fields}</div>${listField('meters', 'Meters (Name:Current/Max)', (target.meters || []).map((meter) => `${meter.name}:${meter.curr}/${meter.max}`))}${listField('inventory', 'Inventory', target.inventory)}${listField('skills', 'Skills', target.skills)}${listField('passives', 'Passives', target.passives)}${listField('masteries', 'Masteries', target.masteries)}${listField('status_effects', 'Status', target.status_effects)}<div class="rpg-actions"><button type="button" data-add="party">Add party member</button><button type="button" data-add="enemy">Add enemy</button><button type="button" data-add="npc">Add NPC</button>${!['player', 'vehicle'].includes(selectedEntity) ? '<button type="button" data-remove>Remove selected character</button>' : ''}</div></section>
      ${pendingManualChanges ? `<section><h3>Review manual changes</h3><p class="muted">Saving adds an instruction to the state block so the model treats these edits as canon.</p>${pendingManualChanges.length ? `<ul>${pendingManualChanges.map((change) => `<li>${escapeHtml(change)}</li>`).join('')}</ul>` : '<p class="muted">No state differences detected.</p>'}<div class="rpg-actions"><button type="button" data-confirm-manual-save ${savePending ? 'disabled' : ''}>Confirm and save</button><button type="button" data-cancel-manual-preview>Back to editing</button></div></section>` : ''}
      <div class="rpg-actions"><button type="button" data-structured-save ${savePending ? 'disabled' : ''}>${pendingManualChanges ? 'Update preview' : 'Review changes'}</button><button type="button" data-raw>Open raw pipe editor</button></div>`;
    root.querySelector('[data-target]')?.addEventListener('change', (event) => { applyEditorFields(); selectedEntity = event.currentTarget.value; renderEditor(); });
    root.querySelector('[data-editor-field="type"]')?.addEventListener('change', () => { applyEditorFields(); renderEditor(); });
    root.querySelectorAll('[data-add]')?.forEach((button) => button.addEventListener('click', () => createEntity(button.dataset.add)));
    root.querySelector('[data-remove]')?.addEventListener('click', removeEntity);
    root.querySelector('[data-structured-save]')?.addEventListener('click', () => {
      applyEditorFields();
      pendingManualChanges = manualEditChanges(editSnapshot || state, state);
      renderEditor();
    });
    root.querySelector('[data-confirm-manual-save]')?.addEventListener('click', () => {
      applyEditorFields();
      const currentChanges = manualEditChanges(editSnapshot || state, state);
      if (JSON.stringify(currentChanges) !== JSON.stringify(pendingManualChanges)) { pendingManualChanges = currentChanges; renderEditor(); return; }
      savePending = true;
      ctx.sendToBackend({ type: 'save_block', chatId: state.chatId, block: buildPipeString(state), manualChanges: currentChanges });
      renderEditor();
    });
    root.querySelector('[data-cancel-manual-preview]')?.addEventListener('click', () => { pendingManualChanges = null; renderEditor(); });
    root.querySelector('[data-raw]')?.addEventListener('click', () => { applyEditorFields(); rawDraft = buildPipeString(state); rawEditing = true; render(); });
    root.querySelector('[data-cancel]')?.addEventListener('click', cancelEdit);
  }
  function cancelEdit() {
    if (editSnapshot) state = editSnapshot;
    editing = false; rawEditing = false; rawDraft = ''; savePending = false; editSnapshot = null; pendingManualChanges = null; render();
  }

  function historyCleanupHtml() {
    if (!pendingCleanup || pendingCleanup.chatId !== state?.chatId) return '';
    const counts = [pendingCleanup.bonds?.length ? `${pendingCleanup.bonds.length} bond entr${pendingCleanup.bonds.length === 1 ? 'y' : 'ies'}` : '', pendingCleanup.timers?.length ? `${pendingCleanup.timers.length} timer${pendingCleanup.timers.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
    if (confirmCleanup) return `<section><h3>Clean earlier chat history?</h3><p>This removes ${escapeHtml(counts)} from RPG blocks in earlier messages and saved swipes. It cannot be undone.</p><div class="rpg-actions"><button type="button" data-confirm-scrub ${cleanupPending ? 'disabled' : ''}>${cleanupPending ? 'Cleaning…' : 'Confirm cleanup'}</button><button type="button" data-dismiss-cleanup>Cancel</button></div></section>`;
    return `<section><h3>History cleanup available</h3><p>${escapeHtml(counts)} were removed from the current ledger. Earlier replies may still contain them.</p><div class="rpg-actions"><button type="button" data-review-cleanup>Review cleanup</button><button type="button" data-dismiss-cleanup>Dismiss</button></div></section>`;
  }
  function listChangeHtml() {
    if (!listChanges.length || !changeKey || dismissedChangeKey === changeKey) return '';
    const rows = listChanges.map((change, index) => `<li><strong>${escapeHtml(change.owner)} · ${escapeHtml(change.label)}</strong>: ${escapeHtml(change.kind)} — ${escapeHtml(change.before)}${change.after ? ` <span class="muted">→ ${escapeHtml(change.after)}</span>` : ''}${change.suggestion ? `<br><span class="muted">Possible description-preserving version: ${escapeHtml(change.suggestion)}</span><br><button type="button" data-restore-description="${index}" ${restoringDescription === index ? 'disabled' : ''}>${restoringDescription === index ? 'Restoring…' : 'Restore description'}</button>` : ''}</li>`).join('');
    return `<section><h3>Review lost detail</h3><p class="muted">Some item, skill, or passive descriptions may have lost meaningful detail in this reply.</p><ul>${rows}</ul><button type="button" data-dismiss-changes>Dismiss</button></section>`;
  }
  function bindHistoryCleanup() {
    root.querySelector('[data-review-cleanup]')?.addEventListener('click', () => { confirmCleanup = true; render(); });
    root.querySelector('[data-dismiss-cleanup]')?.addEventListener('click', () => { pendingCleanup = null; confirmCleanup = false; cleanupPending = false; render(); });
    root.querySelector('[data-confirm-scrub]')?.addEventListener('click', () => {
      cleanupPending = true;
      ctx.sendToBackend({ type: 'scrub_history', chatId: pendingCleanup.chatId, bonds: pendingCleanup.bonds || [], timers: pendingCleanup.timers || [] });
      render();
    });
  }

  // ======================= panel helpers =======================
  let viewRef = 'player';
  // null | 'settings' | 'help' | 'log' -- only one full-panel overlay at a time, same
  // pattern the original uses for its settings/help/log panels.
  let overlay = null;
  let fogDockOpen = false;
  let fogDockAnim = false; // true for exactly the render right after a toggle, to (re)play the fan-out
  let manageOpen = false;
  let adjustOpen = false;

  // ======================= emblem system (System/Fog background crest) =======================
  // Per-skin, multi-layer decorative image shown behind the character name/title. Layers are
  // kept here (mirrored from the backend-persisted `settings.emblemLayers[skin]`, same place
  // theme/compact live) and pushed back to the backend whenever they change. Live drag/pinch/
  // rotate editing mutates this local copy immediately for smooth visual feedback and only
  // sends the result to the backend when a gesture or slider interaction ends.
  let emblemEditOpen = false;
  let emblemEdMin = false; // the editor folded down to its header, to see more of the panel
  let emblemSel = 0;
  let emblemLayersSetting = {}; // { system?: Layer[], fog?: Layer[] } -- mirrors settings.emblemLayers
  let saoPosSetting = {}; // { vitals?: [x,y], clock?: [x,y] } -- mirrors settings.saoPos; read only when a satellite widget is first created
  function emblemLayers(skin = normalizeSkin(theme)) {
    const saved = emblemLayersSetting?.[skin];
    if (Array.isArray(saved)) return saved.map((l) => ({ ...EMBLEM_LAYER_DEFAULT, ...l }));
    return skin === 'fog' ? [{ ...EMBLEM_BUILTIN_DEFAULT, id: 'builtin' }] : [];
  }
  function sendEmblemLayers(layers, skin = normalizeSkin(theme)) {
    ctx.sendToBackend({ type: 'set_emblem_layers', skin, layers });
  }
  function setEmblemLayer(i, patch, send = true, skin = normalizeSkin(theme)) {
    const layers = emblemLayers(skin);
    if (!layers[i]) return;
    layers[i] = { ...layers[i], ...patch };
    emblemLayersSetting = { ...emblemLayersSetting, [skin]: layers };
    if (send) sendEmblemLayers(layers, skin);
  }
  function emblemAdd() {
    const skin = normalizeSkin(theme), layers = emblemLayers(skin);
    if (layers.length >= EMBLEM_MAX) return;
    layers.push({ ...EMBLEM_LAYER_DEFAULT, id: `l${Date.now().toString(36)}` });
    emblemLayersSetting = { ...emblemLayersSetting, [skin]: layers };
    emblemSel = layers.length - 1;
    sendEmblemLayers(layers, skin);
    render();
  }
  function emblemRemove(i) {
    const skin = normalizeSkin(theme), layers = emblemLayers(skin);
    layers.splice(i, 1);
    emblemLayersSetting = { ...emblemLayersSetting, [skin]: layers };
    emblemSel = Math.max(0, Math.min(i, layers.length - 1));
    sendEmblemLayers(layers, skin);
    render();
  }
  function emblemMove(i, d) {
    const skin = normalizeSkin(theme), layers = emblemLayers(skin), j = i + d;
    if (j < 0 || j >= layers.length) return;
    [layers[i], layers[j]] = [layers[j], layers[i]];
    emblemLayersSetting = { ...emblemLayersSetting, [skin]: layers };
    emblemSel = j;
    sendEmblemLayers(layers, skin);
    render();
  }
  function emblemReset(i) {
    const skin = normalizeSkin(theme), layers = emblemLayers(skin), l = layers[i];
    if (!l) return;
    const base = l.src === 'builtin' ? EMBLEM_BUILTIN_DEFAULT : EMBLEM_LAYER_DEFAULT;
    layers[i] = { ...base, src: l.src, url: l.url, id: l.id };
    emblemLayersSetting = { ...emblemLayersSetting, [skin]: layers };
    sendEmblemLayers(layers, skin);
    render();
  }
  /** Positions each .sys-emblem backdrop div (and the editor's selection guide) from layer data. */
  function applyEmblem(container) {
    if (!container) return;
    const skin = normalizeSkin(theme), layers = emblemLayers(skin);
    const W = container.clientWidth || layout.w || 300;
    container.querySelectorAll('.sys-emblem[data-layer]').forEach((el) => {
      const l = layers[Number(el.dataset.layer)];
      const bg = l ? emblemBackground(l) : '';
      if (!bg) { el.style.display = 'none'; return; }
      const size = W * l.size / 100, clip = EMBLEM_SHAPES[l.shape] || 'none';
      const mask = l.soft ? 'radial-gradient(closest-side, #000 55%, transparent 100%)' : 'none';
      Object.assign(el.style, {
        display: 'block', width: `${size}px`, height: `${size}px`, top: `${(W * l.y / 100).toFixed(1)}px`,
        left: `calc(50% + ${(W * l.x / 100).toFixed(1)}px)`, transform: `translateX(-50%) rotate(${l.rot}deg)`,
        backgroundImage: bg, backgroundSize: l.shape === 'none' ? 'contain' : 'cover',
        opacity: String(l.op / 100), clipPath: clip, webkitClipPath: clip, maskImage: mask, webkitMaskImage: mask,
        filter: l.tone === 'silver' ? 'grayscale(1) brightness(1.05) contrast(.95)' : l.tone === 'dim' ? 'grayscale(.5) brightness(.75)' : 'none',
        mixBlendMode: l.blend === 'screen' ? 'screen' : l.blend === 'soft' ? 'soft-light' : 'normal',
      });
    });
    const guide = container.querySelector('.em-guide'), g = layers[emblemSel];
    if (guide) {
      if (!g) { guide.style.display = 'none'; return; }
      const size = W * g.size / 100;
      Object.assign(guide.style, {
        display: 'block', width: `${size}px`, height: `${size}px`, top: `${(W * g.y / 100).toFixed(1)}px`,
        left: `calc(50% + ${(W * g.x / 100).toFixed(1)}px)`, transform: `translateX(-50%) rotate(${g.rot}deg)`,
        borderRadius: g.shape === 'circle' ? '50%' : g.shape === 'rounded' ? '18%' : '0',
      });
    }
  }
  /** Move, resize and turn the selected layer by dragging/pinching/twisting on the panel itself. */
  function bindEmblemDrag(container) {
    const pad = container.querySelector('#rpg-emblem-drag');
    if (!pad) return;
    const skin = normalizeSkin(theme), i = emblemSel;
    const lim = Object.fromEntries(EMBLEM_SLIDERS.map(([k, , min, max]) => [k, [min, max]]));
    const clamp = (k, v) => Math.max(lim[k][0], Math.min(lim[k][1], Math.round(v)));
    const W = () => container.clientWidth || 300;
    const set = (patch) => {
      const l = emblemLayers(skin)[i];
      if (!l) return;
      const out = {};
      for (const k of Object.keys(patch)) out[k] = k === 'rot' ? ((Math.round(patch[k]) + 540) % 360) - 180 : clamp(k, patch[k]);
      setEmblemLayer(i, out, false, skin);
      applyEmblem(container);
      for (const k of Object.keys(out)) {
        const el = container.querySelector(`.em-slide[data-k="${k}"]`);
        if (el) { el.value = out[k]; el.nextElementSibling.textContent = out[k] + el.dataset.unit; }
      }
    };
    const pts = new Map();
    let start = null;
    const snapshot = () => {
      const l = emblemLayers(skin)[i];
      const p = [...pts.values()];
      const g = p.length > 1 ? { d: Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x),
        cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2 } : { cx: p[0].x, cy: p[0].y };
      start = { l: { ...l }, ...g, n: p.length };
    };
    pad.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!emblemLayers(skin)[i]) return;
      pad.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      snapshot();
    };
    pad.onpointermove = (e) => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...pts.values()], w = W(), L = start.l;
      if (p.length === 1 && start.n === 1) {
        set({ x: L.x + (p[0].x - start.cx) / w * 100, y: L.y + (p[0].y - start.cy) / w * 100 });
      } else if (p.length > 1 && start.n > 1) {
        const d = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
        const cx = (p[0].x + p[1].x) / 2, cy = (p[0].y + p[1].y) / 2;
        set({ size: L.size * d / Math.max(1, start.d), rot: L.rot + (a - start.a) * 180 / Math.PI,
          x: L.x + (cx - start.cx) / w * 100, y: L.y + (cy - start.cy) / w * 100 });
      }
    };
    const lift = (e) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size) snapshot(); else { start = null; sendEmblemLayers(emblemLayers(skin), skin); }
    };
    pad.onpointerup = lift; pad.onpointercancel = lift;
    pad.onclick = (e) => e.stopPropagation();
    let wheelSave = 0;
    pad.onwheel = (e) => {
      e.preventDefault(); e.stopPropagation();
      const l = emblemLayers(skin)[i];
      if (!l) return;
      const step = e.deltaY < 0 ? 1 : -1;
      set(e.shiftKey ? { rot: l.rot + step * 3 } : { size: l.size + step * 2 });
      clearTimeout(wheelSave); wheelSave = setTimeout(() => sendEmblemLayers(emblemLayers(skin), skin), 400);
    };
  }
  /** Wires up the editor's own controls: sliders, selects, layer chips and buttons. */
  function bindEmblemEditor(container) {
    const box = container.querySelector('#rpg-emblem-ed');
    if (!box) return;
    box.onclick = (e) => e.stopPropagation();
    box.onkeydown = (e) => e.stopPropagation();
    const skin = normalizeSkin(theme), i = emblemSel;
    box.querySelectorAll('.em-slide').forEach((el) => {
      el.onpointerdown = () => {
        box.classList.add('peek');
        el.closest('.em-row')?.classList.add('em-active');
        const end = () => { box.classList.remove('peek'); el.closest('.em-row')?.classList.remove('em-active');
          window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
        window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      };
      el.oninput = () => {
        setEmblemLayer(i, { [el.dataset.k]: Number(el.value) }, false, skin);
        el.nextElementSibling.textContent = el.value + el.dataset.unit;
        applyEmblem(container);
      };
      el.onchange = () => sendEmblemLayers(emblemLayers(skin), skin);
    });
    const onSel = (id, fn) => { const el = box.querySelector('#' + id); if (el) el.onchange = () => fn(el.value); };
    onSel('em-src', (v) => { setEmblemLayer(i, { src: v }, true, skin); render(); });
    onSel('em-shape', (v) => { setEmblemLayer(i, { shape: v }, true, skin); applyEmblem(container); });
    onSel('em-soft', (v) => { setEmblemLayer(i, { soft: v === 'soft' }, true, skin); applyEmblem(container); });
    onSel('em-tone', (v) => { setEmblemLayer(i, { tone: v }, true, skin); applyEmblem(container); });
    onSel('em-blend', (v) => { setEmblemLayer(i, { blend: v }, true, skin); applyEmblem(container); });
    const btn = (id, fn) => { const el = box.querySelector('#' + id); if (el) el.onclick = (e) => { e.stopPropagation(); fn(); }; };
    box.querySelectorAll('.em-chip').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); emblemSel = Number(el.dataset.i); render(); }; });
    btn('em-done', () => { emblemEditOpen = false; emblemEdMin = false; render(); });
    btn('em-fold', () => { emblemEdMin = !emblemEdMin; render(); });
    bindEmblemDrag(container);
    btn('em-add', emblemAdd);
    btn('em-remove', () => emblemRemove(i));
    btn('em-down', () => emblemMove(i, -1));
    btn('em-up', () => emblemMove(i, 1));
    btn('em-reset', () => emblemReset(i));
    btn('em-url-go', () => {
      const url = String(box.querySelector('#em-url')?.value || '').trim();
      if (!/^https?:\/\/\S+$/i.test(url)) { notice = "That doesn't look like a web link (it should start with https://)."; render(); return; }
      setEmblemLayer(i, { url }, true, skin);
      applyEmblem(container);
    });
  }
  const setTab = (id) => {
    layout.tab = id; overlay = null; saveLayout(); render();
    embeds[id]?.activate.forEach((handler) => { try { handler(); } catch { /* ignore */ } });
  };
  const entityByRef = (ref) => {
    if (!state) return null;
    if (ref === 'player') return state;
    if (ref === 'vehicle') return state.vehicle?.active ? state.vehicle : null;
    const [group, index] = String(ref).split(':');
    return state[group]?.[Number(index)] || null;
  };
  const stripEmoji = (text) => text.replace(/[\u{1F300}-\u{1FAFF}☀-➿️]\s*/gu, '');
  const WEATHER = [[/rain|drizzle|storm|shower/i, '🌧️'], [/snow|blizzard|flurr/i, '❄️'], [/thunder|lightning/i, '⛈️'], [/fog|mist|haze/i, '🌫️'], [/cloud|overcast/i, '☁️'], [/wind|gale/i, '💨'], [/clear|sun|fair/i, '☀️'], [/night|moon/i, '🌙']];
  const weatherEmoji = (weather) => (WEATHER.find(([pattern]) => pattern.test(String(weather || ''))) || [null, '🌤️'])[1];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function weekdayOf(time) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const month = months.indexOf(String(time?.month ?? '').slice(0, 3).toLowerCase()), day = Number(time?.day), year = Number(time?.year);
    if (time?.weekday) return String(time.weekday);
    if (month < 0 || !Number.isInteger(day) || !Number.isInteger(year) || year < 1) return '';
    const date = new Date(0); date.setUTCFullYear(year, month, day);
    return date.getUTCMonth() === month ? WEEKDAYS[date.getUTCDay()] : '';
  }
  function charOptions(skin) {
    const clean = (label) => (skin === 'classic' ? label : stripEmoji(label));
    const option = (ref, label) => `<option value="${escapeHtml(ref)}" ${ref === viewRef ? 'selected' : ''}>${escapeHtml(clean(label))}</option>`;
    const group = (label, list, key, icon) => (list?.length ? `<optgroup label="${label}">${list.map((entity, index) => option(`${key}:${index}`, `${icon} ${entity.name || 'Unknown'}`)).join('')}</optgroup>` : '');
    return option('player', `⭐ ${state.name || 'Player'}`)
      + (state.vehicle?.active ? option('vehicle', `🚀 ${state.vehicle.name || 'Vehicle'}`) : '')
      + group('Party', state.party, 'party', '🛡️') + group('NPCs', state.npcs, 'npcs', '👤') + group('Hostiles', state.enemies, 'enemies', '⚔️');
  }
  function viewModel(skin) {
    let ent = entityByRef(viewRef);
    if (!ent) { viewRef = 'player'; ent = state; }
    const isVehicle = viewRef === 'vehicle';
    const type = viewRef === 'player' || isVehicle ? 'player' : viewRef.startsWith('party') ? 'party' : viewRef.startsWith('npcs') ? 'npc' : 'enemy';
    let headerColor = '#C0A040', icon = '⭐', vehicleColor = '';
    if (type === 'party') icon = '🛡️';
    if (type === 'enemy') { headerColor = '#ff5252'; icon = '⚔️'; }
    if (type === 'npc') { headerColor = '#00e5ff'; icon = '👤'; }
    const vtype = String(ent.type || '').toLowerCase();
    if (isVehicle) {
      const look = { ship: ['#00E5FF', '#00838F', '🚀'], car: ['#FF9800', '#FB8C00', '🚗'], transport: ['#8BC34A', '#7CB342', '🚊'] }[vtype] || ['#E040FB', '#AB47BC', '🤖'];
      [headerColor, vehicleColor, icon] = look;
    }
    const en = ['car', 'ship'].includes(vtype);
    const energy = { label: en ? 'EN' : 'MP', curr: (en ? ent.en_curr ?? ent.mp_curr : ent.mp_curr ?? ent.en_curr) ?? '???', max: (en ? ent.en_max ?? ent.mp_max : ent.mp_max ?? ent.en_max) ?? '???' };
    const time = state.world_time || {};
    const bond = (type === 'party' || type === 'npc') && ent.bond !== undefined && ent.bond !== '' ? Number(ent.bond) : null;
    const ok = !diagnostics.length;
    return {
      skin, type, isVehicle, icon, headerColor, vehicleColor, ent,
      hpLabel: isVehicle ? 'HULL' : 'HP', hp: { curr: ent.hp_curr ?? '???', max: ent.hp_max ?? '???' }, energy, bond: Number.isFinite(bond) ? bond : null,
      meters: ent.meters || [], stats: ent.stats || {}, status: (ent.status_effects || []).filter(Boolean),
      coin: ent.dankcoin ?? state.dankcoin ?? 0,
      time, weekday: weekdayOf(time), weatherEmoji: weatherEmoji(time.weather), location: state.location, combat: state.combat,
      charOptions: charOptions(skin), bigSlot: sysBigSlot,
      indicatorColor: ok ? '#69f0ae' : '#ffb300', indicatorTitle: ok ? 'Latest RPG block parsed cleanly. Click to rescan.' : `${diagnostics.length} pipe problem(s) in the latest block. Click to rescan.`,
    };
  }
  const partyIndex = (key) => (index) => `${key}:${index}`;
  function bondsHtml() {
    if (!state.bonds?.length) return '<div class="empty">No bonds recorded</div>';
    return state.bonds.map((bond, index) => ({ bond, index })).sort((a, b) => Number(b.bond.bond) - Number(a.bond.bond)).map(({ bond, index }) => {
      const value = Number(bond.bond) || 0;
      const key = normalizeBondName(bond.name);
      const partyIdx = (state.party || []).findIndex((entity) => normalizeBondName(entity.name) === key);
      const npcIdx = partyIdx === -1 ? (state.npcs || []).findIndex((entity) => normalizeBondName(entity.name) === key) : -1;
      const jumpRef = partyIdx !== -1 ? partyIndex('party')(partyIdx) : npcIdx !== -1 ? partyIndex('npcs')(npcIdx) : null;
      const label = value >= 101 ? '∞' : escapeHtml(value);
      const color = value < 0 ? '#ff5252' : '#f06292';
      const pct = value >= 101 ? 100 : Math.min(100, Math.abs(value));
      const dot = jumpRef !== null
        ? `<span title="In scene" style="color:#69f0ae">●</span>`
        : `<span title="Away" style="color:#666">○</span>`;
      const nameHtml = jumpRef !== null
        ? `<span class="rpg-jump" data-jump="${escapeHtml(jumpRef)}" style="text-decoration:underline;text-decoration-color:#555">${escapeHtml(bond.name)}</span>`
        : `<strong>${escapeHtml(bond.name)}</strong>`;
      const previous = bond.prev === null || bond.prev === undefined || bond.prev === value ? '' : ` <span style="font-size:.85em;color:${value > bond.prev ? '#69f0ae' : '#ff5252'}">${value > bond.prev ? '▲' : '▼'}${Math.abs(value - bond.prev)}</span>`;
      return `<div class="bond-row"><div class="bond-main"><span>${dot} ${nameHtml}</span><span style="color:${color}">${label}/100${previous}</span><div class="timer-track"><i style="width:${pct}%;background:${color}"></i></div></div><div class="timer-actions"><button type="button" data-bond-adjust="${index}" data-delta="-1" ${savePending || value <= 0 ? 'disabled' : ''}>−1</button><button type="button" data-bond-adjust="${index}" data-delta="1" ${savePending || value >= 101 ? 'disabled' : ''}>+1</button></div></div>`;
    }).join('');
  }
  function timersHtml() {
    const time = state.world_time || {};
    const advance = `<div class="rpg-actions" style="margin:0 0 6px"><button type="button" data-advance-time="60" ${savePending ? 'disabled' : ''}>+1 hour</button><button type="button" data-advance-time="1440" ${savePending ? 'disabled' : ''}>+1 day</button><button type="button" data-advance-turn ${savePending || !(state.timers || []).some((timer) => timerInfo(timer, time).mode === 'turns' && timerInfo(timer, time).current > 0) ? 'disabled' : ''}>Advance turn</button></div>`;
    const rows = state.timers?.length ? state.timers.map((timer, index) => ({ timer, index, info: timerInfo(timer, time) }))
      .sort((a, b) => {
        const ka = TIMER_KIND_RANK[a.info.kind] ?? 9, kb = TIMER_KIND_RANK[b.info.kind] ?? 9;
        return ka !== kb ? ka - kb : (a.info.sortKey ?? Infinity) - (b.info.sortKey ?? Infinity);
      })
      .map(({ timer, index, info }) => {
      const style = timerKindStyle(info.kind);
      const dim = info.done && !TIMER_PERSISTENT_KINDS.includes(info.kind) ? 'opacity:.55' : '';
      const controls = info.mode === 'charges' ? `<button type="button" data-timer-adjust="${index}" data-delta="-1" ${savePending || info.current <= 0 ? 'disabled' : ''}>Spend</button><button type="button" data-timer-adjust="${index}" data-delta="1" ${savePending || (info.total !== null && info.current >= info.total) ? 'disabled' : ''}>Restore</button>` : info.mode === 'turns' ? `<button type="button" data-timer-adjust="${index}" data-delta="-1" ${savePending || info.current <= 0 ? 'disabled' : ''}>−1</button><button type="button" data-timer-adjust="${index}" data-delta="1" ${savePending ? 'disabled' : ''}>+1</button>` : '';
      const actions = `<div class="timer-actions">${controls}<button type="button" data-timer-remove="${index}" ${savePending ? 'disabled' : ''}>Remove</button></div>`;
      return `<div class="timer-row" style="${dim}"><div><strong>${style.icon} ${escapeHtml(timer.owner ? `${timer.owner}/` : '')}${escapeHtml(timer.name)}</strong><div class="timer-meta"><span style="color:${style.color}">${escapeHtml(info.label)}</span><span class="rpg-pill" style="border-color:${style.color};color:${style.color}">${escapeHtml(timer.kind || 'CD')}</span>${timer.kept ? '<span class="muted">carried forward</span>' : ''}${timer.repaired ? '<span class="muted">auto-ticked</span>' : ''}</div></div>${actions}${info.pct !== null && info.pct !== undefined ? `<div class="timer-track"><i style="width:${info.pct}%;background:${style.color}"></i></div>` : ''}</div>`;
    }).join('') : '<div class="empty">No timers</div>';
    const add = `<div class="status-actions"><label class="status-add"><input type="text" data-new-timer placeholder="Name:Value:KIND or Owner/Name:Value:KIND" ${savePending ? 'disabled' : ''}><button type="button" data-timer-add ${savePending ? 'disabled' : ''}>Add</button></label></div>`;
    return advance + rows + add;
  }
  function partyTabHtml() {
    const manage = `<details class="hud-adjust" data-manage ${manageOpen ? 'open' : ''}><summary>Manage roster &amp; adjust values</summary>${state.vehicle?.active ? interactiveEntityCard(state.vehicle, 'vehicle', savePending) : ''}${entityGroup('Party', 'party', state.party, savePending)}${entityGroup('Enemies', 'enemies', state.enemies, savePending)}${entityGroup('NPCs', 'npcs', state.npcs, savePending)}</details>`;
    const skin = normalizeSkin(theme);
    return miniUnits(state.party, { title: '🛡️ Party', emptyText: 'No party members', indexOf: partyIndex('party'), skin })
      + '<div style="border-top:1px solid #444;margin:8px 0"></div>'
      + miniUnits(state.npcs, { title: '👤 NPCs', cls: 'npc', emptyText: 'No NPCs', indexOf: partyIndex('npcs'), skin }) + manage;
  }
  function settingsHtml() {
    const composerReady = Boolean(typeof ctx.composer?.getState === 'function' && typeof ctx.composer?.insertText === 'function' && Number(ctx.host?.capabilities?.['composer-v1']) >= 1 && ctx.composer.getState().mounted);
    const tools = state ? `<section><h3>State tools</h3><div class="rpg-actions"><button type="button" data-insert-state ${!composerReady ? 'disabled' : ''}>Insert state into composer</button><button type="button" data-remind-state ${savePending ? 'disabled' : ''}>Update latest reply</button><button type="button" data-reset-state ${savePending ? 'disabled' : ''}>Reset state</button></div><p class="muted">${composerReady ? 'The current block will be appended to your message draft.' : 'The Lumiverse chat composer is not available in this view.'}</p></section>` : '';
    return `<h3>⚙️ Settings</h3>${tools}${settingsControls()}`;
  }
  function helpHtml() {
    return `<h3>? Help</h3><section><h3>What this is</h3><p>A floating HUD that reads an <code>&lt;rpg_state&gt;</code> block from the latest assistant reply and shows party stats, inventory, bonds, timers and quests without you having to scroll back through the chat.</p></section>
      <section><h3>Getting a state to show up</h3><p class="muted">Ask the model to end each reply with an <code>&lt;rpg_state&gt;</code>...<code>&lt;/rpg_state&gt;</code> block (turn on "Add RPG state to generation prompt" in Settings to remind it automatically). Then press ↻ to rescan the chat.</p></section>
      <section><h3>Tabs</h3><p class="muted">Party, Bonds, Timers, Items, Skills, Passives, Mastery, Quests, Environment and Log all read from the current state. Lore and Notes are separate per-chat notebooks, not part of the RPG block.</p></section>
      <section><h3>Switching who you're viewing</h3><p class="muted">Use the dropdown next to the name to switch between your character, party members, NPCs and enemies. "Adjust" below the header lets you hand-edit the currently viewed entity's numbers.</p></section>`;
  }
  function logHtml() {
    const entries = [
      ['Settings fills the whole panel', 'Opening Settings used to leave it squeezed under the character header, barely usable on a small widget. It now takes the full panel.'],
      ['Minimize actually minimizes', 'The minimize button could get stuck doing nothing because of how the click bubbled back up to the panel. Fixed.'],
      ['Per-skin minimized shape', 'Classic and System now collapse to an edge-style tab instead of a plain circle; Gray Fog keeps a round orb with a slowly turning star.'],
      ['Gray Fog detailing', 'Added the Cinzel/Grenze Gotisch type pairing, corner flourishes, a title watermark, and the day-of-month roman numeral.'],
      ['Icons on bars and stats', 'System and Gray Fog now show a small icon beside every bar and stat label, and group them into boxed panels, instead of plain text rows.'],
    ];
    return `<h3>📜 Update log</h3>${entries.map(([title, body]) => `<section><h3>${escapeHtml(title)}</h3><p class="muted">${escapeHtml(body)}</p></section>`).join('')}`;
  }
  function bodyHtml(vm) {
    const ent = vm.ent;
    switch (layout.tab) {
      case 'party': return partyTabHtml();
      case 'bonds': return bondsHtml();
      case 'timers': return timersHtml();
      case 'inventory': return itemList(ent.inventory, 'No Items');
      case 'skills': return itemList(ent.skills, 'No Skills Learned');
      case 'passives': return itemList(ent.passives, 'No Passives');
      case 'mastery': return itemList(ent.masteries, 'No Masteries');
      case 'quests': return itemList(state.quests, 'No Active Quests');
      case 'env': return itemList(state.env_effects, 'No Environmental Effects');
      default: return `<div data-embed-slot="${escapeHtml(layout.tab)}"></div>`;
    }
  }
  function footerHtml() {
    const skin = normalizeSkin(theme);
    // Classic keeps the original's plain emoji buttons; System/Fog use the same
    // line-icon set as their bars and stats, matching the source extension's `ico()`.
    const sys = skin !== 'classic';
    const settings = `<button type="button" data-open-settings title="Settings">${sys ? sysIcon('gear', skin) : '⚙️'}</button>`;
    const scan = `<button type="button" data-scan title="Scan the chat again">↻</button>`;
    const edit = state ? `<button type="button" data-edit title="Edit the RPG state">${sys ? sysIcon('pencil', skin) : '✏️'}</button>` : '';
    const help = `<button type="button" data-open-help title="Help">${sys ? sysIcon('help', skin) : '?'}</button>`;
    const log = `<button type="button" data-open-log title="Update log">${sys ? sysIcon('log', skin) : '📜'}</button>`;
    // Gray Fog tucks everything but a circular menu button behind it, the same
    // way the original's "fog-dock" footer does, instead of a flat button row.
    const buttons = skin === 'fog'
      ? `<div class="hud-foot fog-dock${fogDockOpen ? ' open' : ''}${fogDockAnim ? ' anim' : ''}">${settings}${scan}${edit}<button type="button" id="hud-fog-dock" title="${fogDockOpen ? 'Close the menu' : 'Menu'}" aria-expanded="${fogDockOpen}"><svg class="fog-dock-star" viewBox="0 0 24 24" aria-hidden="true"><g class="fog-star">${fogStarGlyph('currentColor')}</g></svg></button>${help}${log}</div>`
      : `<div class="hud-foot">${settings}${scan}${edit}${help}${log}</div>`;
    // System/Fog already show coin as a stat tile (sysPanelsHtml); showing it a second
    // time here, as the original doesn't for those two skins, just crowds the footer.
    const coinBadge = !sys && state?.dankcoin ? `<div class="hud-coin">💰 ${escapeHtml(state.dankcoin)}</div>` : '';
    return `${buttons}${coinBadge}<div class="hud-resize" data-spindle-float-resize-handle title="Drag to resize"><svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M9 1v8H1M9 5L5 9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></div>`;
  }
  function noticesHtml() {
    if (!state) return '';
    const time = state.world_time || {};
    const weekdayIssue = weekdayMismatch(time);
    const weekdayWarning = weekdayIssue ? `<section><strong>Check the weekday</strong><p class="muted">The block says ${escapeHtml(weekdayIssue.written)}, but ${escapeHtml(weekdayIssue.month)} ${escapeHtml(weekdayIssue.day)}, ${escapeHtml(weekdayIssue.year)} falls on ${escapeHtml(weekdayIssue.correct)} in the calendar.</p><button type="button" data-fix-weekday ${weekdayPending ? 'disabled' : ''}>${weekdayPending ? 'Correcting…' : `Correct to ${escapeHtml(weekdayIssue.correct)}`}</button></section>` : '';
    const diagnosticsHtml = diagnostics.length ? `<section><h3>Pipe diagnostics (${diagnostics.length})</h3><ul>${diagnostics.map((item) => `<li><strong>Line ${item.line}, character ${item.char + 1}</strong>: ${escapeHtml(item.message)}<pre style="overflow:auto;padding:7px;background:#111"><code>${escapeHtml(item.snippet)}\n${' '.repeat(Math.min(160, item.char))}^</code></pre></li>`).join('')}</ul><button type="button" data-open-diagnostics>Open raw editor</button></section>` : '';
    const confirm = confirmAction === 'remind' ? `<section><h3>Update the latest assistant reply?</h3><p>This replaces its RPG state block, or appends one if it has none.</p><div class="rpg-actions"><button type="button" data-confirm-remind ${savePending ? 'disabled' : ''}>Update reply</button><button type="button" data-cancel-state-action>Cancel</button></div></section>` : confirmAction === 'reset' ? `<section><h3>Reset RPG state?</h3><p>This replaces the latest RPG block with the default empty state.</p><div class="rpg-actions"><button type="button" data-confirm-reset ${savePending ? 'disabled' : ''}>Reset state</button><button type="button" data-cancel-state-action>Cancel</button></div></section>` : '';
    const truncatedWarning = truncatedBlock ? `<section><strong>This block looks cut off</strong><p class="muted">No closing &lt;/rpg_state&gt; tag was found, so the reply may have hit a length limit mid-block. Showing what was there anyway — some fields near the end may be missing or incomplete.</p></section>` : '';
    return `${notice ? `<div class="hud-notice">${escapeHtml(notice)}</div>` : ''}${confirm}${truncatedWarning}${diagnosticsHtml}${weekdayWarning}${listChangeHtml()}${historyCleanupHtml()}`;
  }
  function scanDebugHtml() {
    if (!scanDebug) return '';
    const rows = [
      ['Chat scanned', scanDebug.chatId || '(none — no active chat found)'],
      ['Messages in that chat', scanDebug.messageCount ?? '0'],
    ];
    if (scanDebug.messageId !== undefined) {
      if (scanDebug.messageId === null) {
        rows.push(['Latest assistant message', 'none found (every message in this chat is from the user, or the chat is empty)']);
      } else {
        rows.push(['Latest assistant message', `#${scanDebug.index} (id ${scanDebug.messageId}), ${scanDebug.length} characters`]);
        rows.push(['Contains the text "rpg_state"', scanDebug.mentionsTag ? 'yes' : 'no']);
        rows.push(['Has an opening <rpg_state> tag', scanDebug.hasOpenTag ? 'yes' : 'no']);
        rows.push(['Has a closing </rpg_state> tag', scanDebug.hasCloseTag ? 'yes' : 'no']);
      }
    }
    const tail = scanDebug.tail ? `<pre style="overflow:auto;padding:7px;background:#111;white-space:pre-wrap">${escapeHtml(scanDebug.tail)}</pre>` : '';
    return `<details class="hud-adjust"><summary>Why wasn't it found? (scan details)</summary><table style="width:100%;font-size:.85em"><tbody>${rows.map(([k, v]) => `<tr><td class="muted" style="padding:2px 8px 2px 0;white-space:nowrap">${escapeHtml(k)}</td><td>${escapeHtml(String(v))}</td></tr>`).join('')}</tbody></table>${tail ? `<p class="muted" style="margin-bottom:2px">Last ~220 characters of that message:</p>${tail}` : ''}</details>`;
  }
  // ---- SAO skin: the Console as an orb rail + popout, replacing the tabbed
  // box entirely (the user's "remake that to parity" request) -- structurally
  // ported from the original's orb/popout design, reusing this port's existing
  // tab-content builders (bonds/quests/items/etc.) for each popout's body
  // rather than rebuilding them. Quests and Timers share one orb (the
  // original splits Timers out to the Clock widget instead; this port's Clock
  // piece doesn't have a popout of its own, so keeping them together here
  // avoids stranding the Timers tab with no way to reach it). Help and the
  // update log move inside the Settings orb's popout instead of the footer,
  // since the orb-rail layout has no footer row to put them in.
  const SAO_ORB_TITLES = { status: 'Status', bonds: 'Bonds', quests: 'Quests & Timers', env: 'Location', lore: 'Lore', notes: 'Notes', gear: 'Settings' };
  function saoStatusSubHtml(vm) {
    const ent = vm.ent;
    const subs = [['stats', 'Stats'], ['inventory', 'Items'], ['skills', 'Skills'], ['passives', 'Passive'], ['mastery', 'Mastery']];
    const strip = `<div class="sao-substrip">${subs.map(([id, label]) => `<button type="button" class="${saoStatusSub === id ? 'on' : ''}" data-sao-status-sub="${id}">${label}</button>`).join('')}</div>`;
    let body;
    if (saoStatusSub === 'stats') {
      body = statsGrid(vm.stats)
        + `<div class="hud-sec">Condition</div><div class="hud-status">${vm.status.length ? `<span class="bad">${vm.status.map(escapeHtml).join(', ')}</span>` : '<span class="ok">Healthy</span>'}</div>`
        + (vm.coin ? `<div class="hud-coin">💰 ${escapeHtml(vm.coin)}</div>` : '');
    } else if (saoStatusSub === 'inventory') body = itemList(ent.inventory, 'No Items');
    else if (saoStatusSub === 'skills') body = itemList(ent.skills, 'No Skills Learned');
    else if (saoStatusSub === 'passives') body = itemList(ent.passives, 'No Passives');
    else body = itemList(ent.masteries, 'No Masteries');
    return strip + body;
  }
  function saoGearHtml() {
    if (saoGearView === 'help') return `<div class="rpg-actions" style="margin-bottom:8px"><button type="button" data-sao-gear-view="settings">← Back</button></div>${helpHtml()}`;
    if (saoGearView === 'log') return `<div class="rpg-actions" style="margin-bottom:8px"><button type="button" data-sao-gear-view="settings">← Back</button></div>${logHtml()}`;
    return `${settingsHtml()}<div class="rpg-actions"><button type="button" data-sao-gear-view="help">Help</button><button type="button" data-sao-gear-view="log">Update log</button></div>`;
  }
  function saoOrbBodyHtml(id, vm) {
    if (id === 'status') return saoStatusSubHtml(vm);
    if (id === 'bonds') return bondsHtml();
    if (id === 'quests') return `<div class="hud-sec">Quests</div>${itemList(state.quests, 'No Active Quests')}<div class="hud-sec">Timers</div>${timersHtml()}`;
    if (id === 'env') return `<div class="hud-sec">Location</div><div class="hud-info-line">📍 ${escapeHtml(vm.location || 'Unknown')}</div><div class="hud-sec">Environment</div>${itemList(state.env_effects, 'No Environmental Effects')}`;
    if (id === 'lore' || id === 'notes') return `<div data-embed-slot="${id}"></div>`;
    if (id === 'gear') return saoGearHtml();
    return '';
  }
  function saoConsoleHtml() {
    const minColor = !state ? '#888' : diagnostics.length ? '#ffb300' : '#69f0ae';
    const minDot = `<span class="hud-dot" style="background:${minColor}" title="Open the RPG HUD"></span>`;
    const rail = saoRailHtml(SAO_ORBS, saoOrb, minDot);
    if (!state) {
      const popout = saoOrb === 'gear' ? saoPopoutHtml('Settings', saoGearHtml()) : '';
      return `${rail}${popout}`;
    }
    const vm = viewModel('sao');
    const popout = saoOrb ? saoPopoutHtml(SAO_ORB_TITLES[saoOrb] || '', saoOrbBodyHtml(saoOrb, vm)) : '';
    return `${rail}${popout}`;
  }
  function panelHtml() {
    const skin = normalizeSkin(theme);
    if (skin === 'sao' && !editing) return saoConsoleHtml();
    const sys = skin !== 'classic';
    // Background emblem layers paint behind every branch below (header, overlays, the no-state
    // screen) the same way the original always emits them first, unconditionally of what else
    // is showing -- only their own per-layer background image decides whether anything appears.
    const emblemLayersMarkup = sys ? emblemLayersHtml(emblemLayers(skin)) : '';
    if (!state) {
      return `${emblemLayersMarkup}<div class="hud-head" data-drag><div class="who"><span style="font-size:1.2em">⭐</span><b style="color:var(--hud-accent)">RPG HUD</b></div><div class="ctl"><button type="button" id="hud-min" title="Minimize">_</button></div></div>
        ${notice ? `<div class="hud-notice">${escapeHtml(notice)}</div>` : ''}<div class="hud-body" style="height:${layout.bodyH}px">${overlay === 'settings' ? settingsHtml() : overlay === 'help' ? helpHtml() : overlay === 'log' ? logHtml() : `<p>${escapeHtml(error || 'No RPG state found in the latest assistant messages.')}</p><p class="muted">Ask the model to end each reply with an &lt;rpg_state&gt; block, then press ↻.</p>${scanDebugHtml()}`}</div>${footerHtml()}`;
    }
    const vm = viewModel(skin);
    if (overlay) {
      // Settings/Help/Log have nothing to do with the character header/bars/stats/tabs
      // below, and those were eating half the panel's height and leaving the overlay
      // squeezed into whatever was left (unusable on a small/compact widget). Show just
      // the drag bar, then let the overlay take the rest of the panel at its natural height.
      const overlayHtml = overlay === 'settings' ? settingsHtml() : overlay === 'help' ? helpHtml() : logHtml();
      return `${emblemLayersMarkup}${headHtml(vm)}
        <div class="hud-body" style="height:auto">${overlayHtml}</div>
        ${footerHtml()}`;
    }
    const notices = noticesHtml();
    // The emblem editor floats as an absolute overlay atop the normal panel (header, bars, tabs
    // and body all stay visible/underneath), with a full-cover drag-capture pad that intercepts
    // gestures on the panel itself while it's open -- the same layering the original uses.
    const emblemEditorMarkup = sys && emblemEditOpen
      ? `<div id="rpg-emblem-drag" title="Drag to move the picture. Pinch or scroll to resize; twist with two fingers (or Shift+scroll) to rotate."></div><div class="em-guide"></div>${emblemEditorHtml({ layers: emblemLayers(skin), sel: emblemSel, min: emblemEdMin })}`
      : '';
    return `${emblemLayersMarkup}${topHtml(vm)}
      <details class="hud-adjust" data-adjust ${adjustOpen ? 'open' : ''}><summary>Adjust ${escapeHtml(vm.ent.name || 'player')}</summary>${entityControls(vm.ent, vm.isVehicle ? 'vehicle' : viewRef, savePending)}</details>
      ${notices ? `<div class="hud-notices">${notices}</div>` : ''}
      ${tabStrip(layout.tab)}
      <div class="hud-body" style="height:${layout.bodyH}px">${bodyHtml(vm)}</div>
      ${hostiles(state.enemies, partyIndex('enemies'), skin)}${footerHtml()}${emblemEditorMarkup}`;
  }
  function render() {
    const skin = normalizeSkin(theme);
    root.dataset.skin = skin;
    if (skin === 'fog') ensureFogWebfont();
    if (skin === 'sao') { ensureSaoWebfont(saoWebfontHref(saoFont, saoCustomFont)); root.style.setProperty('--sao-font', saoFontStack(saoFont, saoCustomFont)); }
    syncSaoWidgets();
    renderSaoSatellites();
    if (layout.minimized) {
      root.className = 'hud-orb';
      const color = !state ? '#888' : diagnostics.length ? '#ffb300' : '#69f0ae';
      root.innerHTML = skin === 'fog'
        ? `<svg class="fog-star-svg" viewBox="0 0 24 24" aria-hidden="true" title="Open the RPG HUD">${fogStarGlyph(color)}</svg>`
        : `<span class="hud-dot" style="background:${color}" title="Open the RPG HUD"></span>`;
      root.onclick = () => { layout.minimized = false; saveLayout(); render(); };
      fit();
      return;
    }
    root.onclick = null;
    root.className = `rpg-hud${compact ? ' compact' : ''}${editing ? ' editing' : ''}`;
    const bodyScroll = root.querySelector('.hud-body')?.scrollTop ?? 0;
    const tabScroll = root.querySelector('.hud-tabs')?.scrollLeft ?? 0;
    renderInner();
    if (!editing) {
      const emblemLayerCount = emblemLayers(skin).length;
      if (emblemSel >= emblemLayerCount) emblemSel = Math.max(0, emblemLayerCount - 1);
      root.innerHTML = panelHtml();
      const slot = root.querySelector('[data-embed-slot]');
      if (slot && embeds[slot.dataset.embedSlot]) slot.appendChild(embeds[slot.dataset.embedSlot].holder);
      bindStateHandlers();
      bindActions();
      if (skin !== 'classic' && skin !== 'sao') {
        applyEmblem(root);
        if (emblemEditOpen) bindEmblemEditor(root);
      }
      if (skin === 'sao') paintSaoBars(root);
      const body = root.querySelector('.hud-body'); if (body) body.scrollTop = bodyScroll;
      const tabs = root.querySelector('.hud-tabs'); if (tabs) tabs.scrollLeft = tabScroll;
    } else {
      root.insertAdjacentHTML('afterbegin', '<div class="hud-head" data-drag><b style="color:var(--hud-accent)">✏️ Editing RPG state</b></div>');
    }
    bindPanel();
    fit();
  }
  // visualViewport reflects the actually-visible area on mobile (excluding the browser's
  // own chrome, an open keyboard, etc.) -- innerHeight/innerWidth report the larger static
  // layout viewport instead, which is what let the panel size itself past the real screen.
  const viewportW = () => Math.floor(window.visualViewport?.width || window.innerWidth);
  const viewportH = () => Math.floor(window.visualViewport?.height || window.innerHeight);
  const applyFontScale = () => { root.style.fontSize = `${0.9 * fontScale}em`; renderSaoSatellites(); fit(); };
  let lastSize = '';
  function fit() {
    if (!widget) return;
    root.style.fontSize = `${0.9 * fontScale}em`;
    const skin = normalizeSkin(theme);
    const minSize = layout.minimized ? minimizedSize(skin) : null;
    const vw = Math.max(200, viewportW());
    // The popout's own width is a hard px value in CSS (SAO_POPOUT_W, not em-based), so
    // fontScale alone can't shrink it -- clamp it directly against the viewport instead,
    // and feed the same number back into the CSS via a custom property so the popout
    // itself (not just the frame we ask the host for) actually renders at that width.
    const popoutW = Math.max(180, Math.min(SAO_POPOUT_W, vw - SAO_RAIL_W - 8));
    root.style.setProperty('--sao-popout-w', `${popoutW - 10}px`);
    // The orb rail replaces the resizable tabbed box entirely under SAO, so its
    // width tracks the rail (plus the popout, when one's open) instead of the
    // user's saved layout.w -- there's no drag-resize handle to set that any more.
    const w = minSize ? minSize.w : skin === 'sao' ? SAO_RAIL_W + (saoOrb ? popoutW : 0) : Math.max(200, Math.min(layout.w, vw - 8));
    const h = minSize ? minSize.h : Math.min(Math.ceil(root.scrollHeight) + 4, Math.max(180, viewportH() - 16));
    const key = `${w}x${h}`;
    if (key === lastSize) return;
    // The rail sits flush against the widget's own right edge (row-reverse), and the
    // popout grows leftward from there -- so when only the width changes (a popout
    // opening/closing), shift the widget's left edge the same amount in the opposite
    // direction to keep that right edge, and the rail itself, visually anchored in
    // place instead of sliding sideways by the popout's width.
    //
    // The two calls can't always go in the same order: most hosts clamp a widget to
    // stay on screen, and they clamp against whatever size is already in effect at
    // the moment of the call. Opening (growing) has to move first, while the box is
    // still its old/small size, so the leftward move is judged against a box that's
    // definitely not overflowing the right edge -- only then does the resize grow it
    // back out to that same (already-valid) right edge. Closing (shrinking) has to
    // resize first, while the box is still at its old/left position, so the shrink
    // is judged against a box that's only getting smaller -- only then does the move
    // slide the now-smaller box's left edge back right. Doing it the other way
    // round risks the host clamping the still-oversized box's position against the
    // *old* width mid-step, which silently eats part of the compensating move and
    // leaves the rail drifted from where it was.
    let shiftX = 0;
    if (skin === 'sao' && !minSize && lastSize) {
      const prevW = Number.parseInt(lastSize, 10);
      if (Number.isFinite(prevW) && prevW !== w) shiftX = prevW - w;
    }
    lastSize = key;
    const pos = shiftX ? widget.getPosition?.() : null;
    if (shiftX < 0 && pos) { widget.moveTo(pos.x + shiftX, pos.y); widget.setSize(w, h); }
    else if (shiftX > 0 && pos) { widget.setSize(w, h); widget.moveTo(pos.x + shiftX, pos.y); }
    else widget.setSize(w, h);
  }
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  resizeObserver?.observe(root);
  // Rotating the device, or a mobile keyboard opening/closing, changes the visible
  // area without changing root's own content size, so the ResizeObserver above won't
  // catch it -- re-fit directly off the viewport instead, matching the original.
  const viewportFitSoon = () => { if (fitSoonHandle) clearTimeout(fitSoonHandle); fitSoonHandle = setTimeout(fit, 80); };
  let fitSoonHandle = null;
  window.visualViewport?.addEventListener('resize', viewportFitSoon);
  window.addEventListener('resize', viewportFitSoon);
  // Only the header and info box drag the panel; everything else keeps normal pointer behaviour.
  function bindPanel() {
    root.querySelectorAll('.hud-body, .hud-tabs, .hud-foot, .hud-notices, .hud-adjust, .hud-resize, section, textarea, .sao-popout-body, .sao-popout h2').forEach((element) => element.addEventListener('pointerdown', (event) => event.stopPropagation()));
    root.querySelector('#hud-min')?.addEventListener('click', (event) => {
      // Without this, the click bubbles past the button up to `root` itself after
      // render() below has already reassigned root.onclick (for un-minimizing) --
      // so the SAME click immediately re-triggers that handler and flips us right
      // back to expanded, in the same tick. Net effect: nothing visibly happens.
      event.stopPropagation();
      layout.minimized = true; saveLayout(); render();
    });
    root.querySelector('.hud-resize')?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const startX = event.clientX, startY = event.clientY, startW = layout.w, startH = layout.bodyH;
      const move = (e) => {
        layout.w = Math.max(240, Math.min(720, Math.round(startW + e.clientX - startX)));
        layout.bodyH = Math.max(80, Math.min(900, Math.round(startH + e.clientY - startY)));
        const body = root.querySelector('.hud-body'); if (body) body.style.height = `${layout.bodyH}px`;
        fit();
      };
      const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); saveLayout(); };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
    });
  }
  function bindActions() {
    root.querySelector('#hud-char')?.addEventListener('change', (event) => { viewRef = event.currentTarget.value; render(); });
    root.querySelectorAll('[data-tab]').forEach((element) => element.addEventListener('click', () => setTab(element.dataset.tab)));
    root.querySelectorAll('[data-jump]').forEach((element) => element.addEventListener('click', () => { viewRef = element.dataset.jump; render(); }));
    root.querySelector('[data-open-settings]')?.addEventListener('click', () => { overlay = overlay === 'settings' ? null : 'settings'; render(); });
    root.querySelector('[data-open-help]')?.addEventListener('click', () => { overlay = overlay === 'help' ? null : 'help'; render(); });
    root.querySelector('[data-open-log]')?.addEventListener('click', () => { overlay = overlay === 'log' ? null : 'log'; render(); });
    root.querySelector('#hud-fog-dock')?.addEventListener('click', () => { fogDockOpen = !fogDockOpen; fogDockAnim = true; render(); fogDockAnim = false; });
    root.querySelector('#hud-indicator')?.addEventListener('click', () => ctx.sendToBackend({ type: 'scan' }));
    root.querySelector('[data-manage]')?.addEventListener('toggle', (event) => { manageOpen = event.currentTarget.open; });
    root.querySelector('[data-adjust]')?.addEventListener('toggle', (event) => { adjustOpen = event.currentTarget.open; });
    root.querySelectorAll('[data-sao-orb]').forEach((element) => element.addEventListener('click', () => {
      const id = element.dataset.saoOrb;
      saoOrb = saoOrb === id ? null : id;
      render();
    }));
    root.querySelectorAll('[data-sao-status-sub]').forEach((element) => element.addEventListener('click', () => { saoStatusSub = element.dataset.saoStatusSub; render(); }));
    root.querySelectorAll('[data-sao-gear-view]').forEach((element) => element.addEventListener('click', () => { saoGearView = element.dataset.saoGearView; render(); }));
    root.querySelector('[data-sao-jump="up"]')?.addEventListener('click', () => { const body = root.querySelector('.sao-popout-body'); if (body) body.scrollTop = 0; });
    root.querySelector('[data-sao-jump="down"]')?.addEventListener('click', () => { const body = root.querySelector('.sao-popout-body'); if (body) body.scrollTop = body.scrollHeight; });
    root.querySelector('[data-reset-layout]')?.addEventListener('click', () => {
      Object.assign(layout, { w: 300, bodyH: 220, minimized: false });
      saveLayout(); widget?.moveTo(Math.max(8, viewportW() - 320), 50); lastSize = ''; render();
      if (normalizeSkin(theme) === 'sao') {
        for (const piece of ['vitals', 'clock']) {
          const pos = saoDefaultPos(piece);
          saoPosSetting = { ...saoPosSetting, [piece]: pos };
          ctx.sendToBackend({ type: 'set_sao_pos', piece, pos });
        }
        saoVitalsWidget?.moveTo(...saoDefaultPos('vitals'));
        saoClockWidget?.moveTo(...saoDefaultPos('clock'));
      }
    });
  }

  function renderInner() {
    if (editing && state) {
      if (!rawEditing) { renderEditor(); return; }
      root.innerHTML = `<h2>Edit RPG state</h2><p class="muted">Edit the pipe block from the latest assistant reply. The saved block replaces only that message's current &lt;rpg_state&gt; block.</p><textarea data-block spellcheck="false" style="box-sizing:border-box;width:100%;min-height:60vh;padding:10px;background:#111;color:inherit;border:1px solid #777;border-radius:6px;font:12px/1.5 ui-monospace,monospace">${escapeHtml(rawDraft)}</textarea><div style="display:flex;gap:8px;margin-top:10px"><button type="button" data-save ${savePending ? 'disabled' : ''}>${savePending ? 'Saving…' : 'Save to chat'}</button><button type="button" data-cancel>Cancel</button></div>`;
      root.querySelector('[data-block]')?.addEventListener('input', (event) => { rawDraft = event.currentTarget.value; });
      root.querySelector('[data-save]')?.addEventListener('click', () => {
        const block = root.querySelector('[data-block]')?.value ?? '';
        const parsed = parseRpgState(block);
        const changes = manualEditChanges(editSnapshot || state, parsed);
        savePending = true;
        ctx.sendToBackend({ type: 'save_block', chatId: state.chatId, block, manualChanges: changes });
      });
      root.querySelector('[data-cancel]')?.addEventListener('click', cancelEdit);
      return;
    }
  }
  function bindStateHandlers() {
    bindControls();
    bindHistoryCleanup();
    if (!state) return;
    root.querySelector('[data-open-diagnostics]')?.addEventListener('click', () => {
      if (!rawBlock) return;
      editing = true; rawEditing = true; rawDraft = `<rpg_state>\n${rawBlock}\n</rpg_state>`; editSnapshot = JSON.parse(JSON.stringify(state)); render();
    });
    root.querySelector('[data-insert-state]')?.addEventListener('click', () => {
      const composerState = ctx.composer?.getState();
      if (!composerState?.mounted) { notice = 'The chat composer is unavailable in this view.'; render(); return; }
      if (composerState.chatId && state.chatId && composerState.chatId !== state.chatId) { notice = 'The composer is open to a different chat. Refresh the HUD first.'; render(); return; }
      try {
        const block = buildPipeString(state);
        ctx.composer.insertText(`${composerState.text ? '\n\n' : ''}${block}`, { at: 'end' });
        ctx.composer.focus();
        notice = 'RPG state appended to the message draft.';
        render();
      } catch { notice = 'Could not insert state into the chat composer.'; render(); }
    });
    root.querySelector('[data-remind-state]')?.addEventListener('click', () => { confirmAction = 'remind'; render(); });
    root.querySelector('[data-confirm-remind]')?.addEventListener('click', () => {
      if (savePending) return;
      savePending = true; confirmAction = null;
      ctx.sendToBackend({ type: 'remind_state', chatId: state.chatId, block: buildPipeString(state) });
      render();
    });
    root.querySelector('[data-reset-state]')?.addEventListener('click', () => { confirmAction = 'reset'; render(); });
    root.querySelector('[data-confirm-reset]')?.addEventListener('click', () => {
      if (savePending) return;
      const reset = defaultRpgState();
      savePending = true; confirmAction = null;
      ctx.sendToBackend({ type: 'save_block', chatId: state.chatId, block: buildPipeString(reset), manualChanges: ['The user reset all RPG state values to their defaults'] });
      render();
    });
    root.querySelector('[data-cancel-state-action]')?.addEventListener('click', () => { confirmAction = null; render(); });
    root.querySelector('[data-dismiss-changes]')?.addEventListener('click', () => { dismissedChangeKey = changeKey; render(); });
    root.querySelectorAll('[data-restore-description]').forEach((button) => button.addEventListener('click', () => {
      restoringDescription = Number(button.dataset.restoreDescription);
      ctx.sendToBackend({ type: 'restore_description', chatId: state.chatId, messageId: state.messageId, changeIndex: restoringDescription });
      render();
    }));
    const saveStateChanges = (nextState) => {
      savePending = true;
      ctx.sendToBackend({ type: 'save_block', chatId: state.chatId, block: buildPipeString(nextState) });
      render();
    };
    const resolveEntity = (nextState, ref) => {
      if (ref === 'player') return nextState;
      if (ref === 'vehicle') return nextState.vehicle;
      const [group, index] = String(ref).split(':');
      return nextState[group]?.[Number(index)] || null;
    };
    root.querySelectorAll('[data-resource-change]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, button.dataset.resourceChange);
      if (!target) return;
      const useEn = button.dataset.resource === 'energy' && ['car', 'ship'].includes(String(target.type || '').toLowerCase());
      const currentKey = button.dataset.resource === 'hp' ? 'hp_curr' : useEn ? 'en_curr' : 'mp_curr';
      const maximumKey = button.dataset.resource === 'hp' ? 'hp_max' : useEn ? 'en_max' : 'mp_max';
      const current = Number.parseFloat(target[currentKey]), maximum = Number.parseFloat(target[maximumKey]);
      if (!Number.isFinite(current)) return;
      target[currentKey] = Math.max(0, Math.min(Number.isFinite(maximum) && maximum >= 0 ? maximum : Infinity, current + Number(button.dataset.delta)));
      if (useEn && target.mp_curr !== undefined) target.mp_curr = target[currentKey];
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-status-remove]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, button.dataset.statusRemove);
      if (!target) return;
      target.status_effects = (target.status_effects || []).filter((_status, index) => index !== Number(button.dataset.statusIndex));
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-status-add]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const ref = button.dataset.statusAdd;
      const input = [...root.querySelectorAll('[data-status-value]')].find((item) => item.dataset.statusValue === ref);
      const value = input?.value.trim();
      if (!value) return;
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, ref);
      if (!target) return;
      target.status_effects = target.status_effects || [];
      if (target.status_effects.some((status) => String(status).toLowerCase() === value.toLowerCase())) return;
      target.status_effects.push(value);
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-meter-adjust]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, button.dataset.meterAdjust);
      const meter = target?.meters?.[Number(button.dataset.meterIndex)];
      if (!meter) return;
      const current = Number(meter.curr), maximum = Number(meter.max);
      if (!Number.isFinite(current)) return;
      meter.curr = Math.max(0, Math.min(Number.isFinite(maximum) && maximum >= 0 ? maximum : Infinity, current + Number(button.dataset.delta)));
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-meter-remove]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, button.dataset.meterRemove);
      if (!target) return;
      target.meters = (target.meters || []).filter((_meter, index) => index !== Number(button.dataset.meterIndex));
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-meter-add]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const ref = button.dataset.meterAdd;
      const input = [...root.querySelectorAll('[data-new-meter]')].find((item) => item.dataset.newMeter === ref);
      const value = input?.value.trim() || '';
      const colon = value.lastIndexOf(':');
      const [currentText, maximumText] = (colon < 0 ? '' : value.slice(colon + 1)).split('/');
      const name = colon < 1 ? '' : value.slice(0, colon).trim();
      const current = Number(currentText), maximum = Number(maximumText);
      if (!name || !Number.isFinite(current) || !Number.isFinite(maximum) || maximum < 0) { notice = 'Enter a meter as Name:Current/Max.'; render(); return; }
      const nextState = JSON.parse(JSON.stringify(state)), target = resolveEntity(nextState, ref);
      if (!target) return;
      target.meters = target.meters || [];
      const existing = target.meters.find((meter) => String(meter.name).trim().toLowerCase() === name.toLowerCase());
      if (existing) { existing.curr = current; existing.max = maximum; }
      else target.meters.push({ name, curr: current, max: maximum });
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-move-entity]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const [from, rawIndex] = button.dataset.moveEntity.split(':');
      const to = button.dataset.moveTo, index = Number(rawIndex);
      if (!['party', 'enemies', 'npcs'].includes(from) || !['party', 'enemies', 'npcs'].includes(to)) return;
      const nextState = JSON.parse(JSON.stringify(state));
      const [entity] = (nextState[from] || []).splice(index, 1);
      if (!entity) return;
      nextState[to] = nextState[to] || [];
      nextState[to].push(entity);
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-remove-entity]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const [group, rawIndex] = button.dataset.removeEntity.split(':');
      if (!['party', 'enemies', 'npcs'].includes(group)) return;
      const nextState = JSON.parse(JSON.stringify(state));
      nextState[group].splice(Number(rawIndex), 1);
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-add-entity]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const group = button.dataset.addEntity;
      if (!['party', 'enemies', 'npcs'].includes(group)) return;
      const input = [...root.querySelectorAll('[data-new-entity]')].find((item) => item.dataset.newEntity === group);
      const name = input?.value.trim();
      if (!name) return;
      const nextState = JSON.parse(JSON.stringify(state));
      nextState[group] = nextState[group] || [];
      nextState[group].push({ name, hp_curr: 0, hp_max: 0, mp_curr: 0, mp_max: 0, stats: { atk: 0, matk: 0, def: 0, satk: 0, sdef: 0 }, meters: [], inventory: [], skills: [], passives: [], masteries: [], status_effects: [] });
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-bond-adjust]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const index = Number(button.dataset.bondAdjust), delta = Number(button.dataset.delta);
      const nextState = JSON.parse(JSON.stringify(state)), bond = nextState.bonds?.[index];
      if (!bond) return;
      bond.bond = Math.max(0, Math.min(101, (Number(bond.bond) || 0) + delta));
      for (const entity of [...(nextState.party || []), ...(nextState.npcs || [])]) {
        if (normalizeBondName(entity.name) === normalizeBondName(bond.name)) entity.bond = bond.bond;
      }
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-timer-adjust]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const index = Number(button.dataset.timerAdjust), delta = Number(button.dataset.delta);
      const nextState = JSON.parse(JSON.stringify(state)), timer = nextState.timers?.[index];
      if (!timer) return;
      const charge = String(timer.value).match(/^(\d+)\s*\/\s*(\d+)\s*(x|×|uses?|charges?)?$/i);
      const turns = String(timer.value).match(/^(\d+)\s*\/\s*(\d+)$/);
      const bare = String(timer.value).match(/^(\d+)\s*(turns?|rounds?)?$/i);
      if (charge) timer.value = `${Math.max(0, Math.min(Number(charge[2]), Number(charge[1]) + delta))}/${charge[2]}${charge[3] || ''}`;
      else if (turns) timer.value = `${Math.max(0, Math.min(Number(turns[2]), Number(turns[1]) + delta))}/${turns[2]}`;
      else if (bare) timer.value = `${Math.max(0, Number(bare[1]) + delta)}${bare[2] ? ` ${bare[2]}` : ''}`;
      else return;
      saveStateChanges(nextState);
    }));
    root.querySelectorAll('[data-timer-remove]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state));
      nextState.timers.splice(Number(button.dataset.timerRemove), 1);
      saveStateChanges(nextState);
    }));
    root.querySelector('[data-timer-add]')?.addEventListener('click', () => {
      if (savePending) return;
      const input = root.querySelector('[data-new-timer]');
      const parsed = parseTimers(input?.value.trim() || '');
      if (parsed.length !== 1) { notice = 'Enter one timer as Name:Value:KIND or Owner/Name:Value:KIND.'; render(); return; }
      if (state.timers.some((timer) => timerKey(timer) === timerKey(parsed[0]))) { notice = 'A timer with that owner and name already exists.'; render(); return; }
      const nextState = JSON.parse(JSON.stringify(state));
      nextState.timers.push(parsed[0]);
      saveStateChanges(nextState);
    });
    root.querySelectorAll('[data-advance-time]').forEach((button) => button.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state));
      const nextTime = advanceWorldTime(nextState.world_time, Number(button.dataset.advanceTime));
      if (!nextTime) { notice = 'Could not advance an unrecognized world date or clock.'; render(); return; }
      nextState.world_time = nextTime;
      saveStateChanges(nextState);
    }));
    root.querySelector('[data-advance-turn]')?.addEventListener('click', () => {
      if (savePending) return;
      const nextState = JSON.parse(JSON.stringify(state));
      nextState.timers = nextState.timers.map((timer) => {
        const value = String(timer.value ?? '').trim();
        const fraction = value.match(/^(\d+)\s*\/\s*(\d+)$/);
        const bare = value.match(/^(\d+)\s*(turns?|rounds?)?$/i);
        if (fraction && Number(fraction[1]) > 0) return { ...timer, prev: timer.value, value: `${Number(fraction[1]) - 1}/${fraction[2]}` };
        if (bare && Number(bare[1]) > 0) return { ...timer, prev: timer.value, value: `${Number(bare[1]) - 1}${bare[2] ? ` ${bare[2]}` : ''}` };
        return timer;
      });
      saveStateChanges(nextState);
    });
  }
  function bindControls() {
    root.querySelector('[data-scan]')?.addEventListener('click', () => ctx.sendToBackend({ type: 'scan' }));
    root.querySelector('[data-edit]')?.addEventListener('click', () => { editing = true; rawEditing = false; rawDraft = ''; editSnapshot = JSON.parse(JSON.stringify(state)); selectedEntity = 'player'; render(); });
    root.querySelector('[data-inject]')?.addEventListener('change', (event) => {
      autoInject = event.currentTarget.checked;
      ctx.sendToBackend({ type: 'set_auto_inject', enabled: autoInject });
    });
    root.querySelector('[data-hud-theme]')?.addEventListener('change', (event) => {
      theme = event.currentTarget.value;
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact });
    });
    root.querySelector('[data-compact]')?.addEventListener('change', (event) => {
      compact = event.currentTarget.checked;
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget });
    });
    root.querySelector('[data-emblem-open]')?.addEventListener('click', () => { overlay = null; emblemEditOpen = true; render(); });
    root.querySelector('[data-sys-bigslot]')?.addEventListener('change', (event) => {
      sysBigSlot = event.currentTarget.value === 'clock' ? 'clock' : 'name';
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, sysBigSlot });
    });
    root.querySelector('[data-float-widget]')?.addEventListener('change', (event) => {
      showFloatWidget = event.currentTarget.checked;
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget });
    });
    root.querySelector('[data-sao-barstyle]')?.addEventListener('change', (event) => {
      saoBarStyle = normalizeSaoBarStyle(event.currentTarget.value);
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, saoBarStyle });
    });
    root.querySelector('[data-sao-font]')?.addEventListener('change', (event) => {
      saoFont = normalizeSaoFont(event.currentTarget.value);
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, saoFont });
    });
    root.querySelector('[data-sao-customfont]')?.addEventListener('change', (event) => {
      saoCustomFont = event.currentTarget.value;
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, saoFont, saoCustomFont });
    });
    root.querySelector('[data-sao-animate]')?.addEventListener('change', (event) => {
      saoAnimate = event.currentTarget.checked;
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, saoAnimate });
    });
    root.querySelector('[data-sao-clockstyle]')?.addEventListener('change', (event) => {
      saoClockStyle = event.currentTarget.value === 'digital' ? 'digital' : 'analog';
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, saoClockStyle });
    });
    root.querySelector('[data-font-scale]')?.addEventListener('input', (event) => {
      fontScale = Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, Number(event.currentTarget.value) / 100));
      const num = root.querySelector('[data-font-scale-num]'); if (num) num.value = String(Math.round(fontScale * 100));
      const label = event.currentTarget.closest('label')?.querySelector('span'); if (label) label.textContent = `Text size (${Math.round(fontScale * 100)}%)`;
      applyFontScale();
    });
    root.querySelector('[data-font-scale]')?.addEventListener('change', () => {
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, fontScale });
    });
    root.querySelector('[data-font-scale-num]')?.addEventListener('change', (event) => {
      fontScale = Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, (Number(event.currentTarget.value) || 100) / 100));
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget, fontScale });
    });
    root.querySelector('[data-export-settings]')?.addEventListener('click', () => {
      const code = `RPGHUD-1:${btoa(JSON.stringify({ theme, compact, autoInject, showFloatWidget }))}`;
      const field = root.querySelector('[data-settings-code]');
      if (field) { field.value = code; field.focus(); field.select(); }
      try { navigator.clipboard?.writeText(code).then(() => { notice = 'Settings code copied to clipboard.'; render(); }, () => { notice = 'Settings code is ready to copy from the field.'; render(); }); }
      catch { notice = 'Settings code is ready to copy from the field.'; render(); }
    });
    root.querySelector('[data-import-settings]')?.addEventListener('click', () => {
      try {
        const code = root.querySelector('[data-settings-code]')?.value.trim() || '';
        if (!code.startsWith('RPGHUD-1:')) throw new Error();
        const imported = JSON.parse(atob(code.slice('RPGHUD-1:'.length)));
        if (!imported || !['classic', 'forest', 'arcane', 'slate', 'sao', 'system', 'fog'].includes(imported.theme) || typeof imported.compact !== 'boolean' || typeof imported.autoInject !== 'boolean' || (imported.showFloatWidget !== undefined && typeof imported.showFloatWidget !== 'boolean')) throw new Error();
        theme = normalizeSkin(imported.theme); compact = imported.compact; autoInject = imported.autoInject; showFloatWidget = Boolean(imported.showFloatWidget);
        notice = 'Settings imported and saved.';
        render();
        ctx.sendToBackend({ type: 'set_preferences', theme, compact, autoInject, showFloatWidget });
      } catch {
        notice = 'That transfer code is invalid or uses an unsupported version.';
        render();
      }
    });
    root.querySelector('[data-reset-settings]')?.addEventListener('click', () => {
      theme = 'classic'; compact = false; autoInject = false; showFloatWidget = false; sysBigSlot = 'name'; fontScale = 1.0;
      notice = 'HUD preferences reset to defaults.';
      applyFontScale();
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, autoInject, showFloatWidget, sysBigSlot, fontScale });
    });
    root.querySelectorAll('[data-unblock-bond]').forEach((button) => button.addEventListener('click', () => {
      const name = blockedBonds[Number(button.dataset.unblockBond)];
      if (!name || !state?.chatId) return;
      ctx.sendToBackend({ type: 'unblock_bond', chatId: state.chatId, name });
    }));
    root.querySelector('[data-fix-weekday]')?.addEventListener('click', () => {
      weekdayPending = true;
      ctx.sendToBackend({ type: 'fix_weekday', chatId: state.chatId, messageId: state.messageId });
      render();
    });
  }

  const unsubBackend = ctx.onBackendMessage((payload) => {
    if (payload?.type === 'state') { state = payload.state ? { ...payload.state, chatId: payload.chatId, messageId: payload.messageId } : null; rawBlock = payload.rawBlock || null; diagnostics = payload.diagnostics || []; listChanges = payload.changes || []; changeKey = payload.changeKey || null; truncatedBlock = Boolean(payload.truncated); scanDebug = payload.found ? null : { ...(payload.scanDebug || {}), chatId: payload.chatId, messageCount: payload.messageCount }; error = payload.found ? '' : 'No RPG state block found in this chat.'; editing = false; rawEditing = false; rawDraft = ''; editSnapshot = null; pendingManualChanges = null; savePending = false; weekdayPending = false; restoringDescription = null; confirmAction = null; notice = ''; render(); }
    if (payload?.type === 'settings') { autoInject = Boolean(payload.settings?.autoInject); theme = normalizeSkin(payload.settings?.theme); compact = Boolean(payload.settings?.compact); showFloatWidget = Boolean(payload.settings?.showFloatWidget); sysBigSlot = payload.settings?.sysBigSlot === 'clock' ? 'clock' : 'name'; saoBarStyle = normalizeSaoBarStyle(payload.settings?.saoBarStyle); saoFont = normalizeSaoFont(payload.settings?.saoFont); saoCustomFont = typeof payload.settings?.saoCustomFont === 'string' ? payload.settings.saoCustomFont : saoCustomFont; saoAnimate = payload.settings?.saoAnimate !== false; saoClockStyle = payload.settings?.saoClockStyle === 'digital' ? 'digital' : 'analog'; fontScale = Number.isFinite(Number(payload.settings?.fontScale)) ? Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, Number(payload.settings.fontScale))) : 1.0; emblemLayersSetting = payload.settings?.emblemLayers && typeof payload.settings.emblemLayers === 'object' ? payload.settings.emblemLayers : emblemLayersSetting; saoPosSetting = payload.settings?.saoPos && typeof payload.settings.saoPos === 'object' ? payload.settings.saoPos : saoPosSetting; if (Array.isArray(payload.blockedBonds)) blockedBonds = payload.blockedBonds; render(); }
    if (payload?.type === 'saved') { editing = false; rawEditing = false; rawDraft = ''; editSnapshot = null; savePending = false; notice = 'State saved to the latest assistant message.'; render(); }
    if (payload?.type === 'history_cleanup_available') { pendingCleanup = { chatId: payload.chatId, bonds: payload.bonds || [], timers: payload.timers || [] }; confirmCleanup = false; cleanupPending = false; render(); }
    if (payload?.type === 'history_scrubbed') { pendingCleanup = null; confirmCleanup = false; cleanupPending = false; notice = `Cleaned ${payload.changed || 0} earlier message(s) and swipe(s).`; render(); }
    if (payload?.type === 'weekday_fixed') { weekdayPending = false; notice = 'Corrected the weekday in the latest RPG block.'; render(); }
    if (payload?.type === 'description_restored') { restoringDescription = null; notice = 'Restored the description in the latest RPG block.'; render(); }
    if (payload?.type === 'bond_unblocked') { notice = `${payload.name} is no longer ignored in the history bond ledger.`; render(); }
    if (payload?.type === 'state_reminded') { savePending = false; confirmAction = null; notice = 'The latest assistant reply now contains the current RPG state.'; render(); }
    if (payload?.type === 'error') { savePending = false; cleanupPending = false; weekdayPending = false; restoringDescription = null; error = payload.message || 'The chat could not be scanned.'; notice = error; render(); }
  });
  const unsubActivate = tab ? tab.onActivate(() => ctx.sendToBackend({ type: 'scan' })) : () => {};
  const unsubEvents = ['MESSAGE_SENT', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'SWIPE_EDITED', 'CHAT_CHANGED', 'CHAT_SWITCHED']
    .map((name) => ctx.events.on(name, (payload) => ctx.sendToBackend({ type: 'scan', chatId: payload?.chatId })))
    .filter((unsubscribe) => typeof unsubscribe === 'function');
  render();
  ctx.sendToBackend({ type: 'scan' });
  return () => { unsubBackend(); unsubActivate(); for (const unsubscribe of unsubEvents) unsubscribe(); resizeObserver?.disconnect(); destroyEmbeds(); destroySaoWidgets(); widget?.destroy(); tab?.destroy(); removeStyle(); };
}

