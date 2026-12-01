import { buildPipeString, describeLatestMessage, diagnoseRpgBlock, diffWatchedLists, formatTimers, latestRpgBlock, mergeHistoryState, normalizeBondName, parseBondLedger, parseRpgState, parseTimers, timerKey, weekdayMismatch } from './state.js';

let settings = { autoInject: false, theme: 'classic', compact: false, showFloatWidget: false };
let settingsReady = Promise.resolve();
let bondBlocks = {};
let settingsLoadedForUser = null;
let initialized = false;
const OOC_PREFIX = '(OOC: The user manually edited the state: ';
const OOC_SUFFIX = '. Treat these as canon. Do not reply to or mention this note, and do not copy it into your next <rpg_state>.)';
const OOC_LINE_RE = /^[ \t]*\(OOC:[^\r\n]*\)[ \t]*$/gim;

function keepOocNotes(nextBlock, previousBlock, changes = []) {
  const notes = [...String(previousBlock || '').matchAll(OOC_LINE_RE)].map((match) => match[0].trim());
  const previousManual = notes.find((note) => note.startsWith(OOC_PREFIX));
  let manual = previousManual || null;
  const cleanChanges = (Array.isArray(changes) ? changes : []).map((value) => String(value).replace(/[;\r\n)]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 50);
  if (cleanChanges.length) {
    const existing = previousManual ? previousManual.slice(OOC_PREFIX.length).replace(/\. Treat these as canon\.[\s\S]*$/, '').split('; ').filter(Boolean) : [];
    const combined = [...new Set([...existing, ...cleanChanges])];
    manual = `${OOC_PREFIX}${combined.join('; ')}${OOC_SUFFIX}`;
  }
  const preserved = notes.filter((note) => !note.startsWith(OOC_PREFIX));
  if (manual) preserved.push(manual);
  let output = String(nextBlock).replace(OOC_LINE_RE, '').replace(/\n{3,}/g, '\n\n');
  if (preserved.length) output = output.replace(/<\/rpg_state>\s*$/i, `${preserved.join('\n')}\n</rpg_state>`);
  return output;
}

function declaredBonds(block) {
  const value = String(block ?? '').match(/\|Bonds:([^|]*)\|/i)?.[1] ?? '';
  return parseBondLedger(value);
}

function correctWrittenWeekday(value, issue) {
  const match = String(value).match(/^(\s*)([A-Za-z]+)([,.]?\s+)/);
  if (!match) return value;
  const [full, spaces, written, separator] = match;
  let replacement = written.length > 3 ? issue.correct : issue.correct.slice(0, 3);
  if (written === written.toUpperCase()) replacement = replacement.toUpperCase();
  else if (written === written.toLowerCase()) replacement = replacement.toLowerCase();
  return `${spaces}${replacement}${separator}${String(value).slice(full.length)}`;
}

function restoreDescriptionInBlock(block, change) {
  const field = { Item: 'INV', Skill: 'Skills', Passive: 'Passives' }[change?.label];
  if (!field || change?.kind !== 'description dropped' || !change?.suggestion || !change?.after) return null;
  const lines = String(block).split('\n');
  let section = '', unit = '';
  const escaped = String(change.after).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const itemRe = new RegExp(`(^|;)(\\s*)${escaped}(\\s*)(?=;|$)`);
  const fieldRe = new RegExp(`(\\|{1,2}\\s*${field}\\s*:\\s*)([^|]*)`, 'i');
  for (let i = 0; i < lines.length; i += 1) {
    const header = lines[i].match(/^\s*\[([^\]]+)\]\s*$/);
    if (header) {
      const label = header[1].toLowerCase();
      section = label.includes('player') ? 'player' : label.includes('party') ? 'party' : label.includes('npc') ? 'npcs' : label.includes('enem') ? 'enemies' : '';
      unit = '';
      continue;
    }
    if (lines[i].trim().startsWith('>')) continue;
    const name = lines[i].match(/\|\s*Name\s*:\s*([^|]*)\|/i);
    if (name && section !== 'player') unit = normalizeBondName(name[1]);
    const ownerId = section === 'player' ? 'player' : section && unit ? `${section}:${unit}` : '';
    if (ownerId !== change.ownerId) continue;
    let changed = false;
    lines[i] = lines[i].replace(fieldRe, (_whole, prefix, value) => {
      const next = value.replace(itemRe, (_entry, sep, beforeSpace, afterSpace) => {
        changed = true;
        return `${sep}${beforeSpace}${change.suggestion}${afterSpace}`;
      });
      return prefix + next;
    });
    if (changed) return lines.join('\n');
  }
  return null;
}

function scrubBondText(text, names) {
  const keys = new Set(names.map(normalizeBondName));
  return String(text ?? '').replace(/(<rpg_state\b[^>]*>)([\s\S]*?)(<\/rpg_state>)/gi, (_full, open, body, close) => {
    const cleanBody = body.replace(/\|Bonds:([^|]*)\|/gi, (_pipe, value) => `|Bonds:${parseBondLedger(value).filter((bond) => !keys.has(normalizeBondName(bond.name))).map((bond) => `${bond.name}:${bond.bond >= 101 ? '∞' : bond.bond}`).join(';')}|`);
    return `${open}${cleanBody}${close}`;
  });
}

