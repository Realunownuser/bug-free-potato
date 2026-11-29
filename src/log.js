const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const css = `.rpg-log { color:var(--lumiverse-text,#e8e4dc); background:var(--lumiverse-surface,#171717); padding:16px; font:14px/1.45 system-ui,sans-serif; } .rpg-log h2,.rpg-log h3 { color:#d9b85f; } .rpg-log section { border:1px solid color-mix(in srgb,#d9b85f 35%,transparent); border-radius:8px; padding:10px; margin:10px 0; } .rpg-log .meta { opacity:.72; } .rpg-log .head { display:flex; justify-content:space-between; align-items:center; gap:8px; } .rpg-log .stats { display:flex; flex-wrap:wrap; gap:8px; } .rpg-log details { margin-top:8px; } .rpg-log ul { margin:5px 0; padding-left:20px; } .rpg-log .empty { opacity:.7; } .rpg-log .filters { display:flex; flex-wrap:wrap; gap:10px; align-items:center; } .rpg-log .filters input[type=search] { flex:1 1 220px; color:inherit; background:#111; border:1px solid #555; border-radius:5px; padding:7px; } .rpg-log button { color:inherit; background:#303030; border:1px solid #777; border-radius:6px; padding:5px 9px; cursor:pointer; } .rpg-log button:disabled { opacity:.5; cursor:default; }`;

export function setupLog(ctx) {
  const tab = ctx.ui.registerDrawerTab({ id: 'rpg-log', title: 'RPG Log', shortName: 'Log', description: 'RPG state history and turn changes', keywords: ['history', 'turn log', 'changes'], headerTitle: 'RPG Log' });
  const removeStyle = ctx.dom.addStyle(css);
  const root = document.createElement('main'); root.className = 'rpg-log'; tab.root.replaceChildren(root);
  let turns = [], loading = true, chatId = null, query = '', changesOnly = false, confirmUndo = false, undoPending = false, notice = '';
  function applyFilters() {
    const term = query.trim().toLowerCase();
    root.querySelectorAll('[data-log-row]').forEach((row) => {
      row.hidden = (changesOnly && row.dataset.hasChanges !== 'true') || (term && !row.dataset.searchable.includes(term));
    });
  }
  function render() {
    const body = loading ? '<p class="meta">Loading RPG history…</p>' : !turns.length ? '<p class="empty">No RPG state blocks were found in this chat.</p>' : turns.map((turn, index) => {
      const changes = (turn.changes || []).map((change) => `<li><strong>${escapeHtml(change.label)}</strong>${change.before !== undefined ? `: ${escapeHtml(change.before)}` : ''}${change.after !== undefined ? ` → ${escapeHtml(change.after)}` : ''}</li>`).join('');
      const stats = `<div class="stats"><span>HP ${escapeHtml(turn.player.hp)}</span><span>MP ${escapeHtml(turn.player.mp)}</span><span>Coin ${escapeHtml(turn.player.coin)}</span><span>${escapeHtml(turn.combat)}</span></div>`;
      const searchable = [turn.when, turn.location, turn.player.name, turn.combat, ...(turn.changes || []).flatMap((change) => [change.label, change.before, change.after])].join(' ');
      return `<section data-log-row data-searchable="${escapeHtml(searchable.toLowerCase())}" data-has-changes="${turn.changes?.length ? 'true' : 'false'}"><div class="head"><strong>${escapeHtml(turn.when)}</strong><span class="meta">${escapeHtml(turn.location)}</span></div><p class="meta">${escapeHtml(turn.player.name || 'Player')}</p>${stats}${changes ? `<details ${index === 0 ? 'open' : ''}><summary>${turn.changes.length} change${turn.changes.length === 1 ? '' : 's'}</summary><ul>${changes}</ul></details>` : '<p class="meta">No tracked changes from the previous block.</p>'}<small class="meta">Message ${escapeHtml(turn.messageId || 'unavailable')}${turn.swipeId !== null && turn.swipeId !== undefined ? ` · swipe ${escapeHtml(turn.swipeId)}` : ''}</small></section>`;
    }).join('');
    const undo = confirmUndo ? `<section><h3>Restore previous RPG state?</h3><p>This replaces the latest RPG block with the preceding saved block. The surrounding reply stays in place.</p><button type="button" data-confirm-undo ${undoPending ? 'disabled' : ''}>${undoPending ? 'Restoring…' : 'Confirm restore'}</button> <button type="button" data-cancel-undo ${undoPending ? 'disabled' : ''}>Cancel</button></section>` : '';
    root.innerHTML = `<h2>RPG Log <small class="meta">${loading ? '' : `(${turns.length} turns)`}</small></h2><p class="meta">The latest 30 RPG state blocks, newest first. Changes are derived from saved blocks.</p>${notice ? `<p class="meta">${escapeHtml(notice)}</p>` : ''}${turns.length > 1 && !loading ? `<div class="filters"><input type="search" data-filter placeholder="Search locations, characters, or changes" value="${escapeHtml(query)}"><label><input type="checkbox" data-changes-only ${changesOnly ? 'checked' : ''}> Changed turns only</label><button type="button" data-undo ${undoPending ? 'disabled' : ''}>Restore previous state</button></div>` : ''}${undo}${body}`;
    root.querySelector('[data-filter]')?.addEventListener('input', (event) => { query = event.currentTarget.value; applyFilters(); });
    root.querySelector('[data-changes-only]')?.addEventListener('change', (event) => { changesOnly = event.currentTarget.checked; applyFilters(); });
    root.querySelector('[data-undo]')?.addEventListener('click', () => { confirmUndo = true; render(); });
    root.querySelector('[data-confirm-undo]')?.addEventListener('click', () => {
      if (!chatId || undoPending) return;
      undoPending = true; notice = ''; render();
      ctx.sendToBackend({ type: 'restore_previous_turn', chatId });
    });
    root.querySelector('[data-cancel-undo]')?.addEventListener('click', () => { confirmUndo = false; render(); });
    applyFilters();
  }
  const unsubBackend = ctx.onBackendMessage((payload) => {
    if (payload?.type === 'state') { turns = payload.history || []; chatId = payload.chatId || null; loading = false; undoPending = false; confirmUndo = false; render(); }
    if (payload?.type === 'history_restored') { undoPending = false; confirmUndo = false; notice = 'Restored the preceding RPG state.'; render(); }
    if (payload?.type === 'error' && undoPending) { undoPending = false; notice = payload.message || 'Could not restore the preceding RPG state.'; render(); }
  });
  const unsubActivate = tab.onActivate(() => ctx.sendToBackend({ type: 'scan' }));
  render();
  return () => { unsubBackend(); unsubActivate(); tab.destroy(); removeStyle(); };
}
