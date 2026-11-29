const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const css = `.rpg-lore { color:var(--lumiverse-text,#e8e4dc); background:var(--lumiverse-surface,#171717); padding:16px; font:14px/1.45 system-ui,sans-serif; } .rpg-lore h2,.rpg-lore h3 { color:#d9b85f; } .rpg-lore .head { display:flex; align-items:center; justify-content:space-between; gap:10px; } .rpg-lore button { color:inherit; background:#303030; border:1px solid #777; border-radius:6px; padding:5px 9px; cursor:pointer; } .rpg-lore section { border:1px solid color-mix(in srgb,#d9b85f 35%,transparent); border-radius:8px; padding:10px; margin:10px 0; } .rpg-lore .meta,.rpg-lore .empty { opacity:.72; } .rpg-lore .keys { display:flex; flex-wrap:wrap; gap:5px; margin:8px 0; } .rpg-lore .key { border:1px solid #777; border-radius:12px; padding:1px 7px; font-size:.88em; } .rpg-lore .used { border-left:4px solid #79c9a2; } .rpg-lore .used-tag { color:#9de3ba; font-size:.8em; text-transform:uppercase; letter-spacing:.08em; } .rpg-lore pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:45vh; overflow:auto; font:inherit; }`;

export function setupLore(ctx) {
  const tab = ctx.ui.registerDrawerTab({ id: 'rpg-lore', title: 'RPG Lore', shortName: 'Lore', description: 'World-book entries active for this chat', keywords: ['lore', 'world book', 'activated entries'], headerTitle: 'RPG Lore' });
  const removeStyle = ctx.dom.addStyle(css);
  const root = document.createElement('main'); root.className = 'rpg-lore'; tab.root.replaceChildren(root);
  let chatId = null, record = null, capturedRecord = null, loading = false, error = '', requestId = 0;
  function request(type, id = chatId) {
    requestId += 1; loading = true; error = ''; render();
    ctx.sendToBackend({ type, chatId: id, requestId });
  }
  const load = (id = chatId) => request('load_lore', id);
  function render() {
    const entries = record?.entries || [];
    const entryKey = (entry) => String(entry.id || `${entry.book || ''}:${entry.title || ''}`).toLowerCase();
    const baseline = new Map((capturedRecord?.entries || []).map((entry) => [entryKey(entry), entry]));
    const current = new Map((record?.mode === 'current' ? entries : []).map((entry) => [entryKey(entry), entry]));
    const added = [...current.keys()].filter((key) => !baseline.has(key)).map((key) => `<p>+ Active now: ${escapeHtml(current.get(key).title)}</p>`);
    const removed = [...baseline.keys()].filter((key) => !current.has(key)).map((key) => `<p>− Missing from current check: ${escapeHtml(baseline.get(key).title)}</p>`);
    const comparison = capturedRecord && record?.mode === 'current' ? `<section><h3>Activation comparison</h3><p class="meta">Compared with the latest post-reply snapshot saved for this chat. This shows entry differences, not the exact recursion path used by generation.</p>${added.concat(removed).join('') || '<p class="meta">No activation differences found.</p>'}</section>` : '';
    const generation = record?.generation?.available ? `<section><h3>Generation prompt Lore</h3><p class="meta">Saved prompt breakdown for this reply${record.generation.model ? ` Â· ${escapeHtml(record.generation.model)}` : ''}${record.generation.provider ? ` via ${escapeHtml(record.generation.provider)}` : ''}. Entry text matches identify Lore present in resolved world-info blocks; the host does not expose per-entry recursion edges.</p>${record.generation.stats?.recursionPassesUsed !== undefined ? `<p>Recursion passes: ${escapeHtml(record.generation.stats.recursionPassesUsed)}</p>` : ''}<p>${entries.filter((entry) => entry.usedInGeneration).length} entry text match(es) across ${record.generation.worldInfoBlocks.length} saved block(s).</p>${record.generation.worldInfoBlocks.map((block) => `<details><summary>${escapeHtml(block.name)} Â· ${escapeHtml(block.role)}</summary><pre>${escapeHtml(block.content)}</pre></details>`).join('') || '<p class="meta">No world-info blocks are present in this saved prompt.</p>'}</section>` : '';
    const body = error ? `<p>${escapeHtml(error)}</p>` : loading ? '<p class="meta">Loading active world-book entries…</p>' : !chatId ? '<p class="empty">Open a chat to inspect its active lore.</p>' : !entries.length ? '<p class="empty">No world-book entries were active in this snapshot.</p>' : entries.map((entry) => {
      const source = [entry.book, entry.bookSource ? `attached to ${entry.bookSource}` : '', entry.source === 'vector' ? `vector activation${Number.isFinite(entry.score) ? ` · score ${entry.score.toFixed(3)}` : ''}` : 'keyword activation'].filter(Boolean).join(' · ');
      const selectiveRule = ['all secondary keys must match', 'no secondary keys may match', 'any secondary key may match', 'not all secondary keys may match'][entry.selectiveLogic] || 'secondary-key rule';
      const evidence = entry.textEvidence?.length ? entry.textEvidence.map(escapeHtml).join(', ') : 'No configured key text found in the recent visible transcript; macro, regex, vector, and recursive triggers may not be represented here.';
      const rules = `<details><summary>Activation settings and evidence</summary><ul><li>${entry.constant ? 'Constant: always active' : 'Constant: off'}</li><li>Selective: ${entry.selective ? `on (${selectiveRule})` : 'off'}</li><li>Probability: ${entry.useProbability ? escapeHtml(entry.probability) : 'off'}</li><li>Delay: ${entry.delay || 0} turns${entry.delayUntilRecursion ? ' · until recursion' : ''} · sticky ${entry.sticky || 0} · cooldown ${entry.cooldown || 0}</li><li>Vectorized: ${entry.vectorized ? 'yes' : 'no'}</li><li>Transcript text evidence (heuristic): ${evidence}</li><li>Placement: ${escapeHtml(entry.position)} · depth ${escapeHtml(entry.depth)}${entry.role ? ` · ${escapeHtml(entry.role)}` : ''}</li></ul></details>`;
      return `<section class="${entry.usedInGeneration ? 'used' : ''}">${entry.usedInGeneration ? '<div class="used-tag">Text matched in generation prompt</div>' : ''}<h3>${escapeHtml(entry.title)}</h3><div class="meta">${escapeHtml(source)}</div><div class="keys">${(entry.keys || []).map((key) => `<span class="key">${escapeHtml(key)}</span>`).join('') || '<span class="meta">No activation keywords reported</span>'}</div>${entry.secondary?.length ? `<p class="meta">Secondary: ${entry.secondary.map(escapeHtml).join(', ')}</p>` : ''}${rules}${entry.content ? `<details><summary>View entry content</summary><pre>${escapeHtml(entry.content)}</pre></details>` : '<p class="meta">Entry text is unavailable.</p>'}</section>`;
    }).join('');
    const snapshot = record?.at ? new Date(record.at).toLocaleString() : '';
    const label = record?.mode === 'captured' ? 'Latest post-reply check' : record?.mode === 'current' ? 'Current activation check' : 'Active Lore';
    root.innerHTML = `<div class="head"><h2>${label} ${record && !loading && !error ? `<small>(${entries.length})</small>` : ''}</h2><button type="button" data-refresh ${loading ? 'disabled' : ''}>${loading ? 'Refreshing…' : 'Check current activation'}</button></div>${snapshot ? `<p class="meta">Checked ${escapeHtml(snapshot)} · message ${escapeHtml(record.messageId || 'not available')}${record.swipeId !== null && record.swipeId !== undefined ? ` · swipe ${escapeHtml(record.swipeId)}` : ''}</p>` : ''}<p class="meta">The live activation check reruns the world-book pipeline. The saved prompt breakdown shows resolved Lore text actually sent to the model when available.</p>${comparison}${generation}${body}`;
    root.querySelector('[data-refresh]')?.addEventListener('click', () => request('refresh_lore'));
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
