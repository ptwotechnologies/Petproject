require('dotenv').config();
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'teamhost';

async function run(){
  const client = new MongoClient(uri);
  try{
    await client.connect();
    const db = client.db(dbName);
    const users = db.collection('users');
    const email = process.env.SEED_EMAIL || 'dev@local.test';
    const exists = await users.findOne({ email });
    if(exists){
      console.log('User already exists:', email);
      console.log('ID:', exists._id.toString());
      return;
    }
    const password = process.env.SEED_PASSWORD || 'Password123!';
    const hash = await bcrypt.hash(password, 10);
    const doc = { email, password: hash, name: process.env.SEED_NAME || 'Dev User', createdAt: Date.now() };
    const { insertedId } = await users.insertOne(doc);
    console.log('Inserted user', email, 'id=', insertedId.toString());
    console.log('You can now login with:', email, '/', password);
  }catch(e){
    console.error('Seeding failed:', e.message);
    process.exitCode = 1;
  }finally{ await client.close(); }
}

run();
