const express = require('express')
const rateLimit = require('express-rate-limit')
const Database = require('better-sqlite3')

function createApp(databasePath = process.env.DB_PATH || 'scores.sqlite') {
  const db = new Database(databasePath)
  db.pragma('journal_mode = WAL')
  db.exec(`CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    score INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS scores_created_at ON scores(created_at);`)

  const app = express()
  app.disable('x-powered-by')
  if (process.env.CLIENT_ORIGIN) {
    app.use((req, res, next) => {
      if (req.get('Origin') === process.env.CLIENT_ORIGIN) {
        res.set('Access-Control-Allow-Origin', process.env.CLIENT_ORIGIN)
        res.set('Vary', 'Origin')
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        res.set('Access-Control-Allow-Headers', 'Content-Type')
      }
      if (req.method === 'OPTIONS') return res.sendStatus(204)
      next()
    })
  }
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }))
  app.use(express.json({ limit: '1kb' }))

  app.post('/api/score', (req, res) => {
    const { name, score } = req.body || {}
    if (typeof name !== 'string' || !/^[a-zA-Z0-9 _-]{1,20}$/.test(name.trim()) ||
        !Number.isSafeInteger(score) || score < 0 || score > 100_000) {
      return res.status(400).json({ error: 'Name must be 1–20 letters, numbers, spaces, underscores or hyphens; score must be an integer from 0 to 100000.' })
    }
    db.prepare('INSERT INTO scores (name, score) VALUES (?, ?)').run(name.trim(), score)
    return res.status(201).json({ ok: true })
  })

  app.get('/api/leaderboard', (_req, res) => {
    const allTime = db.prepare('SELECT name, score FROM scores ORDER BY score DESC, id ASC LIMIT 20').all()
    const daily = db.prepare("SELECT name, score FROM scores WHERE created_at >= strftime('%Y-%m-%dT00:00:00.000Z', 'now') ORDER BY score DESC, id ASC LIMIT 20").all()
    res.json({ daily, allTime })
  })
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(err.status).json({ error: 'Invalid request body.' })
    }
    console.error(err)
    return res.status(500).json({ error: 'Server error.' })
  })
  return { app, db }
}

module.exports = { createApp }
