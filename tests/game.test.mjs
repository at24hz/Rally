import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, Track, L } from '../src/game.ts'

for (let i = 0; i < 3; i++) {
  test('코스 ' + (i + 1) + ' 도로 연결과 모든 깃발 수집', () => {
    const t = new Track(i),
      cost = t.cost(76)
    assert.equal(new Set(t.flags).size, 12)
    for (const id of t.flags) assert.ok(isFinite(cost[id]))
    t.roads.forEach((links, n) =>
      links.forEach((to, d) => {
        if (to >= 0) assert.equal(t.roads[to][(d + 2) % 4], n)
      }),
    )
    const r = new Race(i)
    r.rivals = []
    let prev = -1
    for (let tick = 0; tick < 60 * 120 && r.phase === 'play'; tick++) {
      const p = r.player
      // Route to the closest uncollected flag and buffer the next turn.
      const at = p.travel === 0 ? p.node : t.roads[p.node][p.dir]
      if (prev !== at) {
        prev = at
        const costs = t.cost(at)
        const targets = [...r.flags].filter((n) => n !== at).sort((a, b) => costs[a] - costs[b])
        if (targets.length) {
          const remaining = t.cost(targets[0])
          const turn = t.roads[at].findIndex((n) => n >= 0 && remaining[n] === remaining[at] - 1)
          if (p.travel === 0 || turn !== (p.dir + 2) % 4) r.steer(turn)
          else r.queued = turn
        }
      }
      r.step()
      assert.ok(Number.isFinite(p.x + p.z))
    }
    assert.equal(r.phase, 'clear')
    assert.ok(r.score >= 2400)
    const saved = r.score
    r.next()
    assert.equal(r.score, saved)
    assert.equal(r.track.index, (i + 1) % 3)
    assert.equal(r.lap, i === 2 ? 2 : 1)
    assert.equal(r.fuel, 100)
    assert.equal(r.flags.size, 12)
  })
}
test('예약 회전 및 즉시 유턴 시 위치 보존', () => {
  const r = new Race()
  for (let i = 0; i < 24; i++) r.step()
  const old = r.player.z
  r.steer(2)
  assert.equal(r.player.dir, 2)
  r.step()
  assert.ok(r.player.z > old && r.player.z - old < 1)
  r.steer(1)
  for (let i = 0; i < 30; i++) r.step()
  assert.equal(r.player.dir, 1)
  assert.ok(r.player.x > L)
})
test('연막 연속 입력, 추격차 정지 및 일시 정지', () => {
  const r = new Race()
  r.release()
  r.release()
  assert.equal(r.fuel, 96)
  r.rivals[0] = { ...r.player }
  r.step()
  assert.ok(r.rivals[0].stun > 0)
  assert.equal(r.score, 50)
  r.phase = 'pause'
  const before = JSON.stringify(r)
  for (let i = 0; i < 60; i++) r.step()
  assert.equal(JSON.stringify(r), before)
})
test('충돌 후 재출발, 연료 소진과 게임 종료', () => {
  const r = new Race()
  r.immunity = 0
  r.rivals[0] = { ...r.player }
  r.step()
  assert.equal(r.phase, 'crash')
  for (let i = 0; i < 80; i++) r.step()
  assert.equal(r.lives, 2)
  assert.ok(r.immunity > 0)
  r.lives = 1
  r.fuel = 0.001
  r.step()
  for (let i = 0; i < 80; i++) r.step()
  assert.equal(r.phase, 'end')
})