function scrubTimerText(text, timers) {
  const keys = new Set(timers.map(timerKey));
  return String(text ?? '').replace(/(<rpg_state\b[^>]*>)([\s\S]*?)(<\/rpg_state>)/gi, (_full, open, body, close) => {
    const cleanBody = body.replace(/\|Timers:([^|]*)\|/gi, (_pipe, value) => `|Timers:${formatTimers(parseTimers(value).filter((timer) => !keys.has(timerKey(timer))))}|`);
    return `${open}${cleanBody}${close}`;
  });
}

async function scrubChatHistory(chatId, bonds = [], timers = []) {
  const messages = await spindle.chat.getMessages(chatId);
  let changed = 0;
  for (const message of messages) {
    if (!message?.id) continue;
    const scrub = (text) => {
      let next = String(text ?? '');
      if (bonds.length) next = scrubBondText(next, bonds);
      if (timers.length) next = scrubTimerText(next, timers);
      return next;
    };
    const oldContent = String(message.content ?? '');
    const nextContent = scrub(oldContent);
    const oldSwipes = Array.isArray(message.swipes) ? message.swipes : [];
    const nextSwipes = oldSwipes.map((swipe) => typeof swipe === 'string' ? scrub(swipe) : swipe);
    const swipesChanged = nextSwipes.some((swipe, index) => swipe !== oldSwipes[index]);
    if (nextContent === oldContent && !swipesChanged) continue;
    const patch = { content: nextContent };
    if (swipesChanged) { patch.swipes = nextSwipes; patch.swipe_id = message.swipe_id ?? 0; }
    await spindle.chat.updateMessage(chatId, message.id, patch);
    changed += 1;
  }
  return changed;
}

async function activeChatId(userId) {
  // spindle.chats.getActive() needs an explicit userId on operator-scoped installs
  // (it throws "userId is required for operator-scoped extensions" without one) --
  // always pass through whatever userId accompanied the triggering frontend message.
  try { return (await spindle.chats.getActive(userId))?.id ?? null; }
  catch (error) { spindle.log.warn('RPG HUD: could not read the active chat', error); return null; }
}

function describeLoreTrigger(item, titleById) {
  const prov = item?.activationProvenance;
  if (!prov || typeof prov !== 'object') return { kind: 'unknown' };
  if (prov.origin === 'constant') return { kind: 'constant' };
  if (prov.origin === 'sticky') return { kind: 'sticky' };
  if (prov.origin === 'vector') return { kind: 'vector' };
  if (prov.origin !== 'keyword') return { kind: 'unknown' };
  const activationPass = Number(prov.activationPass) || 0;
  const matchedPrimaryKeys = Array.isArray(prov.matchedPrimaryKeys) ? prov.matchedPrimaryKeys : [];
  const matchedSecondaryKeys = Array.isArray(prov.matchedSecondaryKeys) ? prov.matchedSecondaryKeys : [];
  const exact = prov.exactMatch;
  const base = { activationPass, matchedPrimaryKeys, matchedSecondaryKeys, configuredPattern: exact?.configuredPattern || null };
  const source = exact?.source;
  if (source?.kind === 'message') {
    return { ...base, kind: 'chat', messageId: source.messageId, messageOffset: source.messageOffset, start: source.start, end: source.end };
  }
  if (source?.kind === 'recursive_entry') {
    return { ...base, kind: 'recursion', parentEntryId: source.entryId, parentEntryTitle: titleById.get(source.entryId) || 'Unknown entry', start: source.start, end: source.end };
  }
  if (source?.kind === 'mixed_or_unavailable') {
    return { ...base, kind: activationPass > 0 ? 'recursion' : 'chat', ambiguous: true };
  }
  // keyword match reported with no locator at all (older host/edge case) -- fall back to the pass number alone.
  return { ...base, kind: activationPass > 0 ? 'recursion' : 'chat', unlocated: true };
}

