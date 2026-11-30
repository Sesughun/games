const test = require('node:test')
const assert = require('node:assert/strict')
const { createApp } = require('./app')

test('validates scores and returns sorted daily and all-time top 20', async (t) => {
  const { app, db } = createApp(':memory:')
  const server = app.listen(0)
  t.after(() => { server.close(); db.close() })
  const base = `http://127.0.0.1:${server.address().port}`
  const post = (body) => fetch(`${base}/api/score`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  for (const body of [{ name: '', score: 1 }, { name: '<img>', score: 1 }, { name: 'A', score: -1 }, { name: 'A', score: 100001 }, { name: 'A', score: 1.5 }, { name: 'A', score: '1' }]) {
    assert.equal((await post(body)).status, 400)
  }
  for (let score = 0; score < 22; score++) {
    assert.equal((await post({ name: ' Player ', score })).status, 201)
  }
  db.prepare("INSERT INTO scores (name, score, created_at) VALUES ('Old', 999, '2000-01-01T00:00:00.000Z')").run()
  const result = await (await fetch(`${base}/api/leaderboard`)).json()
  assert.equal(result.allTime.length, 20)
  assert.deepEqual(result.allTime[0], { name: 'Old', score: 999 })
  assert.equal(result.daily.length, 20)
  assert.deepEqual(result.daily[0], { name: 'Player', score: 21 })
  assert.equal(result.daily.some((row) => row.name === 'Old'), false)
})
