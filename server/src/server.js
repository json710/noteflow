import { createApp } from './app.js';
import { openDatabase } from './database.js';
const db = openDatabase();
const server = createApp(db).listen(Number(process.env.PORT) || 3000, '0.0.0.0', () => console.log(`NoteFlow listening on port ${process.env.PORT || 3000}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => { db.close(); process.exit(0); }));