async function collectLoreEntries(chatId, userId, transcript = '') {
  const activated = await spindle.world_books.getActivated(chatId, userId);
  const normalizedTranscript = transcript.toLowerCase();
  const titleById = new Map((activated || []).map((item) => [item.id, item.comment || 'Untitled entry']));
  const bookIds = [...new Set((activated || []).map((item) => item.bookId).filter(Boolean))];
  const books = await Promise.all(bookIds.map(async (id) => {
    try { return [id, await spindle.world_books.get(id)]; }
    catch (error) { spindle.log.warn('RPG HUD: lore book details unavailable', error); return [id, null]; }
  }));
  const bookNames = new Map(books.map(([id, book]) => [id, book?.name || 'World book']));
  return Promise.all((activated || []).map(async (item) => {
    let full = null;
    try { if (item.id) full = await spindle.world_books.entries.get(item.id); }
    catch (error) { spindle.log.warn('RPG HUD: lore entry details unavailable', error); }
    return {
      id: item.id || `${item.bookId || ''}:${item.comment || ''}`,
      title: item.comment || full?.comment || 'Untitled entry',
      keys: item.keys || full?.key || [], source: item.source || 'keyword', score: item.score,
      book: bookNames.get(item.bookId) || 'World book', bookSource: item.bookSource || '',
      // `full` comes from spindle.world_books.entries.get(), which only resolves entries backed by a
      // persisted world-book row. Entries materialized at runtime from a character card's *embedded*
      // lorebook (bookSource === 'character' with no stored row) have no such row, so `full` stays
      // null for them -- detailsAvailable tells the UI not to present the booleans below as known-false.
      detailsAvailable: Boolean(full),
      secondary: full?.keysecondary || [], content: full?.content || '', contentSource: full?.content ? 'book' : null,
      constant: Boolean(full?.constant), sticky: Number(full?.sticky) || 0,
      selective: Boolean(full?.selective), selectiveLogic: Number(full?.selective_logic) || 0,
      useProbability: Boolean(full?.use_probability), probability: full?.use_probability ? Number(full?.probability) : null,
      delay: Number(full?.delay) || 0, delayUntilRecursion: Boolean(full?.delay_until_recursion), cooldown: Number(full?.cooldown) || 0,
      vectorized: Boolean(full?.vectorized), position: Number.isFinite(Number(full?.position)) ? Number(full.position) : '', depth: Number.isFinite(Number(full?.depth)) ? Number(full.depth) : '', role: full?.role || '', priority: Number(full?.priority) || 0,
      textEvidence: [...new Set([...(item.keys || full?.key || []), ...(full?.keysecondary || [])])].filter((key) => key && normalizedTranscript.includes(String(key).toLowerCase())).slice(0, 20),
      trigger: describeLoreTrigger(item, titleById),
      firstTriggeredForBook: typeof item.firstTriggeredForBook === 'boolean' ? item.firstTriggeredForBook : null,
    };
  }));
}

async function getLoreSnapshot(chatId, userId, messages) {
  const list = messages ?? await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
  let latest = null;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i] && list[i].role !== 'user' && !list[i].is_user) { latest = list[i]; break; }
  }
  const transcript = list.slice(-40).map((message) => String(message?.content ?? message?.mes ?? '')).join('\n').slice(-120000);
  const entries = await collectLoreEntries(chatId, userId, transcript);
  const indexById = new Map(list.map((message, i) => [String(message?.id ?? ''), i]));
  const referencedMessageIds = new Set(entries.map((entry) => entry.trigger?.messageId).filter(Boolean));
  const messagesById = {};
  for (const id of referencedMessageIds) {
    const idx = indexById.get(String(id));
    const message = idx !== undefined ? list[idx] : null;
    messagesById[id] = {
      order: idx !== undefined ? idx + 1 : null,
      time: message?.send_date || message?.created_at || message?.date || null,
      isUser: Boolean(message?.is_user || message?.role === 'user'),
      name: message?.name || (message?.is_user || message?.role === 'user' ? 'You' : ''),
      preview: String(message?.content ?? message?.mes ?? '').replace(/\s+/g, ' ').trim().slice(0, 140),
      found: idx !== undefined,
    };
  }
  let generation = null;
  if (latest?.id && spindle.generate?.getBreakdown) {
    try {
      const breakdown = await spindle.generate.getBreakdown(latest.id, userId);
      const blocks = (breakdown?.entries || []).filter((item) => item.type === 'world_info');
      if (breakdown) {
        // Block names are formatted by the host as "<position label>: <entry label>" (e.g. "World Info
        // After (auto): HTML Toggle"), and <entry label> is the entry's comment (falling back to its
        // keys) -- the same field we already have as `entry.title`. Match on that suffix so we can (a)
        // confirm an entry actually made it into the sent prompt and (b) recover its resolved text for
        // entries whose definition isn't reachable via world_books.entries.get (see detailsAvailable).
        const claimed = new Set();
        for (const entry of entries) {
          const title = String(entry.title || '').trim();
          const match = title && blocks.find((block, index) => !claimed.has(index) && String(block.name || '').trim().endsWith(`: ${title}`));
          if (match) {
            claimed.add(blocks.indexOf(match));
            entry.usedInGeneration = true;
            if (!entry.content && match.content) { entry.content = match.content; entry.contentSource = 'generation_breakdown'; }
          } else {
            entry.usedInGeneration = false;
          }
        }
        const unmatchedBlocks = blocks.filter((_block, index) => !claimed.has(index));
        generation = {
          available: true,
          provider: breakdown.provider || '', model: breakdown.model || '',
          totalTokens: breakdown.totalTokens ?? null,
          blockCount: blocks.length,
          unmatchedBlocks: unmatchedBlocks.map((item) => ({ name: item.name || 'World info', role: item.role || '', content: item.content || '' })),
          stats: breakdown.worldInfoStats || breakdown.activationStats || null,
        };
      }
    } catch (error) { spindle.log.warn('RPG HUD: saved generation breakdown unavailable', error); }
  }
  return {
    messageId: latest?.id ?? null, swipeId: latest?.swipe_id ?? null,
    at: Date.now(), entries, generation, messagesById,
  };
}

