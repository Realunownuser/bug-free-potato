const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const css = `.rpg-lore { color:var(--lumiverse-text,#e8e4dc); background:var(--lumiverse-surface,#171717); padding:16px; font:14px/1.45 system-ui,sans-serif; } .rpg-lore h2,.rpg-lore h3 { color:#d9b85f; } .rpg-lore .head { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; } .rpg-lore button { color:inherit; background:#303030; border:1px solid #777; border-radius:6px; padding:5px 9px; cursor:pointer; font:inherit; } .rpg-lore .viewbar { display:flex; gap:6px; margin:8px 0; } .rpg-lore .viewbar button { padding:3px 10px; font-size:.85em; } .rpg-lore .viewbar button.on { background:#4a3c17; border-color:#d9b85f; color:#f3dfa0; } .rpg-lore section { border:1px solid color-mix(in srgb,#d9b85f 35%,transparent); border-radius:8px; padding:10px; margin:10px 0; } .rpg-lore .meta,.rpg-lore .empty { opacity:.72; } .rpg-lore .keys { display:flex; flex-wrap:wrap; gap:5px; margin:8px 0; } .rpg-lore .key { border:1px solid #777; border-radius:12px; padding:1px 7px; font-size:.88em; } .rpg-lore .used { border-left:4px solid #79c9a2; } .rpg-lore .used-tag { color:#9de3ba; font-size:.8em; text-transform:uppercase; letter-spacing:.08em; } .rpg-lore pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:45vh; overflow:auto; font:inherit; }
.rpg-lore .trig-row { display:flex; align-items:center; flex-wrap:wrap; gap:7px; margin:2px 0 8px; }
.rpg-lore .trig-tag { font-size:.74em; font-weight:700; letter-spacing:.07em; text-transform:uppercase; padding:2px 7px; border-radius:4px; border:1px solid; }
.rpg-lore .trig-chat { color:#9ecbff; border-color:#4d79b3; background:rgba(78,120,179,.15); }
.rpg-lore .trig-recursion { color:#e3b0ff; border-color:#9a63c9; background:rgba(154,99,201,.15); }
.rpg-lore .trig-constant { color:#f3dfa0; border-color:#b89a4a; background:rgba(184,154,74,.15); }
.rpg-lore .trig-sticky { color:#ffd9a0; border-color:#c98a3f; background:rgba(201,138,63,.15); }
.rpg-lore .trig-vector { color:#a0e8c9; border-color:#4fae87; background:rgba(79,174,135,.15); }
.rpg-lore .trig-unknown { color:#bbb; border-color:#777; background:rgba(255,255,255,.05); }
.rpg-lore .trig-loc { font-size:.9em; opacity:.85; }
.rpg-lore .trig-row button[data-goto] { padding:2px 8px; font-size:.82em; }
.rpg-lore .first-trigger { font-size:.78em; opacity:.7; margin-left:2px; }
.rpg-lore .goto-note { font-size:.82em; color:#e3b0a0; margin-left:4px; }
.rpg-lore .chain-node { margin:8px 0; }
.rpg-lore .chain-children { margin-left:18px; padding-left:12px; border-left:2px dashed color-mix(in srgb,#d9b85f 30%,transparent); }
.rpg-lore .book-group h3 { display:flex; align-items:center; gap:8px; margin-bottom:4px; }
.rpg-lore .book-group small { opacity:.65; font-weight:400; }`;

