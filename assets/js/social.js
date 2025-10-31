
// Import encryption helpers (Web Crypto wrapper)
const script = document.createElement('script');
script.src = 'assets/js/chat-crypto.js';
document.head.appendChild(script);

function getSharedSecret(userId1, userId2) {
  // Deterministic shared secret string based on sorted user IDs
  return [String(userId1), String(userId2)].sort().join(':');
}

// Social module: activates Friends and Chats pages using localStorage (Mongo-ready adapter)
// Data schema (v1):
//   friends: [{id, name, avatar, playing, online}]
//   requests: [{id, name, avatar}]
//   chats: [{id, friendId, from: 'me'|'them', text, ts}]
//   ui: { currentThread: friendId|null, lastRead: { [friendId]: ts } }

(function(){
  // Optional backend API integration (fallback to localStorage when offline)
  const computeBase = (()=>{
    if(window.API && window.API.base) return window.API.base;
    if(window.API_BASE) return window.API_BASE;
    try {
      const origin = location.origin || '';
      if(/^https?:/.test(origin)) return origin.replace(/\/$/, '') + '/api';
    } catch(_) {}
    return 'http://localhost:5050/api';
  })();
  const API = { base: computeBase, online: false };
  const authHeaders = ()=>{
    try{
      // Check both token locations: auth_token_v1 and the API.token() function
      let t = localStorage.getItem('auth_token_v1');
      if(!t && window.API && typeof window.API.token === 'function'){
        t = window.API.token();
      }
      return t ? { 'Authorization': 'Bearer ' + t } : {};
    }catch(e){ return {}; }
  };
  async function apiHealth(){
    try {
      const ctl = new AbortController();
      const t = setTimeout(()=>ctl.abort(), 1500);
      const r = await fetch(API.base + '/health', { signal: ctl.signal });
      clearTimeout(t);
      API.online = !!(r.ok);
    } catch(e){ API.online = false; }
    return API.online;
  }
  const K = {
    friends: 'social_friends_v1',
    requests: 'social_requests_v1',
    chats: 'social_chats_v1',
    ui: 'social_ui_v1'
  };

  function now(){ return Date.now(); }
  function get(key, def){ try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch(e){ return def; } }
  function set(key, val){ localStorage.setItem(key, JSON.stringify(val)); }
  function readChats(){ return get(K.chats, []); }
  function writeChats(list){ set(K.chats, list); }
  function getThreadLocal(friendId){
    // Get messages for a specific friend from localStorage
    return readChats().filter(m => m.friendId === friendId);
  }
  function replaceThreadLocal(friendId, messages){
    const rest = readChats().filter(m => m.friendId !== friendId);
    const normalized = (messages || []).map(m => Object.assign({}, m, { friendId, ts: m.ts || now() }));
    writeChats(rest.concat(normalized));
  }
  function appendMessageLocal(friendId, message){
    const list = readChats();
    list.push(Object.assign({}, message, { friendId, ts: message.ts || now() }));
    writeChats(list);
  }




  function fmtTime(ts){
    const diff = Math.floor((now()-ts)/60000);
    if(diff < 1) return 'now';
    if(diff < 60) return diff+'m';
    const h = Math.floor(diff/60); if(h<24) return h+'h';
    const d = Math.floor(h/24); return d+'d';
  }

  function fmtClock(ts){
    if(!ts) return '';
    try {
      const d = new Date(ts);
      if(Number.isNaN(d.getTime())) return '';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch(e){
      return '';
    }
  }

  function getFriendById(id){ return get(K.friends, []).find(f=>f.id===id); }
  // Load joined groups from community page localStorage keys
  function loadJoinedGroups(){ try { return JSON.parse(localStorage.getItem('pet_groups_joined_v1')) || []; } catch(e){ return []; } }

  // Extended friend lookup: supports friends and joined groups.
  // Group thread ids are stored as 'group:<groupId>' to avoid id collisions with user ids.
  function getFriendByIdExtended(id){
    if(!id) return null;
    // If id is stored as 'group:<id>' or plain group id, normalize
    if(String(id).startsWith('group:')){
      const gid = String(id).slice(6);
      const g = loadJoinedGroups().find(x=>x.id===gid);
      if(g) return { id: 'group:'+g.id, name: g.name, avatar: g.img||'assets/img/profile.png', isGroup: true };
    }
    // plain group id match
    const gplain = loadJoinedGroups().find(x=>x.id===id);
    if(gplain) return { id: 'group:'+gplain.id, name: gplain.name, avatar: gplain.img||'assets/img/profile.png', isGroup: true };
    // fallback to friend
    return get(K.friends, []).find(f=>f.id===id) || null;
  }
  
  async function getThread(friendId){
    // Only fetch from API, do not use localStorage fallback
    if(typeof API !== 'undefined' && API.messages){
      try {
        const messages = await API.messages(friendId);
        // Decrypt messages if possible
        const currentUser = window.API && typeof window.API.getUser === 'function' ? window.API.getUser() : null;
        const secret = currentUser ? getSharedSecret(currentUser.id, friendId) : null;
        const out = [];
        for(const m of (messages || [])){
          const copy = { ...m };
          if(copy.text && copy.encrypted && secret && window.decryptMessage){
            try { copy.text = await window.decryptMessage(copy.text, secret); } catch(e){ copy.text = '[decryption failed]'; }
          }
          out.push(copy);
        }
        return out;
      } catch(e){
        console.warn('Failed to fetch messages from API:', e);
        return [];
      }
    }
    return [];
  }
  
  async function addMessage(friendId, from, text, overrideFromName){
    // Only send to API, do not use localStorage fallback
    const idStr = String(friendId || '');
    const isGroup = idStr.startsWith('group:');
    const currentUser = window.API && typeof window.API.getUser === 'function' ? window.API.getUser() : null;
    const computedName = overrideFromName || (isGroup ? (from === 'me' ? (currentUser?.name || currentUser?.email || 'You') : 'Member') : undefined);
    if(API.online && from === 'me'){
      try {
        // Encrypt message before sending
        const secret = currentUser ? getSharedSecret(currentUser.id, friendId) : null;
        let encryptedText = text;
        if(secret && window.encryptMessage){
          encryptedText = await window.encryptMessage(text, secret);
        }
        const payload = { text: encryptedText, ts: now(), encrypted: true };
        if(isGroup && computedName) payload.fromName = computedName;
        const headers = Object.assign({ 'Content-Type':'application/json' }, authHeaders());
        const r = await fetch(`${API.base}/chats/${encodeURIComponent(friendId)}/messages`, { method:'POST', headers, body: JSON.stringify(payload) });
        if(r.ok){
          const saved = await r.json();
          // Decrypt after sending for local display
          if(saved.text && saved.encrypted && secret && window.decryptMessage){
            try { saved.text = await window.decryptMessage(saved.text, secret); } catch(e) { saved.text = '[decryption failed]'; }
          }
          return saved;
        }
        if(r.status === 401) API.online = false;
      } catch(e){ API.online = false; }
    }
    return null;
  }

  // FRIENDS PAGE
  function initFriendsPage(){
  // seed(); // no-op by default: do not prefill demo data
  const grid = document.querySelector('.page-friends .uk-grid.uk-child-width-1-2\\@m, .page-friends .uk-grid.uk-child-width-1-2');
    const reqList = document.querySelector('.page-friends .friend-requests-list');
    const searchInput = document.querySelector('.page-friends .widjet__body .search__input input');

    function renderFriends(filter=''){
      if(!grid) return;
      const friends = get(K.friends, []).filter(f => f.name.toLowerCase().includes(filter.toLowerCase()));
      grid.innerHTML = friends.map(f => `
        <div>
          <div class="user-item ${f.online?'--active':''}" data-id="${f.id}">
            <div class="user-item__avatar"><img src="${f.avatar}" alt="${f.name}"></div>
            <div class="user-item__box">
              <div class="user-item__name"><a href="#" data-open-chat>${f.name}</a></div>
              <div class="user-item__playing">Playing<b>${f.playing || ''}</b></div>
            </div>
            <div class="user-item__more"><a class="ico_more" href="#" title="More"></a></div>
          </div>
        </div>`).join('');
    }

    function renderRequests(){
      if(!reqList) return;
      const reqs = get(K.requests, []);
      reqList.innerHTML = reqs.length? reqs.map(r=>`
        <li class="friend-requests-item" data-id="${r.id}">
          <div class="friend-requests-item__avatar"><img src="${r.avatar}" alt="${r.name}"></div>
          <div class="friend-requests-item__name">${r.name}</div>
          <div class="friend-requests-item__action">
            <button class="confirm ico_tick-circle" type="button" title="Confirm"></button>
            <button class="reject ico_trash" type="button" title="Reject"></button>
          </div>
        </li>`).join('') : '<li class="uk-text-muted uk-padding-small">No pending requests</li>';
    }

    renderFriends();
    renderRequests();

    // Search filter
    searchInput && searchInput.addEventListener('input', (e)=> renderFriends(e.target.value));

    // Open chat on friend click
    grid && grid.addEventListener('click', (e)=>{
      const link = e.target.closest('[data-open-chat]');
      if(!link) return;
      e.preventDefault();
      const userItem = e.target.closest('.user-item');
      const friendId = userItem?.getAttribute('data-id');
      const ui = get(K.ui, {currentThread:null, lastRead:{}});
      ui.currentThread = friendId; set(K.ui, ui);
      window.location.href = '06_chats.html';
    });

    // Handle requests
    reqList && reqList.addEventListener('click', (e)=>{
      const li = e.target.closest('.friend-requests-item');
      if(!li) return;
      const id = li.getAttribute('data-id');
      if(e.target.closest('.confirm')){
        const reqs = get(K.requests, []);
        const idx = reqs.findIndex(x=>x.id===id);
        if(idx>-1){
          const r = reqs.splice(idx,1)[0];
          set(K.requests, reqs);
          const friends = get(K.friends, []);
          const newFriendId = 'u'+(friends.length+1);
          friends.push({id:newFriendId, name:r.name, avatar:r.avatar, playing:'', online:true});
          set(K.friends, friends);
          renderFriends(); renderRequests();
        }
      }
      if(e.target.closest('.reject')){
        const reqs = get(K.requests, []);
        set(K.requests, reqs.filter(x=>x.id!==id));
        renderRequests();
      }
    });
  }

  // CHATS PAGE
  async function initChatsPage(){
    await apiHealth();
    // Fetch friends from API if available
    if(API.online){
      try {
        const r = await fetch(`${API.base}/friends`, { headers: authHeaders() });
        if(r.ok){
          const data = await r.json();
          if(Array.isArray(data) && data.length){
            const formatted = data.map(f=>({
              id: f.friendId || f.id || f._id,
              name: f.name || f.displayName || f.email || 'Friend',
              avatar: f.avatar || 'assets/img/profile.png',
              playing: f.playing || '',
              online: true
            })).filter(f=>f.id);
            if(formatted.length){ set(K.friends, formatted); }
          }
        } else if(r.status === 401){
          API.online = false;
        }
      } catch(e){ API.online = false; }
    }
  const usersUl = document.querySelector('.page-chats .chat-user-list__body ul');
    const searchInput = document.querySelector('.page-chats .chat-user-list__search input');
    const head = document.querySelector('.page-chats .chat-messages-head');
    const body = document.querySelector('.page-chats .chat-messages-body');
    const input = document.querySelector('.page-chats .chat-messages-input');
    const form = document.querySelector('.page-chats .chat-messages-footer form');
    const textarea = document.querySelector('.page-chats .chat-messages-input');
    const typingHint = document.querySelector('.page-chats .typing-hint');

  // Cache of last messages for preview in sidebar
  let lastByIdCache = {};

    // Enhance: auto-resize textarea & fake typing indicator when friend responds offline
    const composer = document.querySelector('.page-chats .chat-messages-form.enhanced');
    function updateComposerState(){
      if(!textarea || !composer) return;
      const val = textarea.value.trim();
      composer.classList.toggle('is-empty', val.length === 0);
    }
    if(textarea){
      textarea.addEventListener('input', ()=>{
        textarea.style.height = 'auto';
        const max = 150;
        textarea.style.height = Math.min(textarea.scrollHeight, max) + 'px';
        updateComposerState();
      });
      textarea.addEventListener('keydown', (e)=>{
        // Enter to send, Shift+Enter for newline
        if(e.key === 'Enter' && !e.shiftKey){
          e.preventDefault();
          form?.dispatchEvent(new Event('submit', {cancelable:true, bubbles:true}));
        }
      });
      updateComposerState();
    }

    function showTyping(){ if(!typingHint) return; if(typingHint.children.length===0){ typingHint.innerHTML='<span></span><span></span><span></span>'; } typingHint.classList.add('is-visible'); }
    function hideTyping(){ typingHint && typingHint.classList.remove('is-visible'); }

    function unreadCount(friendId){
      const ui = get(K.ui, {currentThread:null, lastRead:{}});
      const last = ui.lastRead?.[friendId] || 0;
      // For group threads count any message not from 'me' as unread
      return getThreadLocal(friendId).filter(m=> (m.from !== 'me') && m.ts>last).length;
    }

    async function preloadLastMessages(ids){
      const currentUser = window.API && typeof window.API.getUser === 'function' ? window.API.getUser() : null;
      const map = {};
      for(const id of ids){
        try {
          const msgs = await API.messages(id);
          const last = (msgs || []).sort((a,b)=> b.ts - a.ts)[0];
          if(last){
            const secret = currentUser ? getSharedSecret(currentUser.id, id) : null;
            let previewText = last.text;
            if(last.encrypted && secret && window.decryptMessage){
              try { previewText = await window.decryptMessage(previewText, secret); } catch(e){ previewText = '[decryption failed]'; }
            }
            map[id] = { ...last, text: previewText };
          }
        } catch(e){ /* ignore */ }
      }
      lastByIdCache = map;
    }

    async function renderUsers(filter=''){
      if(!usersUl) return;
      const friends = get(K.friends, []);
      const groups = loadJoinedGroups() || [];
      // build unified list: groups first (mapped to id 'group:<id>'), then friends
      const items = [];
      groups.forEach(g=> items.push({ id: 'group:'+g.id, name: g.name, avatar: g.img||'assets/img/profile.png', isGroup: true }));
      friends.forEach(f=> items.push(Object.assign({}, f, { isGroup: false })));
      // Preload last messages from backend (once) if cache empty
      if(Object.keys(lastByIdCache).length === 0){
        const ids = items.map(i=>i.id);
        await preloadLastMessages(ids);
      }
      const list = items
        .filter(i=>i.name.toLowerCase().includes(filter.toLowerCase()))
        .map(i=>{
          const last = lastByIdCache[i.id];
          const count = unreadCount(i.id);
          return `<li>
            <div class="user-item ${i.isGroup? '--group':''} ${(i.online?'--active':'')}" data-id="${i.id}" data-open-thread>
              <div class="user-item__avatar"><img src="${i.avatar}" alt="${i.name}"></div>
              <div class="user-item__desc">
                <div class="user-item__name"><a href="#">${i.name}${i.isGroup? ' <small>(Group)</small>':''}</a></div>
                <div class="user-item__text">${last? (last.from==='me'?'You: ':'')+last.text : '&nbsp;'}</div>
              </div>
              <div class="user-item__info">
                <div class="user-item__time">${last? fmtTime(last.ts): ''}</div>
                ${count? `<div class="user-item__count">${count}</div>`: ''}
              </div>
            </div>
          </li>`;
        }).join('');
      usersUl.innerHTML = list || '<li class="uk-text-muted uk-padding-small">No conversations yet</li>';
    }

    function setHeader(friend){
      if(!head || !friend) return;
      const nameEl = head.querySelector('.user-item__name');
      const imgEl = head.querySelector('.user-item__avatar img');
      if(nameEl) nameEl.textContent = friend.name;
      if(imgEl) imgEl.src = friend.avatar;
    }

    function markRead(friendId){
      const ui = get(K.ui, {currentThread:null, lastRead:{}});
      ui.lastRead = ui.lastRead || {}; ui.lastRead[friendId] = now();
      set(K.ui, ui);
    }

    async function renderThread(friendId, scrollBehavior = 'top'){
      if(!body) return;
      if(!friendId){
        body.innerHTML = '<div class="chat-messages-empty">Select a conversation to get started</div>';
        return;
      }
      const friend = getFriendByIdExtended(friendId) || getFriendById(friendId);
      setHeader(friend);
      const msgs = await getThread(friendId);
      const currentUser = (window.API && typeof window.API.getUser === 'function') ? window.API.getUser() : null;
  // Avatars suppressed per request; keep logic placeholders if re-enabled later.
      // Build grouped message HTML
      const htmlParts = [];
      for(let i=0;i<msgs.length;i++){
        const m = msgs[i];
        const prev = msgs[i-1];
        const next = msgs[i+1];
        const isYou = m.from === 'me';
        const samePrev = prev && prev.from === m.from && (m.ts - prev.ts) < 5*60*1000;
        const sameNext = next && next.from === m.from && (next.ts - m.ts) < 5*60*1000;
        const groupPos = !samePrev && sameNext ? 'start' : (samePrev && sameNext ? 'middle' : (samePrev && !sameNext ? 'end' : 'solo'));
        const showAvatar = !samePrev; // show avatar on first in a sequence (start or solo)
        const showMeta = (groupPos === 'start' || groupPos === 'solo');
        const sender = m.fromName || (isYou? 'You' : 'Member');
        const timeLabel = fmtClock(m.ts);
        const avatarSrc = friend && friend.isGroup && !isYou ? (friend.avatar || 'assets/img/profile.png') : (isYou ? (currentUser?.avatar || 'assets/img/profile.png') : (friend?.avatar || 'assets/img/profile.png'));
        const avatarMarkup = showAvatar ? `<div class="messages-item__avatar"><img src="${avatarSrc}" alt="${sender}"></div>` : `<div class="messages-item__avatar-spacer"></div>`;
        const metaParts = [];
        if(friend && friend.isGroup && sender){ metaParts.push(`<strong>${sender}</strong>`); }
        if(timeLabel){ metaParts.push(`<span>${timeLabel}</span>`); }
        const meta = showMeta && metaParts.length ? `<div class="messages-item__meta">${metaParts.join('<span class=\"messages-item__dot\"></span>')}</div>` : '';
        const baseCls = `messages-item ${isYou?'--your-message':'--friend-message'} group-${groupPos}`;
        const avatarHtml = avatarMarkup;
        htmlParts.push(`
          <div class="${baseCls}">
            ${avatarHtml}
            <div class="messages-item__bubble">
              ${meta}
              <div class="messages-item__text">${m.text}</div>
            </div>
            
          </div>`);
      }
      body.innerHTML = htmlParts.join('');
      if(scrollBehavior === 'bottom'){
        body.scrollTop = body.scrollHeight;
      } else if(scrollBehavior === 'top'){
        body.scrollTop = 0;
      }
      markRead(friendId);
    }

    async function open(friendId){
      const ui = get(K.ui, {currentThread:null, lastRead:{}});
      ui.currentThread = friendId; set(K.ui, ui);
      renderUsers(searchInput?.value||'');
      await renderThread(friendId, 'top');
    }

    // initial render
    let ui = get(K.ui, {currentThread:null, lastRead:{}});
    await renderUsers();
    // If a currentThread is set, open it and clear after
    if(ui.currentThread) {
      await open(ui.currentThread);
      // Clear after opening so next visit doesn't auto-open
      ui.currentThread = null;
      set(K.ui, ui);
    } else {
      if(body){ body.innerHTML = '<div class="chat-messages-empty">No messages yet. Start a conversation.</div>'; }
    }

    // events
    searchInput && searchInput.addEventListener('input', (e)=> renderUsers(e.target.value));
    usersUl && usersUl.addEventListener('click', async (e)=>{
      const item = e.target.closest('[data-open-thread]');
      if(!item) return;
      const fid = item.getAttribute('data-id');
      await open(fid);
      // Also trigger mobile thread view if helper exists
      if(window.matchMedia('(max-width: 959px)').matches){ document.body.classList.add('chat-mobile-thread'); }
    });
    form && form.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const text = (textarea?.value||input?.value||'').trim(); if(!text) return;
      const fid = get(K.ui, {currentThread:null}).currentThread; if(!fid) return;
      await addMessage(fid, 'me', text);
      if(textarea){ textarea.value=''; textarea.style.height='auto'; }
      if(input) input.value='';
      updateComposerState();
  await renderThread(fid, 'bottom');
  // Update last message cache
  await preloadLastMessages([fid]);
  await renderUsers(searchInput?.value||'');
    });
  }

  // Router
  document.addEventListener('DOMContentLoaded', async function(){
    if(document.body.classList.contains('page-friends')) initFriendsPage();
    if(document.body.classList.contains('page-chats')) await initChatsPage();
  });
})();