function loreStoragePath(chatId) {
  return `lore/latest/${encodeURIComponent(String(chatId))}.json`;
}

function historyChanges(previous, current) {
  if (!previous) return [];
  const changes = [];
  const changed = (label, before, after) => {
    if (String(before ?? '') !== String(after ?? '')) changes.push({ label, before: String(before ?? '—'), after: String(after ?? '—') });
  };
  changed('Location', previous.location, current.location);
  changed('Combat', previous.combat?.active ? `Round ${previous.combat.round}` : 'Off', current.combat?.active ? `Round ${current.combat.round}` : 'Off');
  const compareList = (label, before = [], after = []) => {
    const keyOf = (item) => String(item).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const oldMap = new Map(before.map((item) => [keyOf(item), String(item).trim()]).filter(([key]) => key));
    const newMap = new Map(after.map((item) => [keyOf(item), String(item).trim()]).filter(([key]) => key));
    for (const [key, item] of newMap) if (!oldMap.has(key)) changes.push({ label: `${label} added`, after: item });
    for (const [key, item] of oldMap) if (!newMap.has(key)) changes.push({ label: `${label} removed`, before: item });
  };
  const compareEntity = (label, before, after) => {
    if (!before || !after) return;
    for (const [field, title] of [['hp_curr', 'HP current'], ['hp_max', 'HP maximum'], ['mp_curr', 'MP current'], ['mp_max', 'MP maximum'], ['dankcoin', 'Coin']]) changed(`${label} · ${title}`, before[field], after[field]);
    const oldStats = before.stats || {}, newStats = after.stats || {};
    for (const key of new Set([...Object.keys(oldStats), ...Object.keys(newStats)])) changed(`${label} · ${key.toUpperCase()}`, oldStats[key], newStats[key]);
    for (const key of ['inventory', 'skills', 'passives', 'status_effects']) compareList(`${label} · ${key.replace('_effects', '').replace(/^./, (c) => c.toUpperCase())}`, before[key], after[key]);
    const meterValue = (meter) => `${meter.name}: ${meter.curr}/${meter.max}`;
    compareList(`${label} · Meter`, (before.meters || []).map(meterValue), (after.meters || []).map(meterValue));
  };
  compareList('Quest', previous.quests, current.quests);
  compareList('Environment', previous.env_effects, current.env_effects);
  compareEntity('Player', previous, current);
  const oldBonds = new Map((previous.bonds || []).map((bond) => [normalizeBondName(bond.name), bond]));
  for (const bond of current.bonds || []) {
    const old = oldBonds.get(normalizeBondName(bond.name));
    if (!old) changes.push({ label: 'Bond added', after: `${bond.name}: ${bond.bond}` });
    else if (Number(old.bond) !== Number(bond.bond)) changes.push({ label: `Bond · ${bond.name}`, before: old.bond, after: bond.bond });
    oldBonds.delete(normalizeBondName(bond.name));
  }
  for (const bond of oldBonds.values()) changes.push({ label: 'Bond removed', before: bond.name });
  const oldTimers = new Map((previous.timers || []).map((timer) => [timerKey(timer), timer]));
  for (const timer of current.timers || []) {
    const old = oldTimers.get(timerKey(timer));
    const value = `${timer.value} (${timer.kind})`;
    if (!old) changes.push({ label: 'Timer added', after: `${timer.name}: ${value}` });
    else if (`${old.value} (${old.kind})` !== value) changes.push({ label: `Timer · ${timer.name}`, before: `${old.value} (${old.kind})`, after: value });
    oldTimers.delete(timerKey(timer));
  }
  for (const timer of oldTimers.values()) changes.push({ label: 'Timer removed', before: timer.name });
  for (const group of ['party', 'npcs', 'enemies']) {
    const title = group === 'npcs' ? 'NPC' : group === 'enemies' ? 'Enemy' : 'Party';
    const oldEntities = new Map((previous[group] || []).map((entity) => [normalizeBondName(entity.name), entity]));
    const newEntities = new Map((current[group] || []).map((entity) => [normalizeBondName(entity.name), entity]));
    for (const [key, entity] of newEntities) {
      const old = oldEntities.get(key);
      if (!old) changes.push({ label: `${title} added`, after: entity.name });
      else compareEntity(`${title} · ${entity.name}`, old, entity);
      oldEntities.delete(key);
    }
    for (const entity of oldEntities.values()) changes.push({ label: `${title} removed`, before: entity.name });
  }
  return changes.slice(0, 80);
}