function triggerBadge(entry, messagesById) {
  const t = entry.trigger || { kind: 'unknown' };
  const tag = (label, cls) => `<span class="trig-tag ${cls}">${label}</span>`;
  if (t.kind === 'constant') return `<div class="trig-row">${tag('CONSTANT', 'trig-constant')}<span class="trig-loc">Always active while the book is in scope</span></div>`;
  if (t.kind === 'sticky') return `<div class="trig-row">${tag('STICKY', 'trig-sticky')}<span class="trig-loc">Held active from a previous trigger (sticky)</span></div>`;
  if (t.kind === 'vector') return `<div class="trig-row">${tag('VECTOR', 'trig-vector')}<span class="trig-loc">Matched by semantic (vector) similarity${Number.isFinite(entry.score) ? ` · score ${entry.score.toFixed(3)}` : ''}</span></div>`;
  if (t.kind === 'chat') {
    const msg = t.messageId ? messagesById[t.messageId] : null;
    const label = msg?.order ? `Message #${msg.order}` : 'Chat message';
    const time = msg?.time ? ` · ${escapeHtml(new Date(msg.time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}` : '';
    const who = msg?.name ? ` · ${escapeHtml(msg.name)}` : '';
    const caveat = t.unlocated ? ' (exact message unavailable)' : t.ambiguous ? ' (same text appears in multiple messages)' : '';
    const goto = t.messageId ? `<button type="button" data-goto="${escapeHtml(t.messageId)}">Go to message</button>` : '';
    return `<div class="trig-row">${tag('CHAT', 'trig-chat')}<span class="trig-loc">${escapeHtml(label)}${who}${time}${caveat}</span>${goto}</div>${msg?.preview ? `<p class="meta">"${escapeHtml(msg.preview)}${msg.preview.length >= 140 ? '…' : ''}"</p>` : ''}`;
  }
  if (t.kind === 'recursion') {
    const via = t.parentEntryTitle ? escapeHtml(t.parentEntryTitle) : 'another entry';
    const pass = Number.isFinite(t.activationPass) && t.activationPass > 0 ? ` · recursion pass ${escapeHtml(t.activationPass)}` : '';
    const caveat = t.unlocated ? ' (source entry unavailable)' : t.ambiguous ? ' (multiple possible sources)' : '';
    return `<div class="trig-row">${tag('RECURSION', 'trig-recursion')}<span class="trig-loc">Triggered by text inserted from "${via}"${pass}${caveat}</span></div>`;
  }
  const embeddedNote = entry.bookSource === 'character' ? ' (likely because it lives in this character card\'s embedded lorebook, which the host doesn\'t expose entry-by-entry to extensions)' : '';
  return `<div class="trig-row">${tag('UNKNOWN', 'trig-unknown')}<span class="trig-loc">The host didn't report how this entry was triggered${embeddedNote}</span></div>`;
}

function entryCard(entry, messagesById) {
  const source = [entry.book, entry.bookSource ? `attached to ${entry.bookSource}` : ''].filter(Boolean).join(' · ');
  const selectiveRule = ['all secondary keys must match', 'no secondary keys may match', 'any secondary key may match', 'not all secondary keys may match'][entry.selectiveLogic] || 'secondary-key rule';
  const matchedKeys = [...new Set([...(entry.trigger?.matchedPrimaryKeys || []), ...(entry.trigger?.matchedSecondaryKeys || [])])];
  const evidence = matchedKeys.length ? matchedKeys.map(escapeHtml).join(', ') : (entry.textEvidence?.length ? entry.textEvidence.map(escapeHtml).join(', ') : 'No configured key text found in the recent visible transcript; macro, regex, or vector triggers may not be represented here.');
  const rules = entry.detailsAvailable
    ? `<details><summary>Activation settings and evidence</summary><ul><li>${entry.constant ? 'Constant: always active' : 'Constant: off'}</li><li>Selective: ${entry.selective ? `on (${selectiveRule})` : 'off'}</li><li>Probability: ${entry.useProbability ? escapeHtml(entry.probability) : 'off'}</li><li>Delay: ${entry.delay || 0} turns${entry.delayUntilRecursion ? ' · until recursion' : ''} · sticky ${entry.sticky || 0} · cooldown ${entry.cooldown || 0}</li><li>Vectorized: ${entry.vectorized ? 'yes' : 'no'}</li><li>Matched keys: ${evidence}</li><li>Placement: ${escapeHtml(entry.position)} · depth ${escapeHtml(entry.depth)}${entry.role ? ` · ${escapeHtml(entry.role)}` : ''}</li></ul></details>`
    : `<details><summary>Activation settings and evidence</summary><p class="meta">This entry's definition isn't reachable through the host's entry lookup (common for entries embedded directly in a character card), so its delay/sticky/cooldown/selective settings aren't known here.</p><ul><li>Matched keys: ${evidence}</li></ul></details>`;
  const contentBlock = entry.content
    ? `<details><summary>View entry content${entry.contentSource === 'generation_breakdown' ? ' (recovered from the last sent prompt)' : ''}</summary><pre>${escapeHtml(entry.content)}</pre></details>`
    : `<p class="meta">Entry text isn't available${entry.detailsAvailable ? '' : ' — the host didn\'t report it, and it wasn\'t found in the last generation either'}.</p>`;
  return `<section class="${entry.usedInGeneration ? 'used' : ''}" data-entry-id="${escapeHtml(entry.id)}">${entry.usedInGeneration ? '<div class="used-tag">Confirmed in generation prompt</div>' : ''}<h3>${escapeHtml(entry.title)}${entry.firstTriggeredForBook ? '<span class="first-trigger">· first trigger for this book</span>' : ''}</h3><div class="meta">${escapeHtml(source)}</div>${triggerBadge(entry, messagesById)}<div class="keys">${(entry.keys || []).map((key) => `<span class="key">${escapeHtml(key)}</span>`).join('') || '<span class="meta">No activation keywords reported</span>'}</div>${entry.secondary?.length ? `<p class="meta">Secondary: ${entry.secondary.map(escapeHtml).join(', ')}</p>` : ''}${rules}${contentBlock}</section>`;
}

