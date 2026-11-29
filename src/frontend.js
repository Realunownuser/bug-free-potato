import { advanceWorldTime, buildPipeString, defaultRpgState, normalizeBondName, parseBondLedger, parseRpgState, parseTimers, timerKey, weekdayMismatch } from './state.js';
import { setupNotes } from './notes.js';
import { setupLore } from './lore.js';
import { setupLog } from './log.js';

const STYLE = `
.rpg-hud { --rpg-accent:#d9b85f; --rpg-border:color-mix(in srgb, var(--rpg-accent) 35%, transparent); color: var(--lumiverse-text, #e8e4dc); background: var(--lumiverse-surface, #171717); padding: 16px; font: 14px/1.45 system-ui,sans-serif; }
.rpg-hud[data-theme="forest"] { --rpg-accent:#80cbc4; }
.rpg-hud[data-theme="arcane"] { --rpg-accent:#ce93d8; }
.rpg-hud[data-theme="slate"] { --rpg-accent:#90caf9; }
.rpg-hud[data-theme="sao"] { --rpg-accent:#4fc3f7; --rpg-border:color-mix(in srgb,#4fc3f7 48%,transparent); background:linear-gradient(145deg,#111a29,#17283a 58%,#111725); }
.rpg-hud[data-theme="system"] { --rpg-accent:#00e5ff; --rpg-border:color-mix(in srgb,#00e5ff 55%,transparent); background:radial-gradient(ellipse at top,#10293a,#08111f 68%); font-family:ui-monospace,SFMono-Regular,monospace; }
.rpg-hud[data-theme="fog"] { --rpg-accent:#c7ccd4; --rpg-border:color-mix(in srgb,#c7ccd4 36%,transparent); background:radial-gradient(ellipse at 45% 0%,#33313a,#15151a 64%); font-family:Georgia,'Times New Roman',serif; }
.rpg-hud[data-theme="sao"] section { box-shadow:0 4px 16px #050a1480; border-radius:5px; }
.rpg-hud[data-theme="system"] section { background:#08111abf; box-shadow:inset 0 0 15px #00e5ff12,0 0 7px #00e5ff20; border-radius:4px; }
.rpg-hud[data-theme="system"] .rpg-pill { color:#a4f6ff; border-color:#00a9c4; }
.rpg-hud[data-theme="fog"] section { background:#17171dcc; box-shadow:0 3px 18px #0008; }
.rpg-hud[data-theme="fog"] h2,.rpg-hud[data-theme="fog"] h3 { letter-spacing:.06em; }
.rpg-hud[data-theme="sao"] { color:#293747; background:linear-gradient(155deg,#eef5fa,#dce7ee); padding:20px; }
.rpg-hud[data-theme="sao"] section { background:#f8fbfd; border:1px solid #a9c6d8; border-left:4px solid #37a9d4; color:#293747; }
.rpg-hud[data-theme="sao"] h2 { padding:9px 12px; color:#eaf8ff; background:linear-gradient(90deg,#1f6692,#43afd2); border-radius:4px; box-shadow:0 3px 8px #182a3d55; }
.rpg-hud[data-theme="sao"] h3 { color:#236c94; text-transform:uppercase; font-size:.92em; letter-spacing:.1em; }
.rpg-hud[data-theme="sao"] button { background:#e8f4fa; color:#23546f; border-color:#8bb8ce; border-radius:3px; }
.rpg-hud[data-theme="sao"] .bar { background:#c9d8df; }
.rpg-hud[data-theme="sao"] .bar i { background:linear-gradient(90deg,#ef7a68,#ffbd79); }
.rpg-hud[data-theme="system"] { padding:12px; }
.rpg-hud[data-theme="system"] h2 { border-bottom:1px solid #00bcd466; padding:0 0 9px; text-transform:uppercase; letter-spacing:.12em; }
.rpg-hud[data-theme="system"] section { border-left:2px solid #00e5ff; padding:10px 12px; }
.rpg-hud[data-theme="system"] section h3::before { content:'[ '; opacity:.55; }
.rpg-hud[data-theme="system"] section h3::after { content:' ]'; opacity:.55; }
.rpg-hud[data-theme="system"] .grid { grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:5px 12px; }
.rpg-hud[data-theme="system"] .rpg-pill { border-radius:2px; background:#062232; }
.rpg-hud[data-theme="system"] button { background:#082434; border-radius:2px; text-transform:uppercase; letter-spacing:.04em; }
.rpg-hud[data-theme="system"] .bar,.rpg-hud[data-theme="system"] .timer-track { border-radius:0; background:#102630; }
.rpg-hud[data-theme="system"] .bar i,.rpg-hud[data-theme="system"] .timer-track i { background:linear-gradient(90deg,#007c9a,#00e5ff); }
.rpg-hud[data-theme="fog"] { padding:22px; }
.rpg-hud[data-theme="fog"] h2 { border-bottom:1px solid #c7ccd455; padding-bottom:10px; font-weight:400; }
.rpg-hud[data-theme="fog"] section { border-color:#c7ccd42e; border-radius:2px 12px 2px 12px; padding:15px 17px; }
.rpg-hud[data-theme="fog"] section:nth-of-type(odd) { margin-right:18px; }
.rpg-hud[data-theme="fog"] section:nth-of-type(even) { margin-left:18px; }
.rpg-hud[data-theme="fog"] h3 { font-weight:400; text-transform:uppercase; }
.rpg-hud[data-theme="fog"] .rpg-pill { border-radius:3px; color:#d8d5df; border-color:#898895; }
.rpg-hud[data-theme="fog"] button { background:#25242b; border-color:#777580; border-radius:2px 8px 2px 8px; }
.rpg-hud[data-theme="fog"] .bar,.rpg-hud[data-theme="fog"] .timer-track { background:#36343b; border-radius:2px; }
.rpg-hud[data-theme="fog"] .bar i,.rpg-hud[data-theme="fog"] .timer-track i { background:linear-gradient(90deg,#777c88,#c7ccd4); }
.rpg-hud h2,.rpg-hud h3 { margin: 0 0 10px; color: var(--rpg-accent); }
.rpg-hud h2 { display:flex; justify-content:space-between; align-items:center; }
.rpg-hud section { border:1px solid var(--rpg-border); border-radius:10px; padding:12px; margin:10px 0; }
.rpg-hud .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:8px; }
.rpg-hud .muted { opacity:.72; }
.rpg-hud .bar { height:7px; background:#343434; border-radius:6px; overflow:hidden; margin-top:5px; }
.rpg-hud .bar i { display:block; height:100%; background:#cf4d4d; }
.rpg-hud button,.rpg-hud input { font:inherit; }
.rpg-hud button { border:1px solid #777; border-radius:6px; color:inherit; background:#303030; padding:5px 9px; cursor:pointer; }
.rpg-hud input:not([type="checkbox"]),.rpg-hud textarea,.rpg-hud select { box-sizing:border-box; width:100%; color:inherit; background:#111; border:1px solid #555; border-radius:5px; padding:7px; }
.rpg-hud .rpg-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(155px,1fr)); gap:9px; align-items:end; }
.rpg-hud .rpg-field { display:flex; flex-direction:column; align-items:stretch; gap:4px; margin:7px 0; }
.rpg-hud .rpg-list-field { margin:10px 0; }
.rpg-hud .rpg-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.rpg-hud ul { margin:5px 0 0; padding-left:20px; }
.rpg-hud label { display:flex; align-items:center; gap:7px; }
.rpg-hud .rpg-pill { display:inline-block; border:1px solid #777; border-radius:12px; padding:1px 7px; margin:2px; font-size:.9em; }
.rpg-hud .timer-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 12px; align-items:center; padding:9px 0; border-bottom:1px solid #444; }
.rpg-hud .timer-row:last-child { border-bottom:0; }
.rpg-hud .timer-actions { display:flex; flex-wrap:wrap; align-items:center; gap:4px; }
.rpg-hud .timer-meta { display:flex; flex-wrap:wrap; gap:5px; align-items:center; }
.rpg-hud .timer-track { grid-column:1/-1; height:5px; background:#343434; border-radius:5px; overflow:hidden; }
.rpg-hud .timer-track i { display:block; height:100%; background:var(--rpg-accent); }
.rpg-hud .bond-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px 12px; align-items:center; padding:8px 0; border-bottom:1px solid #444; }
.rpg-hud .bond-row:last-child { border-bottom:0; }
.rpg-hud .bond-main { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:4px 8px; align-items:center; }
.rpg-hud .bond-main .timer-track { grid-column:1/-1; width:100%; }
.rpg-hud .status-actions { display:flex; flex-wrap:wrap; align-items:center; gap:5px; margin-top:8px; }
.rpg-hud .status-add { display:flex; gap:6px; align-items:center; flex:1 1 220px; }
.rpg-hud .status-add input { min-width:0; }
.rpg-hud .meter-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 10px; align-items:center; padding:5px 0; }
.rpg-hud .meter-row .bar { grid-column:1/-1; }
.rpg-hud.compact { padding:9px; font-size:13px; }
.rpg-hud.compact section { padding:8px; margin:7px 0; }
.rpg-hud.compact .timer-row { padding:5px 0; }
`;

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
function bar(label, current, maximum) {
  const curr = Number.parseFloat(current), max = Number.parseFloat(maximum);
  const percent = Number.isFinite(curr) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(100, curr / max * 100)) : 0;
  return `<div><span>${escapeHtml(label)}: ${escapeHtml(current)}/${escapeHtml(maximum)}</span><div class="bar"><i style="width:${percent}%"></i></div></div>`;
}
function listBlock(title, values) {
  return `<section><h3>${escapeHtml(title)}</h3>${values?.length ? `<ul>${values.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : '<span class="muted">None</span>'}</section>`;
}
function timerInfo(timer, worldTime) {
  const value = String(timer.value ?? '').trim();
  const charges = value.match(/^(\d+)\s*\/\s*(\d+)\s*(x|×|uses?|charges?)?$/i);
  if (charges) {
    const current = Number(charges[1]), total = Number(charges[2]);
    return { mode: 'charges', current, total, suffix: charges[3] || '', label: `${current}/${total}${charges[3] ? ` ${charges[3]}` : ''}`, pct: total > 0 ? Math.max(0, Math.min(100, current / total * 100)) : 0 };
  }
  const fraction = value.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) return { mode: 'turns', current: Number(fraction[1]), total: Number(fraction[2]), label: `${fraction[1]}/${fraction[2]} turns`, pct: Number(fraction[2]) > 0 ? Math.max(0, Math.min(100, Number(fraction[1]) / Number(fraction[2]) * 100)) : 0 };
  const number = value.match(/^(\d+)\s*(turns?|rounds?)?$/i);
  if (number) return { mode: 'turns', current: Number(number[1]), label: `${number[1]} ${number[2] || 'turns'}`, pct: null };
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
      return { label: days ? `${days}d ${hours}h remaining` : hours ? `${hours}h ${minutes}m remaining` : `${minutes}m remaining` };
    }
  }
  return { label: value || 'No value' };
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
  const destroyNotes = setupNotes(ctx);
  const destroyLore = setupLore(ctx);
  const destroyLog = setupLog(ctx);
  const tab = ctx.ui.registerDrawerTab({ id: 'rpg-hud', title: 'RPG HUD', shortName: 'RPG HUD', description: 'View RPG state from this chat', keywords: ['stats', 'party', 'inventory', 'quests'], headerTitle: 'RPG HUD' });
  const removeStyle = ctx.dom.addStyle(STYLE);
  const root = document.createElement('main');
  root.className = 'rpg-hud';
  tab.root.replaceChildren(root);
  let state = null;
  let rawBlock = null;
  let diagnostics = [];
  let error = '';
  let autoInject = false;
  let theme = 'classic';
  let compact = false;
  let showFloatWidget = false;
  let floatWidget = null;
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
    return `<section><h3>HUD preferences</h3><div class="rpg-grid"><label class="rpg-field"><span>Visual style</span><select data-hud-theme><option value="classic" ${theme === 'classic' ? 'selected' : ''}>Classic</option><option value="forest" ${theme === 'forest' ? 'selected' : ''}>Forest</option><option value="arcane" ${theme === 'arcane' ? 'selected' : ''}>Arcane</option><option value="slate" ${theme === 'slate' ? 'selected' : ''}>Slate</option><option value="sao" ${theme === 'sao' ? 'selected' : ''}>SAO</option><option value="system" ${theme === 'system' ? 'selected' : ''}>System</option><option value="fog" ${theme === 'fog' ? 'selected' : ''}>Gray Fog</option></select></label><label><input type="checkbox" data-compact ${compact ? 'checked' : ''}> Compact layout</label></div><label><input type="checkbox" data-float-widget ${showFloatWidget ? 'checked' : ''}> Show floating status widget</label><label><input type="checkbox" data-inject ${autoInject ? 'checked' : ''}> Add RPG state to generation prompt</label><p class="muted">Preferences are saved to your Lumiverse user storage. State is read from the latest assistant message containing &lt;rpg_state&gt;.</p><div class="rpg-actions"><button type="button" data-export-settings>Export settings</button><button type="button" data-import-settings>Import settings</button><button type="button" data-reset-settings>Reset preferences</button></div><label class="rpg-field"><span>Transfer code</span><textarea data-settings-code rows="3" spellcheck="false" placeholder="Paste an RPGHUD-1 transfer code here"></textarea></label>${blockedBonds.length ? `<details><summary>Ignored historical bonds (${blockedBonds.length})</summary><ul>${blockedBonds.map((name, index) => `<li>${escapeHtml(name)} <button type="button" data-unblock-bond="${index}" ${!state?.chatId ? 'disabled' : ''}>Unblock</button></li>`).join('')}</ul></details>` : ''}</section>`;
  }

  function updateFloatWidget() {
    if (!showFloatWidget) { floatWidget?.setVisible(false); return; }
    if (!floatWidget) {
      try {
        floatWidget = ctx.ui.createFloatWidget({ width: 250, height: 118, initialPosition: { x: 24, y: 96 }, snapToEdge: true, tooltip: 'RPG HUD status', chromeless: true });
      } catch {
        showFloatWidget = false;
        notice = 'The floating widget needs the ui_panels permission.';
        ctx.sendToBackend({ type: 'set_preferences', showFloatWidget: false });
        return;
      }
    }
      const accent = { classic: '#d9b85f', forest: '#80cbc4', arcane: '#ce93d8', slate: '#90caf9', sao: '#4fc3f7', system: '#00e5ff', fog: '#c7ccd4' }[theme];
    const current = state ? `<strong>${escapeHtml(state.name || 'Player')}</strong><div>HP ${escapeHtml(state.hp_curr)}/${escapeHtml(state.hp_max)} · MP ${escapeHtml(state.mp_curr)}/${escapeHtml(state.mp_max)}</div><small>${escapeHtml(state.location || 'Unknown')} · ${escapeHtml(state.world_time?.month)} ${escapeHtml(state.world_time?.day)} ${escapeHtml(state.world_time?.clock)}</small>` : '<span>No RPG state loaded</span>';
    floatWidget.root.innerHTML = `<div style="box-sizing:border-box;height:100%;padding:11px;border:1px solid ${accent};border-radius:11px;background:#171717ed;color:#eee;font:13px/1.55 system-ui,sans-serif;overflow:hidden"><div style="color:${accent};font-weight:700;margin-bottom:4px">RPG STATUS</div>${current}</div>`;
    floatWidget.setSize(250, 118);
    floatWidget.setVisible(true);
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

  function render() {
    root.dataset.theme = theme;
    root.classList.toggle('compact', compact);
    updateFloatWidget();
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
    if (!state) {
      root.innerHTML = `<h2>RPG HUD <button type="button" data-scan>Scan chat</button></h2><p>${escapeHtml(error || 'No RPG state found in the latest assistant messages.')}</p>${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ''}${settingsControls()}`;
      bindControls();
      return;
    }
    const player = { ...state, stats: state.stats };
    const time = state.world_time || {};
    const weekdayIssue = weekdayMismatch(time);
    const weekdayWarning = weekdayIssue ? `<section><strong>Check the weekday</strong><p class="muted">The block says ${escapeHtml(weekdayIssue.written)}, but ${escapeHtml(weekdayIssue.month)} ${escapeHtml(weekdayIssue.day)}, ${escapeHtml(weekdayIssue.year)} falls on ${escapeHtml(weekdayIssue.correct)} in the calendar.</p><button type="button" data-fix-weekday ${weekdayPending ? 'disabled' : ''}>${weekdayPending ? 'Correcting…' : `Correct to ${escapeHtml(weekdayIssue.correct)}`}</button></section>` : '';
    const diagnosticsHtml = diagnostics.length ? `<section><h3>Pipe diagnostics (${diagnostics.length})</h3><ul>${diagnostics.map((item) => `<li><strong>Line ${item.line}, character ${item.char + 1}</strong>: ${escapeHtml(item.message)}<pre style="overflow:auto;padding:7px;background:#111"><code>${escapeHtml(item.snippet)}\n${' '.repeat(Math.min(160, item.char))}^</code></pre></li>`).join('')}</ul><button type="button" data-open-diagnostics>Open raw editor</button></section>` : '';
    const composerReady = Boolean(typeof ctx.composer?.getState === 'function' && typeof ctx.composer?.insertText === 'function' && Number(ctx.host?.capabilities?.['composer-v1']) >= 1 && ctx.composer.getState().mounted);
    const stateActionConfirm = confirmAction === 'remind' ? `<section><h3>Update the latest assistant reply?</h3><p>This replaces its RPG state block, or appends one if it has none.</p><div class="rpg-actions"><button type="button" data-confirm-remind ${savePending ? 'disabled' : ''}>Update reply</button><button type="button" data-cancel-state-action>Cancel</button></div></section>` : confirmAction === 'reset' ? `<section><h3>Reset RPG state?</h3><p>This replaces the latest RPG block with the default empty state.</p><div class="rpg-actions"><button type="button" data-confirm-reset ${savePending ? 'disabled' : ''}>Reset state</button><button type="button" data-cancel-state-action>Cancel</button></div></section>` : '';
    root.innerHTML = `<h2>RPG HUD <span><button type="button" data-edit>Edit</button> <button type="button" data-scan>Refresh</button></span></h2>${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ''}${stateActionConfirm}<section><h3>State tools</h3><div class="rpg-actions"><button type="button" data-insert-state ${!composerReady ? 'disabled' : ''}>Insert state into composer</button><button type="button" data-remind-state ${savePending ? 'disabled' : ''}>Update latest reply</button><button type="button" data-reset-state ${savePending ? 'disabled' : ''}>Reset state</button></div><p class="muted">${composerReady ? 'The current block will be appended to your message draft.' : 'The Lumiverse chat composer is not available in this view.'}</p></section>${diagnosticsHtml}${weekdayWarning}${listChangeHtml()}${historyCleanupHtml()}
      <section><div class="grid"><div><strong>${escapeHtml(state.name || 'Player')}</strong><div class="muted">${escapeHtml(state.location || 'Unknown')}</div></div><div><strong>${escapeHtml(time.month)} ${escapeHtml(time.day)} ${escapeHtml(time.year)}</strong><div class="muted">${escapeHtml(time.clock)} · ${escapeHtml(time.weather || 'Unknown')}</div></div></div>
      <div class="grid">${bar('HP', player.hp_curr, player.hp_max)}${bar('MP', player.mp_curr, player.mp_max)}</div>
      <p>${Object.entries(player.stats || {}).map(([key, value]) => `${escapeHtml(key.toUpperCase())} ${escapeHtml(value)}`).join(' · ')}</p>
      <p class="muted">${state.combat?.active ? `Combat · Round ${escapeHtml(state.combat.round)}` : 'Out of combat'}${state.dankcoin ? ` · Coin ${escapeHtml(state.dankcoin)}` : ''}</p>${entityControls(player, 'player', savePending)}<div class="rpg-actions"><button type="button" data-advance-time="60" ${savePending ? 'disabled' : ''}>Advance 1 hour</button><button type="button" data-advance-time="1440" ${savePending ? 'disabled' : ''}>Advance 1 day</button></div></section>
      ${state.vehicle?.active ? interactiveEntityCard(state.vehicle, 'vehicle', savePending) : ''}
      ${listBlock('Inventory', state.inventory)}${listBlock('Skills', state.skills)}${listBlock('Passives', state.passives)}${listBlock('Masteries', state.masteries)}${listBlock('Quests', state.quests)}${listBlock('Environment', state.env_effects)}
      <section><h3>Bonds</h3>${state.bonds?.length ? `<div>${state.bonds.map((bond, index) => ({ bond, index })).sort((a, b) => Number(b.bond.bond) - Number(a.bond.bond)).map(({ bond, index }) => {
        const value = Number(bond.bond) || 0, linked = [...(state.party || []), ...(state.npcs || [])].some((entity) => normalizeBondName(entity.name) === normalizeBondName(bond.name));
        const previous = bond.prev === null || bond.prev === undefined || bond.prev === value ? '' : ` · ${value > bond.prev ? '↑' : '↓'} from ${escapeHtml(bond.prev)}`;
        return `<div class="bond-row"><div class="bond-main"><strong>${escapeHtml(bond.name)}</strong><span>${value >= 101 ? '∞' : escapeHtml(value)}${previous}</span><span class="muted">${linked ? 'In scene' : 'Away'}</span><div class="timer-track"><i style="width:${Math.max(0, Math.min(100, value))}%"></i></div></div><div class="timer-actions"><button type="button" data-bond-adjust="${index}" data-delta="-1" ${savePending || value <= 0 ? 'disabled' : ''}>−1</button><button type="button" data-bond-adjust="${index}" data-delta="1" ${savePending || value >= 101 ? 'disabled' : ''}>+1</button></div></div>`;
      }).join('')}</div>` : '<span class="muted">None recorded</span>'}</section>
      ${entityGroup('Party', 'party', state.party, savePending)}
      ${entityGroup('Enemies', 'enemies', state.enemies, savePending)}
      ${entityGroup('NPCs', 'npcs', state.npcs, savePending)}
      <section><h3>Timers <button type="button" data-advance-turn ${savePending || !(state.timers || []).some((timer) => timerInfo(timer, time).mode === 'turns' && timerInfo(timer, time).current > 0) ? 'disabled' : ''}>Advance turn</button></h3>${state.timers?.length ? state.timers.map((timer, index) => {
        const info = timerInfo(timer, time);
        const controls = info.mode === 'charges' ? `<button type="button" data-timer-adjust="${index}" data-delta="-1" ${savePending || info.current <= 0 ? 'disabled' : ''}>Spend</button><button type="button" data-timer-adjust="${index}" data-delta="1" ${savePending || info.current >= info.total ? 'disabled' : ''}>Restore</button>` : info.mode === 'turns' ? `<button type="button" data-timer-adjust="${index}" data-delta="-1" ${savePending || info.current <= 0 ? 'disabled' : ''}>−1</button><button type="button" data-timer-adjust="${index}" data-delta="1" ${savePending ? 'disabled' : ''}>+1</button>` : '';
        const actions = `<div class="timer-actions">${controls}<button type="button" data-timer-remove="${index}" ${savePending ? 'disabled' : ''}>Remove</button></div>`;
        return `<div class="timer-row"><div><strong>${escapeHtml(timer.owner ? `${timer.owner}/` : '')}${escapeHtml(timer.name)}</strong><div class="timer-meta"><span>${escapeHtml(info.label)}</span><span class="rpg-pill">${escapeHtml(timer.kind || 'CD')}</span>${timer.kept ? '<span class="muted">carried forward</span>' : ''}${timer.repaired ? '<span class="muted">auto-ticked</span>' : ''}</div></div>${actions}${info.pct !== undefined ? `<div class="timer-track"><i style="width:${info.pct}%"></i></div>` : ''}</div>`;
      }).join('') : '<span class="muted">None</span>'}<div class="status-actions"><label class="status-add"><input type="text" data-new-timer placeholder="Name:Value:KIND or Owner/Name:Value:KIND" ${savePending ? 'disabled' : ''}><button type="button" data-timer-add ${savePending ? 'disabled' : ''}>Add timer</button></label></div></section>
      ${settingsControls()}`;
    bindControls();
    bindHistoryCleanup();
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
    root.querySelector('[data-float-widget]')?.addEventListener('change', (event) => {
      showFloatWidget = event.currentTarget.checked;
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, showFloatWidget });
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
        theme = imported.theme; compact = imported.compact; autoInject = imported.autoInject; showFloatWidget = Boolean(imported.showFloatWidget);
        notice = 'Settings imported and saved.';
        render();
        ctx.sendToBackend({ type: 'set_preferences', theme, compact, autoInject, showFloatWidget });
      } catch {
        notice = 'That transfer code is invalid or uses an unsupported version.';
        render();
      }
    });
    root.querySelector('[data-reset-settings]')?.addEventListener('click', () => {
      theme = 'classic'; compact = false; autoInject = false; showFloatWidget = false;
      notice = 'HUD preferences reset to defaults.';
      render();
      ctx.sendToBackend({ type: 'set_preferences', theme, compact, autoInject, showFloatWidget });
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
    if (payload?.type === 'state') { state = payload.state ? { ...payload.state, chatId: payload.chatId, messageId: payload.messageId } : null; rawBlock = payload.rawBlock || null; diagnostics = payload.diagnostics || []; listChanges = payload.changes || []; changeKey = payload.changeKey || null; error = payload.found ? '' : 'No RPG state block found in this chat.'; editing = false; rawEditing = false; rawDraft = ''; editSnapshot = null; pendingManualChanges = null; savePending = false; weekdayPending = false; restoringDescription = null; confirmAction = null; notice = ''; render(); }
    if (payload?.type === 'settings') { autoInject = Boolean(payload.settings?.autoInject); theme = ['classic', 'forest', 'arcane', 'slate', 'sao', 'system', 'fog'].includes(payload.settings?.theme) ? payload.settings.theme : 'classic'; compact = Boolean(payload.settings?.compact); showFloatWidget = Boolean(payload.settings?.showFloatWidget); if (Array.isArray(payload.blockedBonds)) blockedBonds = payload.blockedBonds; render(); }
    if (payload?.type === 'saved') { editing = false; rawEditing = false; rawDraft = ''; editSnapshot = null; savePending = false; notice = 'State saved to the latest assistant message.'; render(); }
    if (payload?.type === 'history_cleanup_available') { pendingCleanup = { chatId: payload.chatId, bonds: payload.bonds || [], timers: payload.timers || [] }; confirmCleanup = false; cleanupPending = false; render(); }
    if (payload?.type === 'history_scrubbed') { pendingCleanup = null; confirmCleanup = false; cleanupPending = false; notice = `Cleaned ${payload.changed || 0} earlier message(s) and swipe(s).`; render(); }
    if (payload?.type === 'weekday_fixed') { weekdayPending = false; notice = 'Corrected the weekday in the latest RPG block.'; render(); }
    if (payload?.type === 'description_restored') { restoringDescription = null; notice = 'Restored the description in the latest RPG block.'; render(); }
    if (payload?.type === 'bond_unblocked') { notice = `${payload.name} is no longer ignored in the history bond ledger.`; render(); }
    if (payload?.type === 'state_reminded') { savePending = false; confirmAction = null; notice = 'The latest assistant reply now contains the current RPG state.'; render(); }
    if (payload?.type === 'error') { savePending = false; cleanupPending = false; weekdayPending = false; restoringDescription = null; error = payload.message || 'The chat could not be scanned.'; notice = error; render(); }
  });
  const unsubActivate = tab.onActivate(() => ctx.sendToBackend({ type: 'scan' }));
  const unsubEvents = ['MESSAGE_SENT', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'SWIPE_EDITED', 'CHAT_CHANGED', 'CHAT_SWITCHED']
    .map((name) => ctx.events.on(name, (payload) => ctx.sendToBackend({ type: 'scan', chatId: payload?.chatId })))
    .filter((unsubscribe) => typeof unsubscribe === 'function');
  render();
  ctx.sendToBackend({ type: 'scan' });
  return () => { unsubBackend(); unsubActivate(); for (const unsubscribe of unsubEvents) unsubscribe(); floatWidget?.destroy(); destroyLog(); destroyLore(); destroyNotes(); tab.destroy(); removeStyle(); };
}

