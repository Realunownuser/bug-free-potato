const PIPE_FIELD = /\|([^|:]+):\s*([^|]*?)(?=\||$)/g;
const RPG_BLOCK = /<rpg_state\b[^>]*>([\s\S]*?)<\/rpg_state>/i;
const TIMER_KINDS = ['CD', 'BUFF', 'DEBUFF', 'EVENT', 'DOOM'];

const stripFences = (text) => text.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();

export function latestRpgBlock(messages) {
  if (!Array.isArray(messages)) return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (!message || message.role === 'user' || message.is_user) continue;
    const content = String(message.content ?? message.mes ?? '');
    const match = content.match(RPG_BLOCK);
    if (match) return { block: stripFences(match[1]), message, index: i, truncated: false };
    // The closing tag can be missing if generation was cut off mid-block (hit a token
    // limit, was interrupted, etc). Fall back to "everything after the opening tag" so a
    // truncated block is still read, rather than silently treated as no block at all.
    if (!/<\/rpg_state>/i.test(content)) {
      const openMatch = content.match(/<rpg_state\b[^>]*>([\s\S]*)$/i);
      if (openMatch) return { block: stripFences(openMatch[1]), message, index: i, truncated: true };
    }
  }
  return null;
}

/**
 * Diagnostic fallback for when no RPG block was found at all: describes the latest
 * non-user message so a "not found" result can say why, instead of just "not found".
 */
export function describeLatestMessage(messages) {
  if (!Array.isArray(messages) || !messages.length) return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (!message || message.role === 'user' || message.is_user) continue;
    const content = String(message.content ?? message.mes ?? '');
    return {
      messageId: message.id ?? null,
      index: i,
      length: content.length,
      mentionsTag: /rpg_state/i.test(content),
      hasOpenTag: /<rpg_state\b/i.test(content),
      hasCloseTag: /<\/rpg_state>/i.test(content),
      tail: content.slice(-220),
    };
  }
  return null;
}

export function diagnoseRpgBlock(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const diagnostics = [];
  let playerSection = false;
  const add = (line, char, message) => diagnostics.push({ line: line + 1, char: Math.max(0, char), message, snippet: lines[line] || '' });
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const header = line.match(/^\s*\[\s*([^\]]+)\s*\]/);
    if (header && /^player$/i.test(header[1])) playerSection = true;
    if (/^\s*\(OOC:/i.test(line)) continue;
    if (!line.includes('|')) continue;
    const pipes = [...line.matchAll(/\|/g)].map((match) => match.index ?? 0);
    const stray = pipes.find((position) => {
      const left = line.slice(0, position).trimEnd().slice(-1), right = line.slice(position + 1).trimStart()[0];
      return position > 0 && position < line.length - 1 && left && right && left !== '|' && right !== '|';
    });
    if (stray !== undefined) { add(index, stray, 'A pipe appears inside field text; use a safe pipe character or remove the stray delimiter.'); continue; }
    if (pipes.length % 2) {
      const triple = line.indexOf('|||');
      add(index, triple >= 0 ? triple + 1 : pipes[pipes.length - 1], 'Unmatched or stray pipe; this can truncate fields after it.');
      continue;
    }
    if (!/\|\s*[A-Za-z][A-Za-z0-9_ ]*\s*:/.test(line)) add(index, 0, 'Pipe line has no recognizable Field:Value entry.');
    const seen = new Set();
    for (const field of line.matchAll(/\|\s*([A-Za-z][A-Za-z0-9_ ]*)\s*:/g)) {
      const name = field[1].trim().toLowerCase();
      if (seen.has(name)) add(index, field.index ?? 0, `Field "${field[1].trim()}" appears more than once on this line.`);
      seen.add(name);
    }
  }
  if (!playerSection) add(0, 0, 'Missing [Player] section; the HUD cannot identify the main character block.');
  return diagnostics.slice(0, 30);
}

function freshState() {
  return {
    name: '{{user}}', hp_curr: 0, hp_max: 100, mp_curr: 0, mp_max: 100,
    meters: [], stats: { atk: 0, matk: 0, def: 0, satk: 0, sdef: 0 },
    inventory: ['???'], skills: ['???'], passives: ['???'], masteries: [],
    quests: [], env_effects: [], status_effects: [], dankcoin: 0,
    location: 'Unknown', world_time: { month: 'Jan', day: 1, year: '2055', year_explicit: false, clock: '12:00', weather: 'Unknown' },
    combat: { active: false, round: 1 }, vehicle: null,
    party: [], enemies: [], npcs: [], bonds: [], timers: [],
  };
}
export function defaultRpgState() { return freshState(); }