function buildChain(entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const children = new Map();
  const roots = [];
  for (const entry of entries) {
    const parentId = entry.trigger?.kind === 'recursion' ? entry.trigger.parentEntryId : null;
    if (parentId && parentId !== entry.id && byId.has(parentId)) {
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(entry);
    } else {
      roots.push(entry);
    }
  }
  return { roots, children };
}

function renderChain(entries, messagesById) {
  const { roots, children } = buildChain(entries);
  const seen = new Set();
  const node = (entry, depth) => {
    if (seen.has(entry.id) || depth > 8) return '';
    seen.add(entry.id);
    const kids = children.get(entry.id) || [];
    return `<div class="chain-node">${entryCard(entry, messagesById)}${kids.length ? `<div class="chain-children">${kids.map((kid) => node(kid, depth + 1)).join('')}</div>` : ''}</div>`;
  };
  return roots.map((entry) => node(entry, 0)).join('') || '<p class="empty">No world-book entries were active in this snapshot.</p>';
}

function renderByBook(entries, messagesById) {
  const groups = new Map();
  for (const entry of entries) {
    const key = entry.book || 'World book';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  return [...groups.entries()].map(([book, list]) => `<div class="book-group"><h3>${escapeHtml(book)} <small>(${list.length})</small></h3>${list.map((entry) => entryCard(entry, messagesById)).join('')}</div>`).join('') || '<p class="empty">No world-book entries were active in this snapshot.</p>';
}

function renderFlat(entries, messagesById) {
  return entries.map((entry) => entryCard(entry, messagesById)).join('') || '<p class="empty">No world-book entries were active in this snapshot.</p>';
}

export function setupLore(ctx) {
  const tab = ctx.ui.registerDrawerTab({ id: 'rpg-lore', title: 'RPG Lore', shortName: 'Lore', description: 'World-book entries active for this chat', keywords: ['lore', 'world book', 'activated entries'], headerTitle: 'RPG Lore' });
  const removeStyle = ctx.dom.addStyle(css);
  const root = document.createElement('main'); root.className = 'rpg-lore'; tab.root.replaceChildren(root);
  let chatId = null, record = null, capturedRecord = null, loading = false, error = '', requestId = 0, viewMode = 'chain', gotoNote = '';
  function request(type, id = chatId) {
    requestId += 1; loading = true; error = ''; render();
    ctx.sendToBackend({ type, chatId: id, requestId });
  }
  const load = (id = chatId) => request('load_lore', id);
  function render() {
    const entries = record?.entries || [];
    const messagesById = record?.messagesById || {};
    const entryKey = (entry) => String(entry.id || `${entry.book || ''}:${entry.title || ''}`).toLowerCase();
    const baseline = new Map((capturedRecord?.entries || []).map((entry) => [entryKey(entry), entry]));
    const current = new Map((record?.mode === 'current' ? entries : []).map((entry) => [entryKey(entry), entry]));
    const added = [...current.keys()].filter((key) => !baseline.has(key)).map((key) => `<p>+ Active now: ${escapeHtml(current.get(key).title)}</p>`);
    const removed = [...baseline.keys()].filter((key) => !current.has(key)).map((key) => `<p>− Missing from current check: ${escapeHtml(baseline.get(key).title)}</p>`);
    const comparison = capturedRecord && record?.mode === 'current' ? `<section><h3>Activation comparison</h3><p class="meta">Compared with the latest post-reply snapshot saved for this chat.</p>${added.concat(removed).join('') || '<p class="meta">No activation differences found.</p>'}</section>` : '';
    // Each activated entry already shows a "Confirmed in generation prompt" tag when it was matched to a
    // saved prompt block (see collectLoreEntries' backfill), so this section only needs to cover what
    // *isn't* already reflected above: the overall recursion-pass count, and any saved block that didn't
    // match a currently-activated entry (e.g. one that's no longer active, or was renamed since).
    const g = record?.generation;
    const generation = g?.available ? `<section><h3>Generation prompt check</h3><p class="meta">Saved prompt breakdown for this reply${g.model ? ` · ${escapeHtml(g.model)}` : ''}${g.provider ? ` via ${escapeHtml(g.provider)}` : ''} · ${entries.filter((entry) => entry.usedInGeneration).length} of ${g.blockCount} Lore block(s) confirmed above.${g.stats?.recursionPassesUsed !== undefined ? ` Recursion passes used: ${escapeHtml(g.stats.recursionPassesUsed)}.` : ''}</p>${g.unmatchedBlocks.length ? `<p class="meta">${g.unmatchedBlocks.length} saved block(s) didn't match a currently-activated entry:</p>${g.unmatchedBlocks.map((block) => `<details><summary>${escapeHtml(block.name)} · ${escapeHtml(block.role)}</summary><pre>${escapeHtml(block.content)}</pre></details>`).join('')}` : ''}</section>` : '';
    const bookCounts = new Map();
    for (const entry of entries) bookCounts.set(entry.book || 'World book', (bookCounts.get(entry.book || 'World book') || 0) + 1);
    const countsLine = entries.length ? `<p class="meta">${[...bookCounts.entries()].map(([book, count]) => `${escapeHtml(book)}: ${count}`).join(' · ')}</p>` : '';
    const viewbar = `<div class="viewbar"><button type="button" data-view="chain" class="${viewMode === 'chain' ? 'on' : ''}">Chain</button><button type="button" data-view="flat" class="${viewMode === 'flat' ? 'on' : ''}">Flat</button><button type="button" data-view="book" class="${viewMode === 'book' ? 'on' : ''}">By book</button></div>`;
    const list = viewMode === 'chain' ? renderChain(entries, messagesById) : viewMode === 'book' ? renderByBook(entries, messagesById) : renderFlat(entries, messagesById);
    const body = error ? `<p>${escapeHtml(error)}</p>` : loading ? '<p class="meta">Loading active world-book entries…</p>' : !chatId ? '<p class="empty">Open a chat to inspect its active lore.</p>' : !entries.length ? '<p class="empty">No world-book entries were active in this snapshot.</p>' : `${countsLine}${viewbar}${gotoNote ? `<p class="goto-note">${escapeHtml(gotoNote)}</p>` : ''}${list}`;
    const snapshot = record?.at ? new Date(record.at).toLocaleString() : '';
    const label = record?.mode === 'captured' ? 'Latest post-reply check' : record?.mode === 'current' ? 'Current activation check' : 'Active Lore';
    root.innerHTML = `<div class="head"><h2>${label} ${record && !loading && !error ? `<small>(${entries.length})</small>` : ''}</h2><button type="button" data-refresh ${loading ? 'disabled' : ''}>${loading ? 'Refreshing…' : 'Check current activation'}</button></div>${snapshot ? `<p class="meta">Checked ${escapeHtml(snapshot)} · message ${escapeHtml(record.messageId || 'not available')}${record.swipeId !== null && record.swipeId !== undefined ? ` · swipe ${escapeHtml(record.swipeId)}` : ''}</p>` : ''}${comparison}${generation}${body}`;
    root.querySelector('[data-refresh]')?.addEventListener('click', () => request('refresh_lore'));
    root.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => { viewMode = button.getAttribute('data-view'); gotoNote = ''; render(); }));
    root.querySelectorAll('[data-goto]').forEach((button) => button.addEventListener('click', () => {
      const id = button.getAttribute('data-goto');
      const el = document.querySelector(`[data-message-id="${CSS.escape ? CSS.escape(id) : id}"]`);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); gotoNote = ''; }
      else gotoNote = 'That message is not currently rendered in the chat view (scroll to it, then try again).';
      render();
    }));
  }
  const unsubBackend = ctx.onBackendMessage((payload) => {
    if (payload?.type === 'state') {
      const nextChat = payload.chatId || null;
      if (nextChat !== chatId) { chatId = nextChat; record = null; capturedRecord = null; loading = false; load(chatId); }
    }
    if (payload?.type === 'lore' && payload.requestId === requestId && (!chatId || payload.chatId === chatId)) { chatId = payload.chatId || chatId; record = payload.record || null; if (record?.mode === 'captured') capturedRecord = record; loading = false; error = ''; render(); }
    if (payload?.type === 'lore_error' && payload.requestId === requestId) { loading = false; error = payload.message || 'Could not load active lore.'; render(); }
  });
  const unsubActivate = tab.onActivate(() => load());
  const unsubEvents = ['MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'SWIPE_EDITED']
    .map((name) => ctx.events.on(name, (payload) => {
      const id = payload?.chatId || chatId;
      if (!id) return;
      chatId = id;
      request('capture_lore', id);
    }))
    .filter((unsubscribe) => typeof unsubscribe === 'function');
  render();
  return () => { unsubBackend(); unsubActivate(); for (const unsubscribe of unsubEvents) unsubscribe(); tab.destroy(); removeStyle(); };
}
