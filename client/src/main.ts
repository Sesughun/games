import Phaser from 'phaser'
import { showBanner, showInterstitial, showRewarded } from './ads'
import './style.css'

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const api = import.meta.env.VITE_API_URL || ''
let muted = localStorage.getItem('muted') === 'yes'
let audio: AudioContext | undefined
let gameOvers = 0

function sound(frequency: number) {
  if (muted) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0.08, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start()
  oscillator.stop(audio.currentTime + 0.12)
}

type Item = { sprite: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc, coin: boolean }

class Runner extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle
  private scoreText!: Phaser.GameObjects.Text
  private items: Item[] = []
  private state: 'ready' | 'running' | 'paused' | 'over' = 'ready'
  private velocity = 0
  private holding = false
  private jumpTime = 0
  private distance = 0
  private coins = 0
  private spawnIn = 1
  private revived = false

  constructor() { super('runner') }

  create() {
    this.add.rectangle(180, 320, 360, 640, 0x7ed8e8)
    this.add.circle(290, 90, 45, 0xffe185)
    this.add.rectangle(180, 510, 360, 260, 0x73c98b)
    this.add.rectangle(180, 535, 360, 10, 0x429b72)
    this.player = this.add.rectangle(75, 505, 34, 50, 0xff785e)
    this.add.text(16, 16, 'SUNNY SPRINT', { fontFamily: 'system-ui', fontSize: '15px', color: '#254765', fontStyle: 'bold' })
    this.scoreText = this.add.text(16, 42, '0', { fontFamily: 'system-ui', fontSize: '26px', color: '#254765', fontStyle: 'bold' })
    this.input.on('pointerdown', () => this.jump())
    this.input.on('pointerup', () => { this.holding = false })
    this.input.on('pointerupoutside', () => { this.holding = false })
    this.input.keyboard?.on('keydown-SPACE', (event: KeyboardEvent) => { event.preventDefault(); if (!event.repeat) this.jump() })
    this.input.keyboard?.on('keyup-SPACE', () => { this.holding = false })
    el('loading').hidden = true
    el('intro').hidden = false
  }

  startRun() {
    this.items.forEach(({ sprite }) => sprite.destroy())
    this.items = []
    this.distance = 0
    this.coins = 0
    this.spawnIn = 1
    this.revived = false
    this.resetPlayer()
    this.state = 'running'
    this.scoreText.setText('0')
  }

  private resetPlayer() {
    this.player.setPosition(75, 505).setScale(1)
    this.velocity = 0
    this.holding = false
    this.jumpTime = 0
  }

  private jump() {
    if (this.state !== 'running' || this.player.y < 505) return
    this.velocity = -430
    this.holding = true
    this.jumpTime = 0
    this.tweens.add({ targets: this.player, scaleX: 0.8, scaleY: 1.2, duration: 100, yoyo: true })
    sound(440)
  }

  pause() {
    if (this.state !== 'running') return
    this.state = 'paused'
    this.holding = false
    el('paused').hidden = false
  }

  resume() {
    if (this.state !== 'paused') return
    this.state = 'running'
    el('paused').hidden = true
  }

  revive() {
    if (this.state !== 'over' || this.revived) return
    this.revived = true
    this.items.forEach(({ sprite }) => sprite.destroy())
    this.items = []
    this.spawnIn = 1.5
    this.resetPlayer()
    this.state = 'running'
    el('over').hidden = true
  }

  update(_time: number, delta: number) {
    if (this.state !== 'running') return
    const dt = Math.min(delta, 50) / 1000
    const speed = Math.min(350, 190 + this.distance / 100)
    this.distance += speed * dt
    this.jumpTime += dt
    this.velocity += (this.holding && this.velocity < 0 && this.jumpTime < 0.22 ? 650 : 1250) * dt
    this.player.y = Math.min(505, this.player.y + this.velocity * dt)
    if (this.player.y === 505) this.velocity = 0
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      const coin = Math.random() < 0.35
      const sprite = coin ? this.add.circle(380, 455, 12, 0xffd24f) : this.add.rectangle(380, 511, 26, 38, 0x6251a8)
      this.items.push({ sprite, coin })
      this.spawnIn = Math.max(0.95, Phaser.Math.FloatBetween(1.05, 1.5) * 220 / speed)
    }
    for (const item of [...this.items]) {
      item.sprite.x -= speed * dt
      if (item.sprite.x < -30) {
        item.sprite.destroy()
        this.items.splice(this.items.indexOf(item), 1)
      } else if (Phaser.Geom.Intersects.RectangleToRectangle(this.player.getBounds(), item.sprite.getBounds())) {
        if (item.coin) {
          this.coins++
          sound(740)
          for (let i = 0; i < 6; i++) {
            const particle = this.add.circle(item.sprite.x, item.sprite.y, 3, 0xffe185)
            this.tweens.add({ targets: particle, x: particle.x + Phaser.Math.Between(-35, 35), y: particle.y + Phaser.Math.Between(-35, 35), alpha: 0, duration: 350, onComplete: () => particle.destroy() })
          }
          item.sprite.destroy()
          this.items.splice(this.items.indexOf(item), 1)
        } else {
          this.finish()
          break
        }
      }
    }
    this.scoreText.setText(String(this.score()))
  }

  private score() { return Math.min(100_000, Math.floor(this.distance / 10) + this.coins * 10) }

  private finish() {
    this.state = 'over'
    this.cameras.main.shake(180, 0.01)
    sound(160)
    const score = this.score()
    const best = Math.max(Number(localStorage.getItem('best-score')) || 0, score)
    localStorage.setItem('best-score', String(best))
    el('result').textContent = `Score ${score} · Best ${best}`
    el<HTMLButtonElement>('revive').hidden = this.revived
    el<HTMLButtonElement>('revive').disabled = localStorage.getItem('ads-consent') !== 'yes'
    el<HTMLFormElement>('score-form').querySelector('button')!.disabled = false
    el('score-message').textContent = ''
    el('over').hidden = false
    if (++gameOvers % 3 === 0) showInterstitial()
    void leaderboard()
  }

  currentScore() { return this.score() }
}