function buildTurnHistory(messages) {
  const blocks = [];
  for (let i = (messages?.length ?? 0) - 1; i >= 0 && blocks.length < 31; i -= 1) {
    const message = messages[i];
    if (!message || message.role === 'user' || message.is_user) continue;
    const found = latestRpgBlock([message]);
    if (found) blocks.push({ messageId: message.id ?? null, swipeId: message.swipe_id ?? null, state: parseRpgState(found.block) });
  }
  blocks.reverse();
  const turns = blocks.map((turn, index) => {
    const time = turn.state.world_time || {};
    const previous = blocks[index - 1]?.state;
    return {
      messageId: turn.messageId, swipeId: turn.swipeId,
      when: `${time.weekday ? `${time.weekday} ` : ''}${time.month || '?'} ${time.day ?? '?'}${time.year ? ` ${time.year}` : ''}${time.clock ? ` · ${time.clock}` : ''}`,
      location: turn.state.location || 'Unknown',
      combat: turn.state.combat?.active ? `Round ${turn.state.combat.round || 1}` : 'Off',
      player: { name: turn.state.name, hp: `${turn.state.hp_curr}/${turn.state.hp_max}`, mp: `${turn.state.mp_curr}/${turn.state.mp_max}`, coin: turn.state.dankcoin },
      changes: historyChanges(previous, turn.state),
    };
  }).reverse();
  return turns.slice(0, 30);
}

async function scanChat(chatId) {
  if (!chatId) return null;
  const messages = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
  const found = latestRpgBlock(messages);
  const state = found ? mergeHistoryState(parseRpgState(found.block), messages, found.index, bondBlocks[chatId] || []) : null;
  const prior = found ? latestRpgBlock(messages.slice(0, found.index)) : null;
  const changes = prior ? diffWatchedLists(parseRpgState(prior.block), parseRpgState(found.block)) : [];
  return {
    chatId, state, found: Boolean(found), messageId: found?.message?.id ?? null, rawBlock: found?.block ?? null,
    truncated: Boolean(found?.truncated), diagnostics: found ? diagnoseRpgBlock(found.block) : [], changes,
    history: buildTurnHistory(messages), changeKey: found ? (found.message?.id ?? `${found.index}:${found.block.length}`) : null,
    messageCount: messages?.length ?? 0, scanDebug: found ? null : describeLatestMessage(messages),
  };
}

async function refreshAndSend(chatId, userId) {
  try {
    await settingsReady;
    const result = await scanChat(chatId || await activeChatId(userId));
    spindle.sendToFrontend({ type: 'state', ...(result || { chatId: null, state: null, found: false, messageId: null }) }, userId);
    spindle.sendToFrontend({ type: 'settings', settings, blockedBonds: bondBlocks[result?.chatId] || [] }, userId);
  } catch (error) {
    spindle.log.error('RPG HUD: chat scan failed', error);
    spindle.sendToFrontend({ type: 'error', message: 'Could not read RPG state from this chat.' }, userId);
  }
}

