import { openDatabase } from './database.js';
const db = openDatabase();
const now = new Date().toISOString();
db.prepare('INSERT INTO notes (title, content, category, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('Welcome to NoteFlow', 'Capture your thoughts, plans, and ideas here.', 'Ideas', now, now);
db.close();
console.log('Added one sample note.');