function fields(line) {
  const result = {};
  for (const match of line.matchAll(PIPE_FIELD)) result[match[1].trim().toLowerCase()] = match[2].trim();
  return result;
}
function sanitizeBrokenPipeLine(line) {
  let out = '';
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] !== '|') { out += line[i]; continue; }
    const rest = line.slice(i + 1);
    if (/^\s*[A-Za-z][A-Za-z0-9_ ]*\s*:/.test(rest) || /^\s*(\||$|>|\[)/.test(rest)) out += '|';
    else out += '｜';
  }
  return out;
}
const list = (value) => value ? value.split(';').map((part) => part.trim()).filter(Boolean) : [];
export function normalizeBondName(name) {
  return String(name ?? '').replace(/[([{].*$/, ' ').replace(/\s*[-–—:：]\s.*$/, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function parseBondValue(value) {
  const clean = String(value ?? '').trim().replace(/\/100$/i, '');
  if (/^(∞|infinity|inf)$/i.test(clean)) return 101;
  const n = Number(clean);
  return Number.isFinite(n) ? n : 0;
}
function upsertBond(list, name, bond) {
  const key = normalizeBondName(name);
  if (!key) return;
  const displayName = String(name).replace(/[([{].*$/, ' ').replace(/\s*[-–—:：]\s.*$/, ' ').replace(/\s+/g, ' ').trim() || String(name).trim();
  const existing = list.find((item) => normalizeBondName(item.name) === key);
  if (existing) { existing.name = displayName; existing.bond = bond; }
  else list.push({ name: displayName, bond });
}
export function parseBondLedger(value) {
  const result = [];
  for (const row of list(value)) {
    const colon = row.lastIndexOf(':');
    if (colon < 1) continue;
    upsertBond(result, row.slice(0, colon).trim(), parseBondValue(row.slice(colon + 1)));
  }
  return result;
}
export function parseTimers(value) {
  const timers = [];
  for (const row of list(value)) {
    const colon = row.indexOf(':');
    const head = (colon < 0 ? row : row.slice(0, colon)).trim();
    let rest = colon < 0 ? '' : row.slice(colon + 1).trim();
    let kind = 'CD';
    const lastColon = rest.lastIndexOf(':');
    const suffix = lastColon < 0 ? rest.toUpperCase() : rest.slice(lastColon + 1).trim().toUpperCase();
    if (TIMER_KINDS.includes(suffix)) {
      kind = suffix;
      rest = lastColon < 0 ? '' : rest.slice(0, lastColon).trim();
    }
    const slash = head.indexOf('/');
    const owner = slash < 0 ? '' : head.slice(0, slash).trim();
    const name = (slash < 0 ? head : head.slice(slash + 1)).trim();
    if (name) timers.push({ owner, name, value: rest, kind });
  }
  return timers;
}
export function timerKey(timer) {
  return `${String(timer?.owner || '').trim().toLowerCase()}|${String(timer?.name || '').trim().toLowerCase()}`;
}
export function formatTimers(timers) {
  return (timers ?? []).filter((timer) => timer?.name).map((timer) => {
    const clean = (text) => String(text ?? '').replace(/[|;]/g, ',').replace(/[\r\n]/g, ' ');
    const name = `${timer.owner ? `${clean(timer.owner)}/` : ''}${clean(timer.name)}`;
    return `${name}:${clean(timer.value)}:${TIMER_KINDS.includes(String(timer.kind).toUpperCase()) ? String(timer.kind).toUpperCase() : 'CD'}`;
  }).join(';');
}
function timerDone(timer, worldTime) {
  const kind = String(timer?.kind || 'CD').toUpperCase();
  if (!['EVENT', 'DOOM'].includes(kind)) return true;
  const value = String(timer?.value ?? '').trim();
  const turns = value.match(/^(-?\d+)(?:\s*\/\s*\d+)?(?:\s*(?:x|×|uses?|charges?))?$/i);
  if (turns) return Number(turns[1]) <= 0;
  const deadline = value.match(/^(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s*,?\s+)?([a-z]{3,9})\s+(\d{1,2})(?:\s+(\d{1,4}))?(?:\s*,\s*(\d{1,2}:\d{2}))?$/i);
  const clockOnly = value.match(/^(\d{1,2}):(\d{2})$/);
  const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const toMinutes = (month, day, clock, year) => {
    const mi = months.indexOf(String(month).slice(0, 3).toLowerCase());
    if (mi < 0) return null;
    const [hour = '0', minute = '0'] = String(clock || '00:00').split(':');
    return (Number(year) * 365 + months.slice(0, mi).reduce((sum, m, i) => sum + [31,28,31,30,31,30,31,31,30,31,30,31][i], 0) + Number(day) - 1) * 1440 + Number(hour) * 60 + Number(minute);
  };
  const now = toMinutes(worldTime?.month || 'Jan', worldTime?.day || 1, worldTime?.clock || '12:00', worldTime?.year || 2055);
  if (deadline) {
    const then = toMinutes(deadline[1], deadline[2], deadline[4], deadline[3] || worldTime?.year || 2055);
    return then !== null && now !== null && then <= now;
  }
  if (clockOnly) return false; // a clock-only deadline resolves to its next future occurrence
  return false;
}
function mergeTimers(previous, current, persistentHistory) {
  const previousTimers = previous?.timers ?? [];
  const previousByKey = new Map(previousTimers.map((timer) => [timerKey(timer), timer]));
  const prevRound = previous?.combat?.active ? Number(previous.combat.round) || 0 : 0;
  const nextRound = current?.combat?.active ? Number(current.combat.round) || 0 : 0;
  const roundAdvanced = nextRound > prevRound;
  const merged = (current.timers ?? []).map((timer) => {
    const old = previousByKey.get(timerKey(timer));
    const next = { ...timer, prev: old?.value ?? null };
    const same = old && String(old.value) === String(timer.value);
    const turns = String(timer.value ?? '').match(/^(\d+)\s*\/\s*(\d+)$/);
    if (roundAdvanced && same && turns && Number(turns[1]) > 0) {
      next.value = `${Number(turns[1]) - 1}/${turns[2]}`;
      next.repaired = true;
    }
    return next;
  });
  const seen = new Set(merged.map(timerKey));
  for (const timer of persistentHistory ?? []) {
    if (!timer?.name || !['EVENT', 'DOOM'].includes(String(timer.kind).toUpperCase())) continue;
    const key = timerKey(timer);
    if (seen.has(key) || timerDone(timer, current.world_time)) continue;
    merged.push({ ...timer, prev: null, kept: true });
    seen.add(key);
  }
  current.timers = merged;
}
function pair(value) {
  if (value.includes('???')) return ['???', '???'];
  const slash = value.indexOf('/');
  return slash < 0 ? [value, value] : [value.slice(0, slash).trim(), value.slice(slash + 1).trim()];
}
function meterList(value) {
  return list(value).map((item) => {
    const colon = item.indexOf(':');
    if (colon < 0) return { name: item, curr: 0, max: 0 };
    const [curr, max] = pair(item.slice(colon + 1));
    return { name: item.slice(0, colon).trim(), curr, max };
  });
}

/** Parse the established RPG pipe format without consulting host state. */
export function parseRpgState(text) {
  const state = freshState();
  let mode = 'Global';
  let current = state;

  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    const line = sanitizeBrokenPipeLine(rawLine).trim();
    if (!line) continue;
    const header = line.match(/^\[(.*?)\]/);
    if (header) {
      const label = header[1].toLowerCase();
      mode = label.includes('player') ? 'Player' : label.includes('party') ? 'Party' : label.includes('enem') ? 'Enemies' : label.includes('npc') ? 'NPCs' : 'Global';
      if (mode === 'Player') current = state;
      continue;
    }
    const isVehicle = line.startsWith('>');
    if (isVehicle && !current.vehicle) {
      current.vehicle = { active: true, type: 'mecha', name: 'Vehicle', hp_curr: 0, hp_max: 0, mp_curr: 0, mp_max: 0, en_curr: 0, en_max: 0, stats: {}, meters: [], inventory: [], skills: [], passives: [], masteries: [], status_effects: [] };
    }
    const data = fields(line);
    if (!Object.keys(data).length) continue;

    if (isVehicle) current.vehicle.active = true;
    else if (data.name && ['Party', 'Enemies', 'NPCs'].includes(mode)) {
      current = { name: data.name, stats: {}, inventory: [], meters: [], skills: [], passives: [], masteries: [], status_effects: [] };
      state[mode === 'Party' ? 'party' : mode === 'Enemies' ? 'enemies' : 'npcs'].push(current);
    } else if (data.name && mode === 'Player') current.name = data.name;
    const target = isVehicle ? current.vehicle : current;

    if (data.loc !== undefined) state.location = data.loc;
    if (data.time !== undefined) {
      const parts = data.time.split(',').map((part) => part.trim());
      let date = parts.shift() || '';
      let clock = parts.pop() || '12:00';
      let weekday = state.world_time.weekday;
      if (parts.length && /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?$/i.test(date)) {
        weekday = date.replace(/[.,]/g, '');
        date = parts.shift() || '';
      }
      const tokens = date.trim().split(/\s+/);
      if (/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?$/i.test(tokens[0] || '')) weekday = tokens.shift().replace(/[.,]/g, '');
      const [month = 'Jan', day = '1', year = state.world_time.year] = tokens;
      const yearExplicit = /^\d{1,4}$/.test(year) && tokens.length >= 3;
      state.world_time = { ...state.world_time, ...(weekday ? { weekday } : {}), month, day: Number.parseInt(day, 10) || 1, year: yearExplicit ? year : state.world_time.year, year_explicit: yearExplicit, clock: clock.trim() || '12:00' };
    }
    if (data.weather !== undefined) state.world_time.weather = data.weather || 'Unknown';
    if (data.combat !== undefined) {
      state.combat.active = !/off/i.test(data.combat);
      state.combat.round = state.combat.active ? (Number.parseInt(data.combat.replace(/\D/g, ''), 10) || 1) : 1;
    }
    if (data.hp !== undefined) [target.hp_curr, target.hp_max] = pair(data.hp);
    if (data.mp !== undefined || data.en !== undefined) {
      const [curr, max] = pair(data.en ?? data.mp);
      if (isVehicle && ['car', 'ship'].includes(String(target.type).toLowerCase())) [target.en_curr, target.en_max] = [curr, max];
      else [target.mp_curr, target.mp_max] = [curr, max];
      if (isVehicle) [target.en_curr, target.en_max] = [curr, max];
    }
    if (data.coin !== undefined) target.dankcoin = Number.parseInt(data.coin, 10) || 0;
    if (data.bond !== undefined) target.bond = parseBondValue(data.bond);
    if (data.type && isVehicle) target.type = data.type.toLowerCase();
    for (const [key, prop] of [['inv', 'inventory'], ['skills', 'skills'], ['passives', 'passives'], ['masteries', 'masteries'], ['quests', 'quests'], ['env', 'env_effects'], ['status', 'status_effects']]) {
      if (data[key] !== undefined) (prop === 'quests' || prop === 'env_effects' ? state : target)[prop] = list(data[key]);
    }
    if (data.status !== undefined) {
      const status = list(data.status);
      const bondIndex = status.findIndex((item) => /^bond:/i.test(item));
      if (bondIndex >= 0) {
        target.bond = Number.parseInt(status[bondIndex].slice(status[bondIndex].indexOf(':') + 1), 10) || 0;
        status.splice(bondIndex, 1);
      }
      target.status_effects = status;
    }
    if (data.bonds !== undefined) state.bonds = parseBondLedger(data.bonds);
    if (data.timers !== undefined) state.timers = parseTimers(data.timers);
    if (data.stats !== undefined) {
      for (const stat of data.stats.split(',')) {
        const pos = stat.indexOf(':');
        if (pos > 0) target.stats[stat.slice(0, pos).trim().toLowerCase()] = stat.slice(pos + 1).trim();
      }
    }
    if (data.meters !== undefined) target.meters = meterList(data.meters);
  }
  for (const entity of [...state.party, ...state.npcs]) {
    if (entity.bond === undefined || !entity.name) continue;
    upsertBond(state.bonds, entity.name, parseBondValue(entity.bond));
  }
  return state;
}

/** Merge the new block with the bond ledger and persistent timer rules derived from its history. */
export function mergeHistoryState(state, messages, beforeIndex, blockedBondNames = []) {
  const historyBonds = [];
  let previousState = null;
  let inheritedYear = null;
  const limit = Math.max(0, Math.min(Number(beforeIndex) || 0, messages?.length || 0));
  for (let i = 0; i < limit; i += 1) {
    const found = latestRpgBlock([messages[i]]);
    if (!found) continue;
    previousState = parseRpgState(found.block);
    if (previousState.world_time.year_explicit) inheritedYear = previousState.world_time.year;
    else if (inheritedYear) previousState.world_time.year = inheritedYear;
    for (const bond of previousState.bonds ?? []) upsertBond(historyBonds, bond.name, bond.bond);
  }
  if (!state.world_time.year_explicit && inheritedYear) state.world_time.year = inheritedYear;
  const baseline = new Map(historyBonds.map((bond) => [normalizeBondName(bond.name), bond.bond]));
  for (const bond of state.bonds ?? []) upsertBond(historyBonds, bond.name, bond.bond);
  const blocked = new Set((blockedBondNames ?? []).map(normalizeBondName).filter(Boolean));
  state.bonds = historyBonds.filter((bond) => !blocked.has(normalizeBondName(bond.name))).map((bond) => ({
    ...bond,
    prev: baseline.has(normalizeBondName(bond.name)) ? baseline.get(normalizeBondName(bond.name)) : null,
  }));
  const persistent = (previousState?.timers ?? []).filter((timer) => ['EVENT', 'DOOM'].includes(String(timer.kind).toUpperCase()));
  mergeTimers(previousState, state, persistent);
  return state;
}

/** Report watched-list removals or substantial shortening between two blocks. */
export function diffWatchedLists(previous, current) {
  if (!previous || !current) return [];
  const watched = [['inventory', 'Item'], ['skills', 'Skill'], ['passives', 'Passive']];
  const owners = (state) => [
    { id: 'player', label: 'Player', entity: state },
    ...['party', 'npcs', 'enemies'].flatMap((group) => (state[group] ?? []).map((entity) => ({
      id: `${group}:${normalizeBondName(entity.name)}`, label: `${group === 'enemies' ? 'Enemy' : group === 'npcs' ? 'NPC' : 'Party'}: ${entity.name || 'Unknown'}`, entity,
    }))),
  ];
  const previousOwners = new Map(owners(previous).map((owner) => [owner.id, owner]));
  const changes = [];
  for (const currentOwner of owners(current)) {
    const previousOwner = previousOwners.get(currentOwner.id);
    if (!previousOwner) continue;
    for (const [key, label] of watched) {
      const oldItems = (previousOwner.entity[key] ?? []).map((item) => String(item).trim()).filter(Boolean);
      const newItems = (currentOwner.entity[key] ?? []).map((item) => String(item).trim()).filter(Boolean);
      const base = (value) => value.replace(/\[[^\]]*\]/g, '').replace(/[([{].*$/, '').replace(/\s*[,.;]\s+.*$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const descriptionParts = (value) => {
        const clean = String(value).replace(/\[[^\]]*\]/g, '').replace(/\s+([,.;])/g, '$1');
        let depth = 0;
        for (let i = 0; i < clean.length; i += 1) {
          const char = clean[i];
          if ('([{'.includes(char)) depth += 1;
          else if (')]}'.includes(char) && depth > 0) depth -= 1;
          else if (!depth && ([',', '.', ';'].includes(char) && clean[i + 1] === ' ' || ['—', '–', '-'].includes(char) && clean[i - 1] === ' ' && clean[i + 1] === ' ')) return { head: clean.slice(0, i).trim(), tail: clean.slice(i) };
        }
        return { head: clean.trim(), tail: '' };
      };
      const oldMap = new Map(oldItems.map((item) => [base(item), item]).filter(([name]) => name));
      const newMap = new Map(newItems.map((item) => [base(item), item]).filter(([name]) => name));
      const meaningfulLoss = (before, after) => {
        const clean = (value) => String(value).replace(/\[[^\]]*\]/g, '').replace(/:\s*\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?/g, '').trim();
        const countless = (value) => clean(value).toLowerCase()
          .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter|few|several|no)\b/g, '#')
          .replace(/\d+(?:[.,]\d+)?/g, '#')
          .replace(/(?:#\s*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s|days?|d|weeks?|wks?|turns?|rounds?|uses?|charges?|shots?|doses?|%|l|liters?|litres?|ml|kg|g|lbs?|oz|x)?\b\s*(?:and\s+)?)+/g, '# ')
          .replace(/\s+/g, ' ').trim();
        if (countless(before) === countless(after)) return false;
        const words = (value) => countless(value).split(/\s+/).filter(Boolean).map((word) => ({ raw: word, key: word.replace(/[.,;:!?]+$/, '').toLowerCase() }));
        const oldWords = words(before), newWords = words(after), remaining = newWords.map((word) => word.key);
        const removed = [];
        for (const word of oldWords) {
          const at = remaining.indexOf(word.key);
          if (at >= 0) remaining.splice(at, 1);
          else removed.push(word.raw);
        }
        const lostChars = removed.join(' ').length - remaining.join(' ').length;
        const numbersLost = removed.some((word) => word === '#');
        return numbersLost || lostChars >= 24 || lostChars >= countless(before).length * 0.15;
      };
      for (const [name, before] of oldMap) {
        const after = newMap.get(name);
        if (!after) {
          const replacement = [...newItems].find((item) => base(before).startsWith(base(item)) && base(item).length >= 3);
          if (replacement && meaningfulLoss(before, replacement)) changes.push({ kind: 'shortened', owner: currentOwner.label, ownerId: currentOwner.id, label, before, after: replacement });
        } else if (after !== before) {
          const oldParts = descriptionParts(before), newParts = descriptionParts(after);
          const restored = key !== 'masteries' && !newParts.tail && oldParts.tail.replace(/^[\s,.;–—-]+/, '').length >= 8
            ? `${newParts.head}${oldParts.tail}${(String(after).match(/\[[^\]]*\]/g) || []).join(' ') ? ` ${(String(after).match(/\[[^\]]*\]/g) || []).join(' ')}` : ''}`
            : null;
          if (restored) changes.push({ kind: 'description dropped', owner: currentOwner.label, ownerId: currentOwner.id, label, before, after, suggestion: restored });
          else if (after.length < before.length - 12 && meaningfulLoss(before, after)) changes.push({ kind: 'shortened', owner: currentOwner.label, ownerId: currentOwner.id, label, before, after });
        }
      }
    }
  }
  return changes;
}

/** Return a weekday mismatch when the RPG block supplies a complete calendar date. */
export function weekdayMismatch(worldTime) {
  const weekday = String(worldTime?.weekday ?? '').trim();
  const month = String(worldTime?.month ?? '').trim().slice(0, 3).toLowerCase();
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthIndex = months.indexOf(month);
  const day = Number(worldTime?.day);
  const year = Number(worldTime?.year);
  if (!weekday || monthIndex < 0 || !Number.isInteger(day) || !Number.isInteger(year) || year < 1 || day < 1) return null;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, monthIndex, day);
  if (date.getUTCMonth() !== monthIndex || date.getUTCDate() !== day) return null;
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const correct = names[date.getUTCDay()];
  const aliases = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const writtenIndex = aliases[weekday.toLowerCase().slice(0, 3)];
  return writtenIndex === undefined || writtenIndex === date.getUTCDay() ? null : { written: weekday, correct, month: worldTime.month, day, year };
}

export function advanceWorldTime(worldTime, minutes) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const match = String(worldTime?.clock || '').trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  const monthIndex = months.findIndex((month) => month.toLowerCase() === String(worldTime?.month || '').slice(0, 3).toLowerCase());
  const year = Number.parseInt(worldTime?.year, 10), day = Number.parseInt(worldTime?.day, 10);
  if (!match || monthIndex < 0 || !Number.isInteger(year) || !Number.isInteger(day)) return null;
  let hour = Number(match[1]);
  if (match[3]) hour = hour % 12 + (match[3].toLowerCase() === 'pm' ? 12 : 0);
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(hour, Number(match[2]) + Number(minutes), 0, 0);
  const clockHour = date.getUTCHours();
  const clock = match[3] ? `${String((clockHour % 12) || 12).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')} ${clockHour >= 12 ? 'PM' : 'AM'}` : `${String(clockHour).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
  const next = { ...worldTime, month: months[date.getUTCMonth()], day: date.getUTCDate(), year: String(date.getUTCFullYear()), clock };
  if (worldTime.weekday) next.weekday = weekdays[date.getUTCDay()];
  return next;
}

export function buildPipeString(state) {
  const safe = (value) => String(value ?? '').replace(/\|/g, '｜').replace(/[\r\n]/g, ' ');
  const joined = (values) => (values ?? []).map(safe).join(';');
  const stats = (values) => Object.entries(values ?? {}).map(([key, value]) => `${key.toUpperCase()}:${safe(value)}`).join(',');
  const meters = (values) => (values ?? []).map((meter) => `${safe(meter.name)}:${safe(meter.curr)}/${safe(meter.max)}`).join(';');
  const entityLines = (item, { player = false, bond = false } = {}) => {
    const coin = player || item.dankcoin !== undefined ? `||Coin:${safe(item.dankcoin ?? 0)}` : '';
    const bondField = bond && item.bond !== undefined ? `||Bond:${Number(item.bond) >= 101 ? '∞' : safe(item.bond)}` : '';
    const lines = [
      `|Name:${safe(item.name || 'Unknown')}||HP:${safe(item.hp_curr ?? 0)}/${safe(item.hp_max ?? 0)}||MP:${safe(item.mp_curr ?? 0)}/${safe(item.mp_max ?? 0)}${coin}${bondField}|`,
      `|Stats:${stats(item.stats)}|`,
      `|Meters:${meters(item.meters)}|`,
      `|INV:${joined(item.inventory)}||Skills:${joined(item.skills)}||Passives:${joined(item.passives)}||Masteries:${joined(item.masteries)}||Status:${joined(item.status_effects)}|`,
    ];
    if (item.vehicle?.active) {
      const vehicle = item.vehicle;
      const usesEn = ['car', 'ship'].includes(String(vehicle.type || '').toLowerCase());
      const energyKey = usesEn ? 'EN' : 'MP';
      const energy = usesEn ? [vehicle.en_curr ?? vehicle.mp_curr ?? 0, vehicle.en_max ?? vehicle.mp_max ?? 0] : [vehicle.mp_curr ?? vehicle.en_curr ?? 0, vehicle.mp_max ?? vehicle.en_max ?? 0];
      const coin = vehicle.dankcoin !== undefined ? `||Coin:${safe(vehicle.dankcoin)}` : '';
      lines.push(`>Vehicle|Type:${safe(vehicle.type || 'mecha')}||Name:${safe(vehicle.name || 'Vehicle')}||HP:${safe(vehicle.hp_curr ?? 0)}/${safe(vehicle.hp_max ?? 0)}||${energyKey}:${safe(energy[0])}/${safe(energy[1])}${coin}||Stats:${stats(vehicle.stats)}||Meters:${meters(vehicle.meters)}||INV:${joined(vehicle.inventory)}||Skills:${joined(vehicle.skills)}||Passives:${joined(vehicle.passives)}||Masteries:${joined(vehicle.masteries)}||Status:${joined(vehicle.status_effects)}|`);
    }
    return lines;
  };
  const lines = [
    '<rpg_state>', '[Global]', `|Loc:${safe(state.location || 'Unknown')}||Time:${safe(state.world_time?.weekday ? `${state.world_time.weekday} ` : '')}${safe(state.world_time?.month || 'Jan')} ${safe(state.world_time?.day ?? 1)}${state.world_time?.year ? ` ${safe(state.world_time.year)}` : ''},${safe(state.world_time?.clock || '12:00')}||Weather:${safe(state.world_time?.weather || 'Unknown')}||Combat:${state.combat?.active ? `Round ${state.combat.round || 1}` : 'Off'}|`,
    `|Quests:${joined(state.quests)}||Env:${joined(state.env_effects)}|`,
    `|Bonds:${(state.bonds ?? []).map((b) => `${safe(b.name)}:${Number(b.bond) >= 101 ? '∞' : safe(b.bond)}`).join(';')}|`,
    `|Timers:${formatTimers(state.timers)}|`, '', '[Player]',
    ...entityLines(state, { player: true }),
  ];
  for (const [section, key, hasBond] of [['Party', 'party', true], ['Enemies', 'enemies', false], ['NPCs', 'npcs', true]]) {
    if (!state[key]?.length) continue;
    lines.push('', `[${section}]`);
    for (const item of state[key]) lines.push(...entityLines(item, { bond: hasBond }));
  }
  lines.push('</rpg_state>');
  return lines.join('\n');
}
