/**
 * Seed script — creates demo admin and member accounts
 * Run: node backend/seed.js
 */
require('dotenv').config({ path: './backend/.env' });
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db, initializeDatabase } = require('./backend/config/database');

async function seed() {
  initializeDatabase();

  const users = [
    { name: 'Demo Admin', email: 'demoadmin@taskflow.app', password: 'demo1234', role: 'admin' },
    { name: 'Demo Member', email: 'demomember@taskflow.app', password: 'demo1234', role: 'member' },
    { name: 'Alice Johnson', email: 'alice@taskflow.app', password: 'demo1234', role: 'member' },
    { name: 'Bob Smith', email: 'bob@taskflow.app', password: 'demo1234', role: 'member' },
  ];

  for (const user of users) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(user.email);
    if (existing) { console.log(`⏩ Skipping ${user.email} (already exists)`); continue; }

    const hashedPassword = await bcrypt.hash(user.password, 12);
    const userId = uuidv4();
    const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}&backgroundColor=6366f1`;

    db.prepare('INSERT INTO users (id, name, email, password, role, avatar) VALUES (?, ?, ?, ?, ?, ?)')
      .run(userId, user.name, user.email, hashedPassword, user.role, avatar);

    console.log(`✅ Created ${user.role}: ${user.email}`);
  }

  console.log('\n🎉 Seed complete! Login with:');
  console.log('   Admin  → demoadmin@taskflow.app  / demo1234');
  console.log('   Member → demomember@taskflow.app / demo1234');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
