const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const css = `.rpg-notes { color:var(--lumiverse-text,#e8e4dc); background:var(--lumiverse-surface,#171717); padding:16px; font:14px/1.45 system-ui,sans-serif; } .rpg-notes h2 { color:#d9b85f; } .rpg-notes button,.rpg-notes input,.rpg-notes textarea { font:inherit; color:inherit; } .rpg-notes button { background:#303030; border:1px solid #777; border-radius:6px; padding:5px 9px; cursor:pointer; } .rpg-notes input,.rpg-notes textarea { box-sizing:border-box; width:100%; background:#111; border:1px solid #555; border-radius:5px; padding:8px; } .rpg-notes textarea { min-height:45vh; resize:vertical; } .rpg-notes .row { display:flex; gap:8px; margin:10px 0; } .rpg-notes .row > * { flex:1; } .rpg-notes .item { display:block; width:100%; text-align:left; margin:6px 0; } .rpg-notes small,.rpg-notes .muted { opacity:.7; }`;

export function setupNotes(ctx) {
  const tab = ctx.ui.registerDrawerTab({ id: 'rpg-notes', title: 'RPG Notes', shortName: 'Notes', description: 'Private notes for this chat or all chats', keywords: ['notes', 'reminders', 'notebook'], headerTitle: 'RPG Notes' });
  const removeStyle = ctx.dom.addStyle(css);
  const root = document.createElement('main'); root.className = 'rpg-notes'; tab.root.replaceChildren(root);
  let chatId = null, scope = 'chat', notes = [], selectedId = null, query = '', status = '', loadVersion = 0, saveTimer, pendingWrite = null;
  const selected = () => notes.find((note) => note.id === selectedId) || null;
  const load = () => {
    const version = ++loadVersion;
    ctx.sendToBackend({ type: 'load_notes', scope, chatId });
    return version;
  };
  function scheduleSave() {
    status = 'Saving…';
    const statusElement = root.querySelector('[data-note-status]');
    if (statusElement) statusElement.textContent = status;
    clearTimeout(saveTimer);
    pendingWrite = { scope, chatId, notes: JSON.parse(JSON.stringify(notes)) };
    saveTimer = setTimeout(() => {
      if (!pendingWrite) return;
      ctx.sendToBackend({ type: 'save_notes', ...pendingWrite });
      pendingWrite = null;
    }, 250);
  }
  function render() {
    const note = selected();
    const head = `<h2>Notes <small data-note-status>${escapeHtml(status)}</small></h2>`;
    if (note) {
      root.innerHTML = `${head}<div class="row"><button data-back>Back to notes</button><button data-move>Move to ${scope === 'chat' ? 'all chats' : 'this chat'}</button><button data-delete>Delete</button></div><label>Title<input data-title maxlength="200" value="${escapeHtml(note.title)}" placeholder="Title (optional)"></label><p><label>Note<textarea data-body maxlength="50000" placeholder="Write a reminder, NPC detail, or anything you want to keep.">${escapeHtml(note.body)}</textarea></label></p><small>Saved with your private extension data. Notes are never added to the prompt.</small>`;
      root.querySelector('[data-back]').onclick = () => { selectedId = null; render(); };
      root.querySelector('[data-delete]').onclick = () => { notes = notes.filter((item) => item.id !== selectedId); selectedId = null; scheduleSave(); render(); };
      root.querySelector('[data-move]').onclick = () => moveNote(note);
      for (const [selector, key] of [['[data-title]', 'title'], ['[data-body]', 'body']]) root.querySelector(selector).addEventListener('input', (event) => { note[key] = event.currentTarget.value; note.at = Date.now(); scheduleSave(); });
      return;
    }
    const filtered = [...notes].sort((a, b) => (b.at || 0) - (a.at || 0)).filter((item) => `${item.title || ''}\n${item.body || ''}`.toLowerCase().includes(query.toLowerCase()));
    root.innerHTML = `${head}<div class="row"><button data-scope="chat" ${scope === 'chat' ? 'disabled' : ''}>This chat</button><button data-scope="all" ${scope === 'all' ? 'disabled' : ''}>All chats</button><button data-new ${scope === 'chat' && !chatId ? 'disabled' : ''}>+ New note</button></div>${notes.length >= 6 ? `<input data-search type="search" placeholder="Search notes" value="${escapeHtml(query)}">` : ''}<p class="muted">${scope === 'chat' ? (chatId ? 'Private to this chat.' : 'Open a chat to create chat notes.') : 'Private notes available in every chat.'} Notes are never added to the prompt.</p>${filtered.map((item) => `<button class="item" data-note="${escapeHtml(item.id)}"><strong>${escapeHtml((item.title || item.body.split('\n')[0] || 'Untitled note').slice(0, 80))}</strong><br><small>${escapeHtml((item.body || '').replace(/\s+/g, ' ').slice(0, 110))}</small></button>`).join('') || '<p class="muted">No notes yet.</p>'}`;
    root.querySelectorAll('[data-scope]').forEach((button) => button.onclick = () => { scope = button.dataset.scope; notes = []; selectedId = null; query = ''; status = ''; load(); render(); });
    root.querySelector('[data-new]').onclick = () => { const note = { id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, title: '', body: '', at: Date.now() }; notes.unshift(note); selectedId = note.id; scheduleSave(); render(); };
    root.querySelectorAll('[data-note]').forEach((button) => button.onclick = () => { selectedId = button.dataset.note; render(); });
    root.querySelector('[data-search]')?.addEventListener('input', (event) => { query = event.currentTarget.value; render(); const input = root.querySelector('[data-search]'); input?.focus(); input?.setSelectionRange(query.length, query.length); });
  }
  async function moveNote(note) {
    if (scope === 'chat' && !chatId) { status = 'Open a chat before moving this note.'; render(); return; }
    clearTimeout(saveTimer);
    pendingWrite = null;
    const targetScope = scope === 'chat' ? 'all' : 'chat';
    const targetChatId = chatId;
    const sourceScope = scope;
    const sourceNotes = notes.filter((item) => item.id !== note.id);
    const version = ++loadVersion;
    const off = ctx.onBackendMessage((payload) => {
      if (payload?.type !== 'notes' || version !== loadVersion || payload.scope !== targetScope || (payload.chatId || null) !== (targetScope === 'all' ? null : targetChatId)) return;
      off();
      ctx.sendToBackend({ type: 'save_notes', scope: targetScope, chatId: targetChatId, notes: [...payload.notes, note] });
      ctx.sendToBackend({ type: 'save_notes', scope: sourceScope, chatId, notes: sourceNotes });
      notes = [...payload.notes, note]; scope = targetScope; selectedId = null; status = 'Moved.'; render();
    });
    ctx.sendToBackend({ type: 'load_notes', scope: targetScope, chatId: targetChatId });
  }
  const unsubBackend = ctx.onBackendMessage((payload) => {
    if (payload?.type === 'state') {
      const nextChat = payload.chatId || null;
      if (nextChat !== chatId) { chatId = nextChat; if (scope === 'chat') { selectedId = null; notes = []; status = ''; load(); render(); } }
    }
    if (payload?.type === 'notes' && payload.scope === scope && (payload.chatId || null) === (scope === 'all' ? null : chatId)) { notes = payload.notes || []; status = ''; render(); }
    if (payload?.type === 'notes_saved' && payload.scope === scope && (payload.chatId || null) === (scope === 'all' ? null : chatId)) { status = 'Saved.'; const statusElement = root.querySelector('[data-note-status]'); if (statusElement) statusElement.textContent = status; }
    if (payload?.type === 'notes_error') { status = payload.message || 'Could not save notes.'; const statusElement = root.querySelector('[data-note-status]'); if (statusElement) statusElement.textContent = status; }
  });
  render();
  return () => {
    clearTimeout(saveTimer);
    if (pendingWrite) ctx.sendToBackend({ type: 'save_notes', ...pendingWrite });
    pendingWrite = null;
    unsubBackend(); tab.destroy(); removeStyle();
  };
}
