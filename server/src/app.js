import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const categories = ['Personal', 'Work', 'Study', 'Ideas', 'Uncategorized'];
const sorts = { updated: 'updated_at DESC, id DESC', newest: 'created_at DESC, id DESC', oldest: 'created_at ASC, id ASC', 'title-asc': 'title COLLATE NOCASE ASC, id ASC', 'title-desc': 'title COLLATE NOCASE DESC, id DESC' };
const fail = (status, message) => Object.assign(new Error(message), { status });
function validId(value) { if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) throw fail(400, 'Invalid note ID'); return Number(value); }
function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'Invalid request body');
  if (typeof body.title !== 'string' || !body.title.trim()) throw fail(400, 'Title is required');
  if (body.title.trim().length > 120) throw fail(400, 'Title must be 120 characters or fewer');
  if (body.content !== undefined && (typeof body.content !== 'string' || body.content.length > 20000)) throw fail(400, 'Content must be a string of 20,000 characters or fewer');
  const category = body.category ?? 'Uncategorized';
  if (!categories.includes(category)) throw fail(400, 'Invalid category');
  return { title: body.title.trim(), content: body.content ?? '', category };
}
export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], scriptSrc: ["'self'"], connectSrc: ["'self'"] } } }));
  const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
  if (origins.length) app.use(cors({ origin: origins }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many requests. Please try again later.' } }));
  app.use(express.json({ limit: '64kb' }));
  const ok = (res, data, message, status = 200) => res.status(status).json({ success: true, data, ...(message ? { message } : {}) });
  const get = id => { const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(id); if (!note) throw fail(404, 'Note not found'); return { ...note, is_favorite: Boolean(note.is_favorite) }; };
  app.get('/api/health', (_req, res) => ok(res, { status: 'ok' }));
  app.get('/api/notes/stats', (_req, res) => { const counts = db.prepare('SELECT category, COUNT(*) AS count FROM notes GROUP BY category').all(); const totals = db.prepare('SELECT COUNT(*) AS totalNotes, COALESCE(SUM(is_favorite), 0) AS favoriteNotes FROM notes').get(); ok(res, { ...totals, categoryCount: counts.length, categories: Object.fromEntries(counts.map(x => [x.category, x.count])) }); });
  app.get('/api/notes', (req, res) => {
    const { search = '', category, favorite, sort = 'updated' } = req.query;
    if (typeof search !== 'string' || (category && !categories.includes(category)) || (favorite !== undefined && !['true', 'false'].includes(favorite)) || !Object.hasOwn(sorts, sort)) throw fail(400, 'Invalid filter');
    const where = []; const params = [];
    if (search) { where.push('(instr(lower(title), lower(?)) > 0 OR instr(lower(content), lower(?)) > 0)'); params.push(search, search); }
    if (category) { where.push('category = ?'); params.push(category); }
    if (favorite !== undefined) { where.push('is_favorite = ?'); params.push(favorite === 'true' ? 1 : 0); }
    const rows = db.prepare(`SELECT * FROM notes ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sorts[sort]}`).all(...params);
    ok(res, rows.map(row => ({ ...row, is_favorite: Boolean(row.is_favorite) })));
  });
  app.get('/api/notes/:id', (req, res) => ok(res, get(validId(req.params.id))));
  app.post('/api/notes', (req, res) => { const note = validate(req.body); const now = new Date().toISOString(); const result = db.prepare('INSERT INTO notes (title, content, category, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(note.title, note.content, note.category, now, now); ok(res, get(result.lastInsertRowid), 'Note created', 201); });
  app.put('/api/notes/:id', (req, res) => { const id = validId(req.params.id); get(id); const note = validate(req.body); db.prepare('UPDATE notes SET title = ?, content = ?, category = ?, updated_at = ? WHERE id = ?').run(note.title, note.content, note.category, new Date().toISOString(), id); ok(res, get(id), 'Note updated'); });
  app.patch('/api/notes/:id/favorite', (req, res) => { const id = validId(req.params.id); get(id); if (!req.body || typeof req.body.is_favorite !== 'boolean') throw fail(400, 'Favorite status must be a boolean'); db.prepare('UPDATE notes SET is_favorite = ?, updated_at = ? WHERE id = ?').run(Number(req.body.is_favorite), new Date().toISOString(), id); ok(res, get(id)); });
  app.delete('/api/notes/:id', (req, res) => { const id = validId(req.params.id); get(id); db.prepare('DELETE FROM notes WHERE id = ?').run(id); res.status(204).end(); });
  app.use('/api', (_req, _res, next) => next(fail(404, 'API endpoint not found')));
  const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  app.use(express.static(dist));
  app.get('*', (_req, res, next) => res.sendFile(join(dist, 'index.html'), err => { if (err) next(fail(404, 'Page not found')); }));
  app.use((err, _req, res, _next) => { const status = err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : err.status || 500; if (status >= 500) console.error('Request failed:', err.message); res.status(status).json({ success: false, message: status >= 500 ? 'An unexpected server error occurred' : err.type === 'entity.parse.failed' ? 'Invalid JSON body' : err.message }); });
  return app;
}
