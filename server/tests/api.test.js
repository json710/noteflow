import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/database.js';
let db, app;
beforeEach(() => { db = openDatabase(':memory:'); app = createApp(db); });
afterEach(() => db.close());
const create = (data = {}) => request(app).post('/api/notes').send({ title: 'First note', content: 'Hello world', category: 'Work', ...data });
describe('notes API', () => {
  it('reports health and creates, reads, updates and deletes a note', async () => {
    expect((await request(app).get('/api/health')).body.data.status).toBe('ok');
    const made = await create(); expect(made.status).toBe(201); const id = made.body.data.id;
    expect((await request(app).get('/api/notes')).body.data).toHaveLength(1);
    expect((await request(app).get(`/api/notes/${id}`)).body.data.title).toBe('First note');
    expect((await request(app).put(`/api/notes/${id}`).send({ title: ' Updated ', category: 'Study' })).body.data.title).toBe('Updated');
    expect((await request(app).delete(`/api/notes/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/notes/${id}`)).status).toBe(404);
  });
  it('rejects malformed input with consistent errors', async () => {
    for (const data of [{ title: '' }, { title: '   ' }, { category: 'Invalid' }, { title: 'a'.repeat(121) }, { content: 'a'.repeat(20001) }, { content: 2 }]) { const result = await create(data); expect(result.status).toBe(400); expect(result.body.success).toBe(false); expect(result.body.message).toBeTruthy(); }
    expect((await request(app).get('/api/notes/0')).status).toBe(400);
    expect((await request(app).get('/api/notes/abc')).status).toBe(400);
    expect((await request(app).patch('/api/notes/1/favorite').send({ is_favorite: true })).status).toBe(404);
    expect((await request(app).post('/api/notes').set('Content-Type', 'application/json').send('{')).body.success).toBe(false);
  });
  it('filters, sorts, searches, favorites and counts real data', async () => {
    const one = (await create({ title: 'Zebra', content: 'Needle', category: 'Work' })).body.data;
    await create({ title: 'Alpha', category: 'Personal' });
    expect((await request(app).patch(`/api/notes/${one.id}/favorite`).send({ is_favorite: 'true' })).status).toBe(400);
    expect((await request(app).patch(`/api/notes/${one.id}/favorite`).send({ is_favorite: true })).body.data.is_favorite).toBe(true);
    expect((await request(app).get('/api/notes?search=needle')).body.data).toHaveLength(1);
    expect((await request(app).get('/api/notes?category=Work&favorite=true')).body.data).toHaveLength(1);
    expect((await request(app).get('/api/notes?sort=title-asc')).body.data[0].title).toBe('Alpha');
    expect((await request(app).get('/api/notes/stats')).body.data).toMatchObject({ totalNotes: 2, favoriteNotes: 1, categoryCount: 2, categories: { Work: 1, Personal: 1 } });
    expect((await request(app).patch(`/api/notes/${one.id}/favorite`).send({ is_favorite: false })).body.data.is_favorite).toBe(false);
  });
  it('treats SQL injection as data', async () => { const value = "x'); DROP TABLE notes; --"; expect((await create({ title: value })).status).toBe(201); expect((await request(app).get('/api/notes').query({ search: value })).body.data[0].title).toBe(value); });
  it('persists to a file after reopening', () => { const dir = mkdtempSync(join(tmpdir(), 'noteflow-test-')); const path = join(dir, 'notes.db'); try { const first = openDatabase(path); first.prepare("INSERT INTO notes (title, created_at, updated_at) VALUES ('Persisted', 'now', 'now')").run(); first.close(); const second = openDatabase(path); expect(second.prepare('SELECT title FROM notes').get().title).toBe('Persisted'); second.close(); } finally { rmSync(dir, { recursive: true, force: true }); } });
});
