export const names = ['코발트 코스트', '선셋 하버', '네온 디스트릭트']
export const N = 9,
  L = 18,
  END = (N - 1) * L
export const dx = [0, 1, 0, -1],
  dz = [-1, 0, 1, 0]
export const xOf = (id: number) => (id % N) * L,
  zOf = (id: number) => Math.floor(id / N) * L
export const tick = 1 / 60
export type Point = { x: number; z: number }
export type Car = Point & { node: number; dir: number; travel: number; stun: number; angle: number }
export type Phase = 'play' | 'pause' | 'crash' | 'clear' | 'end'
export type Effect = 'flag' | 'smoke' | 'crash' | 'clear' | 'stun' | 'low'
export type Puff = Point & { ttl: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const pos = (id: number) => ({ x: xOf(id), z: zOf(id) })
const car = (node: number, dir: number): Car => ({
  ...pos(node),
  node,
  dir,
  travel: 0,
  angle: (dir * Math.PI) / 2,
  stun: 0,
})
const layouts = [
  { flags: [0, 5, 8, 20, 24, 28, 40, 44, 55, 61, 72, 79], blocks: [12, 34, 57] },
  { flags: [1, 7, 18, 22, 26, 38, 42, 54, 58, 62, 73, 78], blocks: [14, 29, 51, 65] },
  { flags: [3, 8, 10, 24, 27, 40, 44, 56, 60, 64, 72, 80], blocks: [13, 21, 33, 37, 59] },
]
export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export class Track {
  roads = Array.from({ length: N * N }, (_, id) =>
    dx.map((v, d) => {
      const x = (id % N) + v,
        z = Math.floor(id / N) + dz[d]
      return x < 0 || x >= N || z < 0 || z >= N ? -1 : z * N + x
    }),
  )
  blocks: number[]
  flags: number[]
  index: number
  constructor(index: number) {
    this.index = index
    const layout = layouts[index]
    this.blocks = layout.blocks
    this.flags = layout.flags
    const rand = random(181 + index * 31)
    // Remove links only if the rest of the course stays traversable.
    let removed = 0
    for (let i = 0; i < 500 && removed < 27 + index * 4; i++) {
      const id = Math.floor(rand() * N * N),
        d = 1 + Math.floor(rand() * 2),
        to = this.roads[id][d]
      if (to < 0 || ([76, 67, 58, 49, 40].includes(id) && d === 2)) continue
      if ([id, to].some((n) => this.roads[n].filter((a) => a >= 0).length <= 2)) continue
      this.roads[id][d] = this.roads[to][(d + 2) % 4] = -1
      if (this.cost(76).some((v, n) => v === Infinity && !this.blocks.includes(n))) {
        this.roads[id][d] = to
        this.roads[to][(d + 2) % 4] = id
      } else removed++
    }
  }
  cost(target: number) {
    const q = [target],
      dist = Array<number>(N * N).fill(Infinity)
    dist[target] = 0
    for (let i = 0; i < q.length; i++) {
      for (const node of this.roads[q[i]]) {
        if (node >= 0 && !this.blocks.includes(node) && dist[node] === Infinity) {
          dist[node] = dist[q[i]] + 1
          q.push(node)
        }
      }
    }
    return dist
  }
}
export class Race {
  track: Track
  score = 0
  lives = 3
  fuel = 100
  lap = 1
  phase: Phase = 'play'
  clock = 0
  timer = 0
  immunity = 0
  cooldown = 0
  queued = -1
  flags: Set<number>
  smoke: Puff[] = []
  player!: Car
  rivals: Car[] = []
  onEffect: (e: Effect) => void = () => {}
  constructor(index = 0) {
    this.track = new Track(index)
    this.flags = new Set(this.track.flags)
    this.spawn()
  }
  private spawn() {
    this.player = car(this.track.index === 0 ? 64 : 76, 0)
    this.rivals = [0, 8, 36, 44, 4].slice(0, 3 + this.track.index).map((n) =>
      car(
        n,
        this.track.roads[n].findIndex((to) => to >= 0 && !this.track.blocks.includes(to)),
      ),
    )
    this.queued = -1
    this.immunity = 3
    this.cooldown = 0
    this.smoke = []
  }
  next() {
    if (this.phase !== 'clear') return
    const i = (this.track.index + 1) % 3
    if (!i) this.lap++
    this.track = new Track(i)
    this.flags = new Set(this.track.flags)
    this.fuel = 100
    this.phase = 'play'
    this.spawn()
  }
  steer(d: number) {
    if (this.phase !== 'play') return
    const p = this.player
    if (d === (p.dir + 2) % 4 && p.travel > 0) {
      p.node = this.track.roads[p.node][p.dir]
      p.travel = L - p.travel
      p.dir = d
      this.queued = -1
    } else this.queued = d
  }
  release() {
    if (this.phase !== 'play' || this.fuel <= 4 || this.cooldown > 0) return
    const p = this.player
    this.smoke.push({ x: p.x - dx[p.dir] * 2, z: p.z - dz[p.dir] * 2, ttl: 3 })
    this.fuel -= 4
    this.cooldown = 1.3
    this.onEffect('smoke')
  }
  private choose(c: Car, index: number) {
    const links = this.track.roads[c.node],
      back = (c.dir + 2) % 4
    const options = [0, 1, 2, 3].filter((d) => links[d] >= 0)
    if (index < 0) {
      if (options.includes(this.queued)) {
        c.dir = this.queued
        this.queued = -1
      } else if (links[c.dir] < 0)
        c.dir = options.find((d) => d !== back && !this.track.blocks.includes(links[d])) ?? back
      return
    }
    let target = this.player.node
    if (index % 3 === 1) {
      for (let i = 0; i < 2; i++) {
        const next = this.track.roads[target][this.player.dir]
        if (next < 0 || this.track.blocks.includes(next)) break
        target = next
      }
    }
    if (index % 3 === 2 && distance(c, this.player) > L * 3)
      target = this.track.flags[Math.floor(this.clock / 6) % 12]
    const cost = this.track.cost(target)
    const safe = options.filter((d) => !this.track.blocks.includes(links[d]))
    c.dir =
      safe.filter((d) => d !== back).sort((a, b) => cost[links[a]] - cost[links[b]])[0] ??
      safe[0] ??
      back
  }
  private advance(c: Car, index: number, speed: number) {
    if (c.stun > 0) {
      c.stun -= tick
      c.angle += tick * 5
      return
    }
    if (c.travel === 0) this.choose(c, index)
    c.travel += speed * tick
    if (c.travel >= L) {
      c.node = this.track.roads[c.node][c.dir]
      c.travel -= L
      this.choose(c, index)
    }
    c.x = xOf(c.node) + dx[c.dir] * c.travel
    c.z = zOf(c.node) + dz[c.dir] * c.travel
    const delta = (c.dir * Math.PI) / 2 - c.angle
    c.angle += Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.24
  }
  step() {
    if (this.phase === 'crash') {
      if ((this.timer -= tick) <= 0) {
        if (!this.lives) this.phase = 'end'
        else {
          this.spawn()
          this.fuel = Math.max(this.fuel, 55)
          this.phase = 'play'
        }
      }
      return
    }
    if (this.phase !== 'play') return
    this.clock += tick
    this.immunity -= tick
    this.cooldown -= tick
    this.fuel = Math.max(0, this.fuel - tick * 0.82)
    if (this.fuel <= 15 && this.fuel + tick * 0.82 > 15) this.onEffect('low')
    this.smoke = this.smoke.filter((s) => (s.ttl -= tick) > 0)
    const p = this.player
    this.advance(p, -1, 13)
    for (const n of this.flags) {
      if (distance(p, pos(n)) < 2.2) {
        this.flags.delete(n)
        this.score += 200
        this.onEffect('flag')
        if (!this.flags.size) {
          this.score += Math.floor(this.fuel) * 10
          this.phase = 'clear'
          this.onEffect('clear')
          return
        }
      }
    }
    let hit = this.track.blocks.some((id) => distance(p, pos(id)) < 2.5)
    this.rivals.forEach((r, i) => {
      this.advance(r, i, Math.min(12, 8.4 + this.track.index * 0.78 + (this.lap - 1) * 0.5 + i * 0.1))
      if (r.stun <= 0 && this.smoke.some((s) => distance(s, r) < 3.3)) {
        r.stun = 3.1
        this.score += 50
        this.onEffect('stun')
      }
      if (r.stun <= 0 && this.immunity <= 0 && distance(p, r) < 3.45) hit = true
    })
    if (hit || this.fuel <= 0) {
      this.phase = 'crash'
      this.timer = 1.25
      this.lives--
      this.onEffect('crash')
    }
  }
}
