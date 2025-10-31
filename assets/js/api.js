// Simple API client storing JWT in localStorage
(function(){
  // Choose API base dynamically: use local server in dev, Vercel serverless path in prod
  const isLocal = /localhost|127\.0\.0\.1|192\.168\.|10\./.test(location.hostname);
  const BASE = isLocal ? (window.API_BASE || 'http://localhost:5050/api') : '/api';
  const KEY = 'auth_token_v1';
  const USER_KEY = 'auth_user_v1';
  function token(){ return localStorage.getItem(KEY); }
  function setToken(t){ t? localStorage.setItem(KEY,t) : localStorage.removeItem(KEY); }
  function setUser(u){ u? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); }
  function getUser(){ try{ return JSON.parse(localStorage.getItem(USER_KEY)); }catch(e){ return null; } }
  async function req(path, opts={}){
    const headers = Object.assign({ 'Content-Type':'application/json' }, opts.headers||{});
    const t = token(); if(t) headers['Authorization'] = 'Bearer ' + t;
    let r;
    try {
      r = await fetch(BASE + path, Object.assign({}, opts, { headers }));
    } catch (netErr) {
      throw new Error('Failed to reach API at ' + BASE + path + '. Is the server running?');
    }
    if(!r.ok) throw new Error((await r.json().catch(()=>({error:r.statusText}))).error || 'Request failed');
    return r.json();
  }
  window.API = {
    base: BASE,
    token, setToken,
    login: (email,password)=> req('/auth/login',{ method:'POST', body: JSON.stringify({ email,password }) }),
  register: (fields)=> req('/auth/register', { method:'POST', body: JSON.stringify(fields) }),
    me: ()=> req('/auth/me'),
    health: ()=> fetch(BASE + '/health').then(r=>r.ok),
    
    // Friends
    friends: ()=> req('/friends'),
    requests: ()=> req('/friend-requests'),
    sendFriendRequest: (friendEmail)=> req('/friend-requests',{ method:'POST', body: JSON.stringify({ friendEmail }) }),
    acceptRequest: (id)=> req(`/friend-requests/${id}/accept`,{ method:'POST' }),
    rejectRequest: (id)=> req(`/friend-requests/${id}`,{ method:'DELETE' }),
    searchUsers: (q)=> req(`/users/search?q=${encodeURIComponent(q)}`),
    
    // Chats
    messages: (friendId)=> req(`/chats/${encodeURIComponent(friendId)}`),
    sendMessage: (friendId,text)=> req(`/chats/${encodeURIComponent(friendId)}/messages`,{ method:'POST', body: JSON.stringify({ text }) }),
    
    // Groups/Communities
    groups: ()=> req('/groups'),
    myGroups: ()=> req('/groups/my'),
    createGroup: (name,description,avatar)=> req('/groups',{ method:'POST', body: JSON.stringify({ name,description,avatar }) }),
    joinGroup: (id)=> req(`/groups/${id}/join`,{ method:'POST' }),
    leaveGroup: (id)=> req(`/groups/${id}/leave`,{ method:'POST' }),
    
    // Community Posts
    posts: ()=> req('/community/posts'),
  createPost: (text,image)=> req('/community/posts',{ method:'POST', body: JSON.stringify({ text,image }) }),

  // Profiles
  getProfile: ()=> req('/profile'),
  updateProfile: (fields)=> req('/profile', { method: 'PATCH', body: JSON.stringify(fields) }),
  
  // Update user data (username, petName, etc.)
  updateUser: (fields)=> req('/users/me', { method: 'PATCH', body: JSON.stringify(fields) }),
  };
  // helper to attach token and user after login/register
  window.API.setToken = function(t){ setToken(t); };
  window.API.setUser = function(u){ setUser(u); };
  window.API.getUser = function(){ return getUser(); };
  window.API.logout = function(){
    setToken(null);
    setUser(null);
    localStorage.removeItem('social_friends_v1');
    localStorage.removeItem('social_chats_v1');
    localStorage.removeItem('social_ui_v1');
    console.log('✅ Logged out - all data cleared');
  };
})();
