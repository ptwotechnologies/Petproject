// Profile routes moved below initialization
// Load environment variables from this server folder explicitly
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const pathLib = require('path');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const IS_VERCEL = !!process.env.VERCEL;
app.use(cors({
  origin: '*',
  methods: ['GET','POST','DELETE','PUT','PATCH','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.options('*', cors());
// Be tolerant to non-object JSON bodies (e.g., a quoted string). This avoids SyntaxError for inputs like "\"email@example.com\""
app.use(express.json({ strict: false }));
// Also accept text/plain payloads for simple endpoints
app.use(express.text({ type: 'text/*' }));

// Serve static files from parent directory (HTML files)
app.use(express.static(pathLib.join(__dirname, '..')));

// Use environment-provided MongoDB URI; clean accidental angle brackets only
function cleanUri(u){
  if(!u) return u;
  // Remove stray angle brackets often introduced during copy-paste
  return String(u).replace(/[<>]/g, '');
}

const envUri = cleanUri(process.env.MONGODB_URI);
let uri = envUri || null;

let client = null;

let db;
let inMemory = {
  users: [],
  friends: [],
  friend_requests: [],
  messages: [],
  posts: [],
  conversations: [],
  chat_messages: []
};

function makeId(){ return new ObjectId().toString(); }
function match(doc, query={}){
  return Object.entries(query).every(([k,v])=> {
    if(k === 'participants' && Array.isArray(v) && Array.isArray(doc[k])){
      return v.every(val => doc[k].includes(val));
    }
    return String(doc[k])===String(v);
  });
}
function getMemCollection(name){
  const arr = inMemory[name] || (inMemory[name]=[]);
  return {
    async findOne(query){ return arr.find(d=>match(d,query)) || null; },
    find(query={}){
      const list = arr.filter(d=>match(d,query));
      return {
        sort(sortObj){
          const [[key, dir]] = Object.entries(sortObj||{});
          const srt = [...list].sort((a,b)=> (a[key]-b[key])*(dir||1));
          return { async toArray(){ return srt; } };
        },
        async toArray(){ return list; }
      };
    },
    async insertOne(doc){ const _id = makeId(); arr.push({ _id, ...doc }); return { insertedId: _id }; },
    async insertMany(docs){ docs.forEach(d=> arr.push({ _id: makeId(), ...d })); return { insertedCount: docs.length }; },
    async deleteOne(query){ const i = arr.findIndex(d=>match(d,query)); if(i>-1) { arr.splice(i,1); return { deletedCount:1 }; } return { deletedCount:0 }; },
    async updateOne(query, update){
      const doc = arr.find(d=>match(d,query));
      if(doc && update.$set) Object.assign(doc, update.$set);
      if(doc && update.$push){
        Object.entries(update.$push).forEach(([k,v])=>{
          if(!doc[k]) doc[k] = [];
          doc[k].push(v);
        });
      }
      if(doc && update.$pull){
        Object.entries(update.$pull).forEach(([k,v])=>{
          if(doc[k]) doc[k] = doc[k].filter(item => String(item) !== String(v));
        });
      }
      return { modifiedCount: doc ? 1 : 0 };
    },
    async updateMany(query, update){
      const docs = arr.filter(d=>match(d,query));
      docs.forEach(doc => {
        if(update.$set) Object.assign(doc, update.$set);
      });
      return { modifiedCount: docs.length };
    }
  };
}

async function connect() {
  if (!uri) {
    console.error('MONGODB_URI is not set. Please configure your Atlas connection string in .env');
    if (IS_VERCEL) return false; // don't exit in serverless
    process.exit(1);
  }
  if (process.env.MONGODB_URI && /[<>]/.test(process.env.MONGODB_URI)) {
    console.log('MONGODB_URI contained angle brackets; cleaned for connection.');
  }
  try {
    client = new MongoClient(uri, {
      serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
      // Atlas requires TLS; enable it explicitly. The next two flags relax checks temporarily to
      // avoid local OpenSSL TLS alert issues on Windows. Remove them once SSL issues are resolved.
      tls: true,
      tlsAllowInvalidCertificates: true,
      tlsAllowInvalidHostnames: true,
      retryWrites: true,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
    });
    await client.connect();
    db = client.db(process.env.MONGODB_DB || 'teamhost');
    // Ensure unique index on users.email to prevent duplicates when using MongoDB
    try {
      await db.collection('users').createIndex({ email: 1 }, { unique: true, background: true });
    } catch (ie) { console.warn('Could not create users.email index:', ie.message); }
    try {
      await db.collection('messages').createIndex({ thread: 1, ts: 1 }, { background: true });
    } catch (ie) { console.warn('Could not create messages.thread index:', ie.message); }
    await db.command({ ping: 1 });
    console.log('Connected to MongoDB at', uri);
    return true;
  } catch (e) {
    console.error('Failed to connect to MongoDB Atlas:', e.message);
    if (IS_VERCEL) return false; // don't exit in serverless
    process.exit(1);
  }
}

app.get('/api/health', async (req, res) => {
  if (db) {
    try {
      await db.command({ ping: 1 });
      return res.json({ ok: true, mode: 'mongodb' });
    } catch (e) {
      return res.status(500).json({ ok: false, error: e.message });
    }
  }
  return res.json({ ok: true, mode: 'memory' });
});
// Helpers
function getCollection(name){ return db ? db.collection(name) : getMemCollection(name); }
function signToken(user){
  // normalize id to string to avoid ObjectId serialization issues
  const id = user && user._id ? String(user._id) : (user && user.id ? String(user.id) : null);
  return jwt.sign({ id, email: user.email, name: user.name || user.displayName || null }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '7d' });
}
function auth(req,res,next){
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if(!token) return res.status(401).json({ error: 'missing token' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    req.user = payload; next();
  } catch(e){ return res.status(401).json({ error: 'invalid token' }); }
}

function toStr(v){ return v === undefined || v === null ? '' : String(v); }
async function lookupUserName(id){
  const str = toStr(id);
  if(!str) return null;
  try {
    const users = getCollection('users');
    let user = await users.findOne({ _id: str });
    if(!user && ObjectId.isValid(str)){
      user = await users.findOne({ _id: new ObjectId(str) });
    }
    if(!user) return null;
    return user.name || user.email || null;
  } catch (e) {
    return null;
  }
}

async function ensureMessageNames(list){
  for(const msg of list){
    if(!msg.fromName && msg.from){
      const name = await lookupUserName(msg.from);
      if(name) msg.fromName = name;
    }
  }
  return list;
}

// --- Profile API: CRUD for user profile, linked by user._id ---
// GET /api/profile - get current user's profile (create if missing)
app.get('/api/profile', auth, async (req, res) => {
  const profiles = getCollection('profiles');
  const users = getCollection('users');
  
  // Get user data to include username
  const user = await users.findOne({ _id: req.user.id });
  
  let profile = await profiles.findOne({ userId: req.user.id });
  if (!profile) {
    // Optionally seed from users collection
    profile = {
      userId: req.user.id,
      petName: user?.petName || user?.name || '',
      bio: '',
      avatar: user?.avatar || '',
      photos: [],
      videos: [],
      tags: [],
      docs: [],
      certificate: user?.certificate || '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await profiles.insertOne(profile);
  }
  
  // Merge username from users collection into profile response
  const response = {
    ...profile,
    username: user?.username || user?.petName || user?.name || user?.email?.split('@')[0] || '',
    email: user?.email || ''
  };
  
  res.json(response);
});

// PATCH /api/profile - update current user's profile
app.patch('/api/profile', auth, async (req, res) => {
  const profiles = getCollection('profiles');
  const users = getCollection('users');
  
  const updates = {};
  const allowed = ['petName', 'bio', 'avatar', 'photos', 'videos', 'tags', 'docs', 'certificate'];
  for (const k of allowed) if (k in req.body) updates[k] = req.body[k];
  updates.updatedAt = Date.now();
  
  // Check if profile exists, create if not
  let result = await profiles.findOne({ userId: req.user.id });
  if (!result) {
    // Create new profile with data from users collection
    const user = await users.findOne({ _id: req.user.id });
    const newProfile = {
      userId: req.user.id,
      petName: user?.petName || user?.name || '',
      bio: '',
      avatar: user?.avatar || '',
      photos: [],
      videos: [],
      tags: [],
      docs: [],
      certificate: user?.certificate || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...updates
    };
    await profiles.insertOne(newProfile);
  } else {
    // Update existing profile
    await profiles.updateOne({ userId: req.user.id }, { $set: updates });
  }
  
  const profile = await profiles.findOne({ userId: req.user.id });
  
  // Merge username from users collection
  const user = await users.findOne({ _id: req.user.id });
  const response = {
    ...profile,
    username: user?.username || user?.petName || user?.name || user?.email?.split('@')[0] || '',
    email: user?.email || ''
  };
  
  res.json(response);
});

function formatMessage(doc, viewerId){
  const viewer = toStr(viewerId);
  const sender = toStr(doc.from);
  const type = doc.type || (doc.thread && String(doc.thread).startsWith('group:') ? 'group' : 'direct');
  const isSelf = sender && sender === viewer;
  return {
    from: isSelf ? 'me' : 'them',
    fromId: sender || null,
    fromName: doc.fromName || (isSelf ? 'You' : (type === 'group' ? 'Member' : 'Friend')),
    text: doc.text,
    ts: doc.ts || Date.now(),
    type
  };
}

// Normalize request body for endpoints that might receive a plain string
function normalizeBody(req) {
  let b = req.body;
  if (typeof b === 'string') {
    const s = b.trim().replace(/^"+|"+$/g, '');
    return { email: s, friendEmail: s, text: s };
  }
  return b || {};
}

// Auth endpoints
app.post('/api/auth/register', async (req,res)=>{
  const { email, password, name, petName, location, username, dob, certificate, petColor, petBreed, avatar } = req.body || {};
  if(!email || !password) return res.status(400).json({ error:'email and password required' });
  const users = getCollection('users');
  const existing = await users.findOne({ email });
  if(existing) return res.status(409).json({ error:'email already registered' });
  const hash = await bcrypt.hash(password, 10);
  // Store all registration fields
  const doc = {
    email,
    password: hash,
    name: name || petName || email.split('@')[0],
    petName: petName || '',
    location: location || '',
    username: username || petName || email.split('@')[0],
    dob: dob || '',
    certificate: certificate || '',
    petColor: petColor || '',
    petBreed: petBreed || '',
    avatar: avatar || '',
    createdAt: Date.now()
  };
  const { insertedId } = await users.insertOne(doc);
  const user = { 
    _id: insertedId, 
    email, 
    name: doc.name, 
    petName: doc.petName, 
    location: doc.location, 
    username: doc.username, 
    dob: doc.dob, 
    certificate: doc.certificate,
    petColor: doc.petColor,
    petBreed: doc.petBreed,
    avatar: doc.avatar
  };
  const token = signToken(user);
  res.json({ token, user });
});

app.post('/api/auth/login', async (req,res)=>{
  const { email, password } = req.body || {};
  const users = getCollection('users');
  const user = await users.findOne({ email });
  if(!user) return res.status(401).json({ error:'invalid credentials' });
  const ok = await bcrypt.compare(password, user.password);
  if(!ok) return res.status(401).json({ error:'invalid credentials' });
  const token = signToken(user);
  res.json({ 
    token, 
    user: { 
      _id: String(user._id), 
      email: user.email, 
      name: user.name,
      username: user.username || user.petName || user.name,
      petName: user.petName,
      location: user.location,
      dob: user.dob
    } 
  });
});

// current user
app.get('/api/auth/me', auth, async (req,res)=>{
  try{
    const users = getCollection('users');
    // try string id, then ObjectId, then email fallback
    let user = await users.findOne({ _id: req.user.id }) || null;
    if(!user){
      try{ user = await users.findOne({ _id: new ObjectId(req.user.id) }); }catch(e){}
    }
    if(!user && req.user.email){ user = await users.findOne({ email: req.user.email }); }
    if(!user) return res.status(404).json({ error: 'user not found' });
    return res.json({ 
      _id: String(user._id), 
      email: user.email, 
      name: user.name,
      username: user.username || user.petName || user.name,
      petName: user.petName,
      location: user.location,
      dob: user.dob,
      createdAt: user.createdAt 
    });
  }catch(e){ return res.status(500).json({ error: e.message }); }
});

// PATCH /api/users/me - update current user data (username, petName, etc.)
app.patch('/api/users/me', auth, async (req, res) => {
  try {
    const users = getCollection('users');
    const updates = {};
    const allowed = ['username', 'petName', 'name', 'location', 'dob', 'avatar', 'petColor', 'petBreed'];
    
    for (const k of allowed) {
      if (k in req.body) updates[k] = req.body[k];
    }
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Find and update user
    let user = await users.findOne({ _id: req.user.id });
    if (!user) {
      try { user = await users.findOne({ _id: new ObjectId(req.user.id) }); } catch(e) {}
    }
    if (!user && req.user.email) {
      user = await users.findOne({ email: req.user.email });
    }
    
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    await users.updateOne({ _id: user._id }, { $set: updates });
    const updatedUser = await users.findOne({ _id: user._id });
    
    res.json({
      _id: String(updatedUser._id),
      email: updatedUser.email,
      name: updatedUser.name,
      username: updatedUser.username || updatedUser.petName || updatedUser.name,
      petName: updatedUser.petName,
      location: updatedUser.location,
      dob: updatedUser.dob,
      avatar: updatedUser.avatar,
      petColor: updatedUser.petColor,
      petBreed: updatedUser.petBreed
    });
  } catch(err) {
    console.error('❌ /api/users/me PATCH error:', err);
    return res.status(500).json({ error: 'server error' });
  }
});

// Friends & Requests
app.get('/api/friends', auth, async (req,res)=>{
  const friends = await getCollection('friends').find({ userId: req.user.id }).toArray();
  res.json(friends);
});

app.get('/api/friend-requests', auth, async (req,res)=>{
  const items = await getCollection('friend_requests').find({ to: req.user.id }).toArray();
  res.json(items);
});

app.post('/api/friend-requests/:id/accept', auth, async (req,res)=>{
  const id = req.params.id;
  const coll = getCollection('friend_requests');
  const reqDoc = await coll.findOne({ _id: new ObjectId(id), to: req.user.id });
  if(!reqDoc) return res.status(404).json({ error:'request not found' });
  await coll.deleteOne({ _id: reqDoc._id });
  await getCollection('friends').insertMany([
    { userId: reqDoc.to, friendId: reqDoc.from, name: reqDoc.fromName, avatar: reqDoc.avatar, createdAt: Date.now() },
    { userId: reqDoc.from, friendId: reqDoc.to, name: reqDoc.toName, avatar: reqDoc.avatar, createdAt: Date.now() }
  ]);
  res.json({ ok:true });
});

app.delete('/api/friend-requests/:id', auth, async (req,res)=>{
  const id = req.params.id;
  await getCollection('friend_requests').deleteOne({ _id: new ObjectId(id), to: req.user.id });
  res.json({ ok:true });
});

// Send friend request
app.post('/api/friend-requests', auth, async (req,res)=>{
  const { friendId, friendEmail } = normalizeBody(req);
  if(!friendId && !friendEmail) return res.status(400).json({ error:'friendId or friendEmail required' });
  
  const users = getCollection('users');
  let targetUser;
  if(friendEmail){
    targetUser = await users.findOne({ email: friendEmail });
    if(!targetUser) return res.status(404).json({ error:'user not found' });
  } else {
    targetUser = await users.findOne({ _id: String(friendId) });
    if(!targetUser) return res.status(404).json({ error:'user not found' });
  }
  
  const targetId = String(targetUser._id);
  if(targetId === req.user.id) return res.status(400).json({ error:'cannot send request to yourself' });
  
  // Check if already friends
  const existing = await getCollection('friends').findOne({ userId: req.user.id, friendId: targetId });
  if(existing) return res.status(409).json({ error:'already friends' });
  
  // Check if request already exists
  const existingReq = await getCollection('friend_requests').findOne({ from: req.user.id, to: targetId });
  if(existingReq) return res.status(409).json({ error:'request already sent' });
  
  const doc = {
    from: req.user.id,
    fromName: req.user.name || req.user.email,
    to: targetId,
    toName: targetUser.name || targetUser.email,
    avatar: 'assets/img/profile.png',
    createdAt: Date.now()
  };
  const { insertedId } = await getCollection('friend_requests').insertOne(doc);
  res.json({ _id: insertedId, ...doc, ok: true });
});

// Get user's own friends list for chat/community
app.get('/api/users/search', auth, async (req,res)=>{
  const { q } = req.query;
  if(!q || q.length < 2) return res.json([]);
  const users = getCollection('users');
  const results = await users.find({}).toArray();
  const filtered = results.filter(u => 
    String(u._id) !== req.user.id && 
    (u.email.toLowerCase().includes(q.toLowerCase()) || 
     (u.name && u.name.toLowerCase().includes(q.toLowerCase())))
  ).slice(0,10);
  res.json(filtered.map(u => ({ _id: String(u._id), email: u.email, name: u.name })));
});

// Groups/Communities
app.get('/api/groups', auth, async (req,res)=>{
  const groups = await getCollection('groups').find({}).toArray();
  res.json(groups);
});

app.get('/api/groups/my', auth, async (req,res)=>{
  const groups = await getCollection('groups').find({ 
    $or: [{ adminId: req.user.id }, { 'members': req.user.id }]
  }).toArray();
  res.json(groups);
});

app.post('/api/groups', auth, async (req,res)=>{
  const { name, description, avatar } = req.body || {};
  if(!name) return res.status(400).json({ error:'name required' });
  
  const doc = {
    name,
    description: description || '',
    avatar: avatar || 'assets/img/profile.png',
    adminId: req.user.id,
    adminName: req.user.name || req.user.email,
    members: [req.user.id],
    createdAt: Date.now()
  };
  const { insertedId } = await getCollection('groups').insertOne(doc);
  res.json({ _id: String(insertedId), ...doc });
});

app.post('/api/groups/:id/join', auth, async (req,res)=>{
  const groupId = req.params.id;
  const groups = getCollection('groups');
  const group = await groups.findOne({ _id: new ObjectId(groupId) });
  if(!group) return res.status(404).json({ error:'group not found' });
  
  if(group.members && group.members.includes(req.user.id)){
    return res.status(409).json({ error:'already a member' });
  }
  
  await groups.updateOne(
    { _id: new ObjectId(groupId) },
    { $push: { members: req.user.id } }
  );
  res.json({ ok: true });
});

app.post('/api/groups/:id/leave', auth, async (req,res)=>{
  const groupId = req.params.id;
  const groups = getCollection('groups');
  const group = await groups.findOne({ _id: new ObjectId(groupId) });
  if(!group) return res.status(404).json({ error:'group not found' });
  
  if(group.adminId === req.user.id){
    return res.status(400).json({ error:'admin cannot leave group' });
  }
  
  await groups.updateOne(
    { _id: new ObjectId(groupId) },
    { $pull: { members: req.user.id } }
  );
  res.json({ ok: true });
});

// Chats
app.get('/api/chats/:threadId', auth, async (req,res)=>{
  const { threadId } = req.params;
  const viewerId = req.user.id;
  const isGroup = String(threadId).startsWith('group:');
  let query;
  if(isGroup){
    query = { thread: String(threadId) };
  } else {
    const friendId = String(threadId);
    const key = [toStr(viewerId), friendId].sort().join(':');
    query = { thread: key };
  }
  const coll = getCollection('messages');
  let cursor = coll.find(query);
  if(typeof cursor.sort === 'function'){
    cursor = cursor.sort({ ts: 1 });
  }
  const docs = await cursor.toArray();
  await ensureMessageNames(docs);
  // Only return encrypted messages
  res.json(docs.map(doc => {
    const msg = formatMessage(doc, viewerId);
    if(msg.text) msg.encrypted = true;
    return msg;
  }));
});

app.post('/api/chats/:threadId/messages', auth, async (req,res)=>{
  const { threadId } = req.params;
  const { text, fromName, encrypted } = normalizeBody(req);
  // Only accept encrypted messages
  if(typeof text !== 'string' || !text.trim() || !encrypted) return res.status(400).json({ error:'encrypted text required' });
  const senderId = toStr(req.user.id);
  const ts = Number(req.body?.ts) || Date.now();
  let senderName = fromName || req.user?.name;
  if(!senderName){
    senderName = await lookupUserName(senderId) || req.user?.email || 'Member';
  }
  const coll = getCollection('messages');
  let doc;
  if(String(threadId).startsWith('group:')){
    const groupId = String(threadId).slice(6);
    // Check if user is admin (only admin can send messages in groups/communities)
    const groups = getCollection('groups');
    const group = await groups.findOne({ _id: new ObjectId(groupId) });
    if(!group) return res.status(404).json({ error:'group not found' });
    if(group.adminId !== senderId){
      return res.status(403).json({ error:'only admin can send messages in this community' });
    }
    doc = { thread: String(threadId), type: 'group', groupId, from: senderId, fromName: senderName, text, ts, isAdmin: true, encrypted: true };
  } else {
    const friendId = String(threadId);
    const key = [senderId, friendId].sort().join(':');
    doc = { thread: key, type: 'direct', friendId, participants: [senderId, friendId], from: senderId, fromName: senderName, text, ts, encrypted: true };
  }
  await coll.insertOne(doc);
  res.json(formatMessage(doc, req.user.id));
});

// Community (simple posts)
app.get('/api/community/posts', async (req,res)=>{
  // memory adapter doesn't support limit; slice instead
  const coll = getCollection('posts');
  const resList = await coll.find({}).sort({ ts: -1 }).toArray();
  res.json(resList.slice(0,50));
});

app.post('/api/community/posts', auth, async (req,res)=>{
  const { text, image } = req.body || {};
  if(!text && !image) return res.status(400).json({ error:'text or image required' });
  const doc = { userId: req.user.id, text, image, ts: Date.now(), likes: 0 };
  const { insertedId } = await getCollection('posts').insertOne(doc);
  res.json({ _id: insertedId, ...doc });
});

// ===== ENCRYPTED CHAT ENDPOINTS =====

// Get all conversations for current user
app.get('/api/chats/conversations', auth, async (req, res) => {
  try {
    const userId = String(req.user.id);
    const conversations = getCollection('conversations');
    const users = getCollection('users');
    
    // Find all conversations where user is a participant
    const convs = await conversations.find({
      participants: userId
    }).toArray();
    
    // Enrich with friend info and last message
    const enriched = await Promise.all(convs.map(async (conv) => {
      const friendId = conv.participants.find(p => String(p) !== userId);
      const friend = await users.findOne({ _id: friendId });
      
      return {
        _id: String(conv._id),
        participants: conv.participants,
        friendInfo: friend ? {
          _id: String(friend._id),
          username: friend.username || friend.name,
          name: friend.name,
          avatar: friend.avatar || 'assets/img/profile.png',
          isOnline: friend.isOnline || false
        } : null,
        lastMessage: conv.lastMessage || null,
        unreadCount: conv.unreadCount || 0
      };
    }));
    
    res.json(enriched);
  } catch (e) {
    console.error('Error loading conversations:', e);
    res.status(500).json({ error: e.message });
  }
});

// Get messages for a conversation
app.get('/api/chats/:conversationId/messages', auth, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { since } = req.query;
    const userId = String(req.user.id);
    
    console.log('📨 Loading messages for conversation:', conversationId, 'user:', userId);
    
    // Try both collections: new chat_messages and old messages collection
    const chatMessages = getCollection('chat_messages');
    const oldMessages = getCollection('messages');
    
    let allMessages = [];
    
    // First, try to find messages in the new chat_messages collection
    let query = { conversationId: String(conversationId) };
    if (since) {
      query.timestamp = { $gt: new Date(since) };
    }
    
    const newMsgs = await chatMessages.find(query).sort({ timestamp: 1 }).toArray();
    console.log('Found', newMsgs.length, 'messages in chat_messages collection');
    
    allMessages = newMsgs.map(m => ({
      _id: String(m._id),
      conversationId: String(m.conversationId),
      sender: String(m.sender),
      text: m.text,
      encrypted: m.encrypted || true,
      timestamp: m.timestamp,
      ts: m.timestamp ? new Date(m.timestamp).getTime() : Date.now(),
      read: m.read || false
    }));
    
    // Also try to find messages in the old messages collection using thread
    // Thread format for direct messages: "userId1:userId2" (sorted)
    // We need to check if conversationId contains friend ID or find it
    if (conversationId.startsWith('conv_')) {
      const friendId = conversationId.replace('conv_', '');
      const threadKey = [userId, friendId].sort().join(':');
      console.log('Looking for old messages with thread:', threadKey);
      
      const oldMsgs = await oldMessages.find({ 
        thread: threadKey,
        type: 'direct'
      }).sort({ ts: 1 }).toArray();
      
      console.log('Found', oldMsgs.length, 'messages in old messages collection');
      
      // Convert old messages to new format
      const convertedOldMsgs = oldMsgs.map(m => ({
        _id: String(m._id),
        conversationId: conversationId,
        sender: String(m.from),
        text: m.text,
        encrypted: m.encrypted || true,
        timestamp: new Date(m.ts),
        ts: m.ts,
        read: false
      }));
      
      allMessages = [...allMessages, ...convertedOldMsgs];
    }
    
    // Sort all messages by timestamp
    allMessages.sort((a, b) => {
      const aTime = a.ts || new Date(a.timestamp).getTime();
      const bTime = b.ts || new Date(b.timestamp).getTime();
      return aTime - bTime;
    });
    
    console.log('Returning total of', allMessages.length, 'messages');
    
    res.json({
      messages: allMessages
    });
  } catch (e) {
    console.error('Error loading messages:', e);
    res.status(500).json({ error: e.message });
  }
});

// Send encrypted message
app.post('/api/chats/messages', auth, async (req, res) => {
  try {
    const { conversationId, recipientId, text, encrypted } = req.body;
    const userId = String(req.user.id);
    
    console.log('📤 Sending message from', userId, 'to', recipientId);
    
    if (!text || !recipientId) {
      return res.status(400).json({ error: 'text and recipientId required' });
    }
    
    const conversations = getCollection('conversations');
    const chatMessages = getCollection('chat_messages');
    const oldMessages = getCollection('messages');
    const users = getCollection('users');
    
    // Get sender name
    const sender = await users.findOne({ _id: userId });
    const senderName = sender?.name || sender?.username || sender?.email || 'User';
    
    // Create or find conversation
    let conv = await conversations.findOne({
      _id: conversationId ? new ObjectId(conversationId) : null
    });
    
    if (!conv) {
      // Create new conversation
      const participants = [userId, String(recipientId)].sort();
      conv = await conversations.findOne({ participants });
      
      if (!conv) {
        const { insertedId } = await conversations.insertOne({
          participants,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        conv = { _id: insertedId, participants };
      }
    }
    
    // Save encrypted message to NEW chat_messages collection
    const timestamp = new Date();
    const messageDoc = {
      conversationId: String(conv._id),
      sender: userId,
      recipient: String(recipientId),
      text,
      encrypted: encrypted !== false,
      timestamp,
      read: false
    };
    
    const { insertedId } = await chatMessages.insertOne(messageDoc);
    
    // ALSO save to OLD messages collection for backward compatibility
    const threadKey = [userId, String(recipientId)].sort().join(':');
    await oldMessages.insertOne({
      thread: threadKey,
      type: 'direct',
      friendId: String(recipientId),
      participants: [userId, String(recipientId)],
      from: userId,
      fromName: senderName,
      text,
      ts: timestamp.getTime(),
      encrypted: encrypted !== false
    });
    
    console.log('✅ Message saved to both collections');
    
    // Update conversation's last message
    await conversations.updateOne(
      { _id: conv._id },
      {
        $set: {
          lastMessage: {
            text,
            timestamp,
            sender: userId
          },
          updatedAt: timestamp
        }
      }
    );
    
    res.json({
      _id: String(insertedId),
      ...messageDoc,
      conversationId: String(conv._id)
    });
  } catch (e) {
    console.error('Error sending message:', e);
    res.status(500).json({ error: e.message });
  }
});

// Mark conversation as read
app.post('/api/chats/:conversationId/read', auth, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = String(req.user.id);
    
    const messages = getCollection('chat_messages');
    
    // Mark all messages in this conversation as read
    await messages.updateMany(
      {
        conversationId: String(conversationId),
        recipient: userId,
        read: false
      },
      {
        $set: {
          read: true,
          readAt: new Date()
        }
      }
    );
    
    res.json({ ok: true });
  } catch (e) {
    console.error('Error marking as read:', e);
    res.status(500).json({ error: e.message });
  }
});

// Get user by ID (for chat header)
// Get user by ID (for chat header)
app.get('/api/users/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const users = getCollection('users');
    
    // Try to find by string ID first, then by ObjectId
    let user = await users.findOne({ _id: userId });
    if (!user && ObjectId.isValid(userId)) {
      try {
        user = await users.findOne({ _id: new ObjectId(userId) });
      } catch (e) {
        console.error('Error finding user by ObjectId:', e);
      }
    }
    
    if (!user) {
      return res.status(404).json({ error: 'user not found' });
    }
    
    res.json({
      _id: String(user._id),
      username: user.username || user.name || user.email,
      name: user.name || user.username || user.email,
      email: user.email,
      avatar: user.avatar || 'assets/img/profile.png',
      isOnline: user.isOnline || false
    });
  } catch (e) {
    console.error('Error getting user:', e);
    res.status(500).json({ error: e.message });
  }
});

// Removed duplicate placeholder unauthenticated endpoints

// Root route - helpful landing
app.get('/', (req,res)=>{
  res.type('text/plain').send('TeamHost API is running. Try GET /api/health');
});

const PORT = Number(process.env.PORT) || 5050;
if (IS_VERCEL) {
  // In Vercel, export the app as a serverless function handler and avoid listening on a port
  connect().catch((e)=> console.error('Mongo connection failed (serverless):', e.message));
  module.exports = app;
} else {
  connect().then(() => {
    const server = app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Set PORT to a different value to run another instance.`);
      } else {
        console.error('Server error:', err);
      }
      process.exit(1);
    });
  });
}
