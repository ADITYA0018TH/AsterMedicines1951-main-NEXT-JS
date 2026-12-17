#!/usr/bin/env node
/**
 * Create (or reset the password of) an admin login, e.g. for the MD.
 *
 *   node --env-file=.env.local scripts/create-admin-user.mjs md@example.com
 *
 * Asks for the password in the terminal. Writes to the database in MONGODB_URI.
 * To make this login the rate approver, add the email to MD_EMAILS.
 */
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin-user.mjs <email>');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is not set (run with --env-file=.env.local)');
  process.exit(1);
}

const rl = readline.createInterface({ input: stdin, output: stdout });
const password = await rl.question(`Password for ${email} (min 10 chars): `);
rl.close();
if (password.length < 10) {
  console.error('Password must be at least 10 characters');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
const users = mongoose.connection.collection('users');
const hashed = await bcrypt.hash(password, 10);
const now = new Date();
const result = await users.updateOne(
  { email },
  {
    $set: { password: hashed, updatedAt: now, resetPasswordToken: null, resetPasswordExpires: null },
    $setOnInsert: { email, role: 'admin', createdAt: now },
  },
  { upsert: true }
);
console.log(result.upsertedCount ? `Created login ${email}` : `Updated password for ${email}`);
await mongoose.disconnect();