async function leaderboard() {
  try {
    const response = await fetch(`${api}/api/leaderboard`)
    if (!response.ok) throw new Error('Leaderboard unavailable')
    const data: { daily: { name: string, score: number }[], allTime: { name: string, score: number }[] } = await response.json()
    for (const [id, rows] of [['daily', data.daily], ['all-time', data.allTime]] as const) {
      const list = el(id)
      list.replaceChildren()
      for (const row of rows) {
        const li = document.createElement('li')
        li.textContent = `${row.name}: ${row.score}`
        list.append(li)
      }
    }
  } catch {
    el('score-message').textContent = 'Leaderboard unavailable. You can still play!'
  }
}

const scene = new Runner()
new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: 360, height: 640,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene,
})

el('start').onclick = () => { el('intro').hidden = true; scene.startRun(); showBanner() }
el('again').onclick = () => { el('over').hidden = true; scene.startRun() }
el('revive').onclick = () => showRewarded(() => scene.revive())
el('pause').onclick = () => scene.pause()
el('resume').onclick = () => scene.resume()
document.addEventListener('visibilitychange', () => { if (document.hidden) scene.pause() })
el('mute').onclick = () => {
  muted = !muted
  localStorage.setItem('muted', muted ? 'yes' : 'no')
  el('mute').textContent = muted ? '♪̸' : '♫'
  el('mute').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
}
el('mute').textContent = muted ? '♪̸' : '♫'
el('mute').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
if (!localStorage.getItem('ads-consent')) el('consent').hidden = false
for (const [id, choice] of [['accept', 'yes'], ['decline', 'no']] as const) {
  el(id).onclick = () => { localStorage.setItem('ads-consent', choice); el('consent').hidden = true }
}
el<HTMLFormElement>('score-form').onsubmit = async (event) => {
  event.preventDefault()
  const button = el<HTMLFormElement>('score-form').querySelector('button')!
  button.disabled = true
  try {
    const response = await fetch(`${api}/api/score`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: el<HTMLInputElement>('name').value.trim(), score: scene.currentScore() }),
    })
    if (!response.ok) throw new Error('Score could not be submitted')
    el('score-message').textContent = 'Score submitted!'
    await leaderboard()
  } catch {
    button.disabled = false
    el('score-message').textContent = 'Could not submit score. Check your name and try again.'
  }
}