// No userId is available yet at module setup, so this works as-is for user-scoped
// installs (the host resolves the owner on its own) but can't reach per-user storage
// on an operator-scoped install -- ensureUserSettingsLoaded() below covers that once
// a real userId shows up on the first frontend message.
export function setup() {
  if (initialized) return;
  initialized = true;
  settingsReady = Promise.all([
    spindle.userStorage.getJson('settings.json', { fallback: { autoInject: false } }),
    spindle.userStorage.getJson('bond-blocks.json', { fallback: {} }),
  ]).then(([saved, blocks]) => {
    settings = { ...settings, ...(saved || {}) };
    bondBlocks = blocks && typeof blocks === 'object' ? blocks : {};
  }).catch((error) => spindle.log.warn('RPG HUD: settings could not be loaded', error));

  async function ensureUserSettingsLoaded(userId) {
    if (!userId || settingsLoadedForUser === userId) return;
    settingsLoadedForUser = userId;
    try {
      const [saved, blocks] = await Promise.all([
        spindle.userStorage.getJson('settings.json', { fallback: null, userId }),
        spindle.userStorage.getJson('bond-blocks.json', { fallback: null, userId }),
      ]);
      if (saved) settings = { ...settings, ...saved };
      if (blocks && typeof blocks === 'object') bondBlocks = blocks;
    } catch (error) {
      spindle.log.warn('RPG HUD: per-user settings could not be loaded', error);
    }
  }

  spindle.onFrontendMessage(async (payload, userId) => {
    if (!payload || typeof payload !== 'object') return;
    await settingsReady;
    await ensureUserSettingsLoaded(userId);
    if (payload.type === 'scan') await refreshAndSend(payload.chatId, userId);
    if (payload.type === 'remind_state') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) throw new Error('Open a chat before updating its latest reply.');
        const block = String(payload.block || '').trim();
        const blocks = [...block.matchAll(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/gi)];
        if (blocks.length !== 1 || blocks[0][0] !== block || !/\[\s*Player\s*\]/i.test(block)) throw new Error('Could not build a complete RPG state block.');
        const messages = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
        let target = null;
        for (let i = messages.length - 1; i >= 0; i -= 1) {
          const message = messages[i];
          if (message && message.role !== 'user' && !message.is_user && message.id) { target = message; break; }
        }
        if (!target) throw new Error('No assistant reply is available to update.');
        const content = String(target.content ?? target.mes ?? '');
        const previousBlock = content.match(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i)?.[0] || '';
        const savedBlock = keepOocNotes(block, previousBlock);
        const nextContent = previousBlock ? content.replace(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i, () => savedBlock) : `${content.trim()}\n\n${savedBlock}`.trim();
        await spindle.chat.updateMessage(chatId, target.id, { content: nextContent });
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'state_reminded', messageId: target.id }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: state reminder failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not update the latest reply.' }, userId);
      }
    }
    if (payload.type === 'save_block') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) throw new Error('There is no active chat.');
        const block = String(payload.block ?? '').trim();
        const blocks = [...block.matchAll(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/gi)];
        if (blocks.length !== 1 || blocks[0][0] !== block || !/\[\s*Player\s*\]/i.test(block)) throw new Error('Enter exactly one complete state block with a [Player] section.');
        const messages = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
        const latest = latestRpgBlock(messages);
        if (!latest?.message?.id) throw new Error('No assistant message with an RPG state block was found.');
        const oldState = mergeHistoryState(parseRpgState(latest.block), messages, latest.index, bondBlocks[chatId] || []);
        const oldBonds = oldState.bonds ?? [];
        const newBonds = declaredBonds(blocks[0][0]);
        const newBondKeys = new Set(newBonds.map((bond) => normalizeBondName(bond.name)));
        const removedBonds = oldBonds.filter((bond) => !newBondKeys.has(normalizeBondName(bond.name))).map((bond) => bond.name);
        const nextBondBlocks = new Set(bondBlocks[chatId] || []);
        for (const bond of newBonds) nextBondBlocks.delete(normalizeBondName(bond.name));
        for (const name of removedBonds) nextBondBlocks.add(normalizeBondName(name));
        const oldTimers = oldState.timers ?? [];
        const newTimers = parseTimers(blocks[0][0].match(/\|Timers:([^|]*)\|/i)?.[1] ?? '');
        const newTimerKeys = new Set(newTimers.map(timerKey));
        const removedTimers = oldTimers.filter((timer) => !newTimerKeys.has(timerKey(timer)));
        const content = String(latest.message.content ?? '');
        const previousBlock = content.match(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i)?.[0] || '';
        const savedBlock = keepOocNotes(block, previousBlock, payload.manualChanges);
        const nextContent = content.replace(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i, () => savedBlock);
        await spindle.chat.updateMessage(chatId, latest.message.id, { content: nextContent });
        if (removedBonds.length || newBonds.length) {
          bondBlocks[chatId] = [...nextBondBlocks];
          await spindle.userStorage.setJson('bond-blocks.json', bondBlocks, userId ? { userId } : {});
        }
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'saved' }, userId);
        if (removedBonds.length || removedTimers.length) spindle.sendToFrontend({ type: 'history_cleanup_available', chatId, bonds: removedBonds, timers: removedTimers }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: state save failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not save the state block.' }, userId);
      }
    }
    if (payload.type === 'set_auto_inject') {
      settings.autoInject = Boolean(payload.enabled);
      await spindle.userStorage.setJson('settings.json', settings, userId ? { userId } : {});
      spindle.sendToFrontend({ type: 'settings', settings }, userId);
    }
    if (payload.type === 'set_preferences') {
      if (['classic', 'forest', 'arcane', 'slate', 'sao', 'system', 'fog'].includes(payload.theme)) settings.theme = payload.theme;
      if (typeof payload.compact === 'boolean') settings.compact = payload.compact;
      if (typeof payload.autoInject === 'boolean') settings.autoInject = payload.autoInject;
      if (typeof payload.showFloatWidget === 'boolean') settings.showFloatWidget = payload.showFloatWidget;
      if (['name', 'clock'].includes(payload.sysBigSlot)) settings.sysBigSlot = payload.sysBigSlot;
      if (['sao', 'alo', 'blk'].includes(payload.saoBarStyle)) settings.saoBarStyle = payload.saoBarStyle;
      if (['sans', 'squarish', 'saira', 'teko', 'exo', 'custom'].includes(payload.saoFont)) settings.saoFont = payload.saoFont;
      if (typeof payload.saoCustomFont === 'string') settings.saoCustomFont = payload.saoCustomFont.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 40);
      if (typeof payload.saoAnimate === 'boolean') settings.saoAnimate = payload.saoAnimate;
      if (['analog', 'digital'].includes(payload.saoClockStyle)) settings.saoClockStyle = payload.saoClockStyle;
      if (Number.isFinite(Number(payload.fontScale))) settings.fontScale = Math.max(0.5, Math.min(2.5, Number(payload.fontScale)));
      await spindle.userStorage.setJson('settings.json', settings, userId ? { userId } : {});
      spindle.sendToFrontend({ type: 'settings', settings }, userId);
    }
    if (payload.type === 'set_emblem_layers') {
      if (['system', 'fog'].includes(payload.skin) && Array.isArray(payload.layers)) {
        settings.emblemLayers = { ...(settings.emblemLayers || {}), [payload.skin]: payload.layers };
        await spindle.userStorage.setJson('settings.json', settings, userId ? { userId } : {});
        spindle.sendToFrontend({ type: 'settings', settings }, userId);
      }
    }
    if (payload.type === 'set_sao_pos') {
      // Saved positions for the SAO skin's three independently-draggable pieces
      // (vitals card, clock, and the console/tabbed panel), keyed like emblemLayers.
      if (['vitals', 'clock', 'console'].includes(payload.piece) && Array.isArray(payload.pos) && payload.pos.length === 2) {
        const x = Number(payload.pos[0]), y = Number(payload.pos[1]);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          settings.saoPos = { ...(settings.saoPos || {}), [payload.piece]: [x, y] };
          await spindle.userStorage.setJson('settings.json', settings, userId ? { userId } : {});
          spindle.sendToFrontend({ type: 'settings', settings }, userId);
        }
      }
    }
    if (payload.type === 'unblock_bond') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) throw new Error('Open a chat before managing its bond blocklist.');
        const key = normalizeBondName(payload.name);
        if (!key) throw new Error('Select a blocked bond to unblock.');
        bondBlocks[chatId] = (bondBlocks[chatId] || []).filter((name) => normalizeBondName(name) !== key);
        await spindle.userStorage.setJson('bond-blocks.json', bondBlocks, userId ? { userId } : {});
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'bond_unblocked', name: payload.name }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: bond unblock failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not unblock this bond.' }, userId);
      }
    }
    if (payload.type === 'load_notes') {
      try {
        const path = payload.scope === 'all' ? 'notes/all.json' : `notes/chats/${encodeURIComponent(String(payload.chatId || ''))}.json`;
        const notes = payload.scope !== 'all' && !payload.chatId ? [] : await spindle.userStorage.getJson(path, { fallback: [], ...(userId ? { userId } : {}) });
        spindle.sendToFrontend({ type: 'notes', scope: payload.scope, chatId: payload.chatId || null, notes: Array.isArray(notes) ? notes : [] }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: notes could not be loaded', error);
        spindle.sendToFrontend({ type: 'notes_error', message: 'Could not load notes.' }, userId);
      }
    }
    if (payload.type === 'load_lore') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) {
          spindle.sendToFrontend({ type: 'lore', chatId: null, record: null, requestId: payload.requestId }, userId);
          return;
        }
        const options = userId ? { userId } : {};
        let record = await spindle.userStorage.getJson(loreStoragePath(chatId), { fallback: null, ...options });
        if (!record) record = { ...(await getLoreSnapshot(chatId, userId)), mode: 'current' };
        spindle.sendToFrontend({ type: 'lore', chatId, record, requestId: payload.requestId }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: active lore could not be loaded', error);
        spindle.sendToFrontend({ type: 'lore_error', message: 'Could not load active world-book entries.', requestId: payload.requestId }, userId);
      }
    }
    if (payload.type === 'refresh_lore' || payload.type === 'capture_lore') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) throw new Error('Open a chat to inspect its active lore.');
        const messages = payload.type === 'capture_lore' ? await spindle.chat.getMessages(chatId, { light: true, includeExtra: false }) : undefined;
        const record = await getLoreSnapshot(chatId, userId, messages);
        if (payload.type === 'capture_lore') {
          record.mode = 'captured';
          await spindle.userStorage.setJson(loreStoragePath(chatId), record, { ...(userId ? { userId } : {}), indent: 2 });
        } else record.mode = 'current';
        spindle.sendToFrontend({ type: 'lore', chatId, record, requestId: payload.requestId }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: lore snapshot failed', error);
        spindle.sendToFrontend({ type: 'lore_error', message: error?.message || 'Could not inspect active world-book entries.', requestId: payload.requestId }, userId);
      }
    }
    if (payload.type === 'save_notes') {
      try {
        const scope = payload.scope === 'all' ? 'all' : 'chat';
        if (scope === 'chat' && !payload.chatId) throw new Error('Open a chat before saving chat notes.');
        const path = scope === 'all' ? 'notes/all.json' : `notes/chats/${encodeURIComponent(String(payload.chatId))}.json`;
        const notes = Array.isArray(payload.notes) ? payload.notes.filter((note) => note && typeof note.id === 'string').map((note) => ({ id: note.id, title: String(note.title || '').slice(0, 200), body: String(note.body || '').slice(0, 50000), at: Number(note.at) || Date.now() })) : [];
        await spindle.userStorage.setJson(path, notes, { ...(userId ? { userId } : {}), indent: 2 });
        spindle.sendToFrontend({ type: 'notes_saved', scope, chatId: payload.chatId || null }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: notes could not be saved', error);
        spindle.sendToFrontend({ type: 'notes_error', message: error?.message || 'Could not save notes.' }, userId);
      }
    }
    if (payload.type === 'fix_weekday') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        const messages = chatId ? await spindle.chat.getMessages(chatId, { light: true, includeExtra: false }) : [];
        const latest = latestRpgBlock(messages);
        if (!latest?.message?.id || latest.message.id !== payload.messageId) throw new Error('The RPG message changed. Refresh the HUD and try again.');
        const issue = weekdayMismatch(parseRpgState(latest.block).world_time);
        if (!issue) throw new Error('There is no weekday mismatch to correct.');
        let corrected = false;
        const content = String(latest.message.content ?? '').replace(/(<rpg_state\b[^>]*>)([\s\S]*?)(<\/rpg_state>)/i, (_whole, open, body, close) => {
          const nextBody = body.replace(/(\|\s*Time\s*:\s*)([^|]*)(\|)/i, (_field, prefix, value, suffix) => {
            corrected = true;
            return `${prefix}${correctWrittenWeekday(value, issue)}${suffix}`;
          });
          return `${open}${nextBody}${close}`;
        });
        if (!corrected || content === latest.message.content) throw new Error('Could not update the weekday in this RPG block.');
        await spindle.chat.updateMessage(chatId, latest.message.id, { content });
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'weekday_fixed' }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: weekday correction failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not correct the weekday.' }, userId);
      }
    }
    if (payload.type === 'restore_description') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        const messages = chatId ? await spindle.chat.getMessages(chatId, { light: true, includeExtra: false }) : [];
        const latest = latestRpgBlock(messages);
        if (!latest?.message?.id || latest.message.id !== payload.messageId) throw new Error('The RPG message changed. Refresh the HUD and try again.');
        const prior = latestRpgBlock(messages.slice(0, latest.index));
        const changes = prior ? diffWatchedLists(parseRpgState(prior.block), parseRpgState(latest.block)) : [];
        const change = changes[Number(payload.changeIndex)];
        const nextBlock = change && restoreDescriptionInBlock(latest.block, change);
        if (!nextBlock) throw new Error('That description no longer matches the current list. Refresh the HUD and try again.');
        const content = String(latest.message.content ?? '').replace(/(<rpg_state\b[^>]*>)[\s\S]*?(<\/rpg_state>)/i, (_whole, open, close) => `${open}${nextBlock}${close}`);
        await spindle.chat.updateMessage(chatId, latest.message.id, { content });
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'description_restored' }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: description restore failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not restore the description.' }, userId);
      }
    }
    if (payload.type === 'restore_previous_turn') {
      try {
        const chatId = payload.chatId || await activeChatId(userId);
        if (!chatId) throw new Error('Open a chat before restoring RPG history.');
        const messages = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
        const latest = latestRpgBlock(messages);
        const previous = latest ? latestRpgBlock(messages.slice(0, latest.index)) : null;
        if (!latest?.message?.id || !previous) throw new Error('There is no earlier RPG state to restore.');
        const content = String(latest.message.content ?? latest.message.mes ?? '');
        const currentBlock = content.match(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i)?.[0] || '';
        const priorFullBlock = `<rpg_state>\n${previous.block}\n</rpg_state>`;
        const restored = keepOocNotes(priorFullBlock, currentBlock, ['The user restored the previous RPG state snapshot']);
        const nextContent = content.replace(/<rpg_state\b[^>]*>[\s\S]*?<\/rpg_state>/i, () => restored);
        await spindle.chat.updateMessage(chatId, latest.message.id, { content: nextContent });
        const restoredBonds = new Set(declaredBonds(priorFullBlock).map((bond) => normalizeBondName(bond.name)));
        bondBlocks[chatId] = (bondBlocks[chatId] || []).filter((name) => !restoredBonds.has(normalizeBondName(name)));
        await spindle.userStorage.setJson('bond-blocks.json', bondBlocks, userId ? { userId } : {});
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'history_restored' }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: previous state restore failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not restore the previous RPG state.' }, userId);
      }
    }
    if (payload.type === 'scrub_history') {
      try {
        const chatId = payload.chatId;
        if (!chatId) throw new Error('There is no active chat.');
        const changed = await scrubChatHistory(chatId, payload.bonds || [], payload.timers || []);
        await refreshAndSend(chatId, userId);
        spindle.sendToFrontend({ type: 'history_scrubbed', changed }, userId);
      } catch (error) {
        spindle.log.warn('RPG HUD: history cleanup failed', error);
        spindle.sendToFrontend({ type: 'error', message: error?.message || 'Could not clean earlier chat messages.' }, userId);
      }
    }
  });

  spindle.registerInterceptor(async (messages, context) => {
    await settingsReady;
    if (!settings.autoInject) return messages;
    try {
      if (!context?.chatId) return messages;
      const result = await scanChat(context.chatId);
      if (!result?.state) return messages;
      const note = `[System Note: Current RPG state for reference:\n${buildPipeString(result.state)}\nUpdate values as needed and include the new <rpg_state> block at the end of your response.]`;
      return [...messages, { role: 'system', content: note }];
    } catch (error) {
      spindle.log.warn('RPG HUD: state prompt injection skipped', error);
      return messages;
    }
  }, 100);

  // No userId is available here (setup() runs once at module load, outside any
  // frontend message), and activeChatId() needs one on operator-scoped installs --
  // so don't bother pre-scanning here. The frontend sends its own 'scan' message
  // with a real userId as soon as it mounts, which covers this.
}

// Spindle backend entry modules are evaluated directly; registration happens
// at module load, as in the documented backend examples.
setup();
