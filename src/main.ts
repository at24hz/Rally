import '@fontsource/noto-sans-kr/800.css'
import './style.css'
import { Race, names, xOf, zOf, END, tick, type Effect } from './game'
import type { View } from './view'
import { AudioFX } from './audio'
import { read, record } from './storage'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const home = el('home'),
  hud = el('hud'),
  world = el<HTMLCanvasElement>('world')
const radar = el<HTMLCanvasElement>('radar').getContext('2d')!,
  panel = el<HTMLDialogElement>('panel')
const start = el<HTMLButtonElement>('start'),
  smoke = el<HTMLButtonElement>('smoke')
const audio = new AudioFX()
const score = (n: number) => String(n).padStart(6, '0')
read().then((best) => (el('best').textContent = score(best)))
let selected = 0,
  game: Race | undefined,
  view: View | undefined
let action = () => {},
  last = 0,
  elapsed = 0,
  noteUntil = 0
let fpsTime = 0,
  frames = 0,
  good = 0,
  lastDraw = 0
let gesture: { id: number; x: number; y: number } | null = null
let offline = '오프라인 파일을 준비하고 있습니다.'
function choose(index: number) {
  selected = index
  const art = el('art')
  art.style.backgroundImage = 'url(./route' + index + '.webp)'
  art.style.setProperty('--sky', ['#0861b6', '#7e2d41', '#12103f'][index])
  Array.from(el('courses').children).forEach((btn, i) =>
    btn.setAttribute('aria-pressed', String(i === index)),
  )
}
names.forEach((name, i) => {
  const b = document.createElement('button')
  b.className = 'course'
  b.style.setProperty(
    '--photo',
    'url("' + new URL('./route' + i + '.webp', document.baseURI).href + '")',
  )
  b.innerHTML = '<em>0' + (i + 1) + '</em><span>' + name + '</span><svg><use href="#check"/></svg>'
  b.onclick = () => choose(i)
  el('courses').append(b)
})
choose(0)
function show(title: string, detail: string, label: string, cb: () => void, back = true) {
  el('eyebrow').textContent = game
    ? 'STAGE 0' + (game.track.index + 1) + '  /  ' + names[game.track.index]
    : 'RALLY OVERDRIVE'
  panel.querySelector('h2')!.textContent = title
  el('detail').innerHTML = detail
  el('confirm').textContent = label
  el('back').hidden = !back
  el('dismiss').hidden = back
  action = cb
  audio.engine(false)
  gesture = null
  if (!panel.open) panel.showModal()
}
el('confirm').onclick = () => {
  panel.close()
  action()
}
el('dismiss').onclick = () => panel.close()
el('back').onclick = menu
panel.oncancel = (e) => {
  if (game) {
    e.preventDefault()
    if (game.phase === 'pause') resume()
  }
}
el('guide').onclick = () =>
  show(
    '게임 방법',
    '<p><b>목표</b>추격차와 차단물을 피해 깃발 12개를 모으세요. 남은 연료는 보너스 점수가 됩니다.</p>' +
      '<p><b>방향 전환</b>화면을 상하좌우로 밀면 다음 갈림길에서 회전합니다. 반대로 밀면 즉시 유턴합니다.</p>' +
      '<p><b>연막</b>오른쪽 아래 버튼으로 추격차를 멈추세요. 한 번에 연료 4%를 사용합니다.</p>' +
      '<p><b>키보드</b>방향키로 조작하고 스페이스바로 연막을 사용합니다. Esc로 잠시 멈춥니다.</p>' +
      '<p><b>iPhone</b>Safari 공유 메뉴에서 홈 화면에 추가를 선택하세요.</p>' +
      '<p id="offline">' +
      offline +
      '</p>',
    '확인',
    () => {},
    false,
  )
el('sound').onclick = () => {
  audio.toggle()
  el('sound')
    .querySelector('use')!
    .setAttribute('href', audio.enabled ? '#audio' : '#mute')
  el('sound').setAttribute('aria-label', audio.enabled ? '소리 끄기' : '소리 켜기')
}
function menu() {
  if (game) choose(game.track.index)
  game = undefined
  panel.close()
  home.hidden = false
  world.hidden = hud.hidden = true
  audio.engine(false)
}
function notice(msg: string, duration = 1.6) {
  el('note').textContent = msg
  noteUntil = performance.now() + duration * 1000
}
function effect(e: Effect) {
  audio.sound(e)
  if (e === 'low') notice('연료 부족')
  if (e === 'flag') notice('깃발 +200', 0.68)
  if (e === 'stun') notice('추격차 정지 +50', 0.82)
  if (e === 'crash')
    notice((game!.fuel <= 0 ? '연료 소진' : '충돌') + '  ·  남은 차량 ' + game!.lives, 1.25)
}
function begin() {
  last = 0
  elapsed = 0
  frames = fpsTime = good = 0
  const r = game!
  r.onEffect = effect
  home.hidden = true
  world.hidden = hud.hidden = false
  view!.resize()
  view!.draw(r, 0)
  paint(r)
  notice('화면을 밀어 방향 전환  ·  깃발 12개 수집', 2.7)
}
async function launch() {
  start.disabled = true
  home.inert = true
  start.querySelector('span')!.textContent = '준비 중'
  try {
    audio.init()
    if (!view) {
      const { View } = await import('./view')
      const candidate = new View(world)
      await candidate.init()
      view = candidate
    }
    game = new Race(selected)
    begin()
  } catch (err) {
    console.error(err)
    menu()
    show(
      '실행할 수 없습니다',
      '브라우저의 3D 그래픽 지원과 오프라인 파일 다운로드 상태를 확인해 주세요.',
      '확인',
      () => {},
      false,
    )
  } finally {
    start.disabled = false
    home.inert = false
    start.querySelector('span')!.textContent = '게임 시작'
  }
}
start.onclick = launch
function resume() {
  if (!game) return
  panel.close()
  audio.init()
  game.phase = 'play'
  last = 0
  elapsed = 0
}
function pause() {
  if (!game || game.phase !== 'play') return
  game.phase = 'pause'
  show(
    '일시 정지',
    '점수 ' + score(game.score) + '　·　깃발 ' + (12 - game.flags.size) + '/12',
    '계속하기',
    resume,
  )
}
el('stop').onclick = pause
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('pagehide', pause)
window.addEventListener('blur', pause)
window.addEventListener('resize', () => {
  if (!view || !game) return
  if (Math.abs(innerWidth - view.width) > 50 || Math.abs(innerHeight - view.height) > 90) pause()
  view.resize()
  view.draw(game, 0)
})
world.onpointerdown = (e) => {
  if (gesture || game?.phase !== 'play') return
  world.setPointerCapture(e.pointerId)
  gesture = { id: e.pointerId, x: e.clientX, y: e.clientY }
}
world.onpointermove = (e) => {
  if (!gesture || gesture.id !== e.pointerId) return
  const dx = e.clientX - gesture.x,
    dy = e.clientY - gesture.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
  game?.steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0)
  gesture = null
}
world.onlostpointercapture = (e) => {
  if (gesture?.id === e.pointerId) gesture = null
}
smoke.onpointerdown = (e) => {
  e.preventDefault()
  game?.release()
}
smoke.onclick = (e) => {
  if (!e.detail) game?.release()
}
window.onkeydown = (e) => {
  if (panel.open || e.ctrlKey || e.metaKey || e.altKey) return
  const dir = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key)
  if (dir >= 0) {
    e.preventDefault()
    if (game) game.steer(dir)
    else choose((selected + (dir === 1 || dir === 2 ? 1 : 2)) % 3)
  } else if (game && e.code === 'Space') {
    e.preventDefault()
    game.release()
  } else if (game && e.key === 'Escape') pause()
  else if (!game && !start.disabled && e.key === 'Enter' && document.activeElement === document.body)
    void launch()
}
function map(r: Race) {
  const c = radar,
    s = 278 / END
  c.clearRect(0, 0, 320, 320)
  c.save()
  c.translate(21, 21)
  c.beginPath()
  c.strokeStyle = '#617188'
  c.lineWidth = 5
  r.track.roads.forEach((links, id) => {
    for (const n of links)
      if (n > id) {
        c.moveTo(xOf(id) * s, zOf(id) * s)
        c.lineTo(xOf(n) * s, zOf(n) * s)
      }
  })
  c.stroke()
  c.fillStyle = '#ffda1c'
  for (const n of r.flags) c.fillRect(xOf(n) * s - 7, zOf(n) * s - 7, 14, 14)
  c.lineWidth = 4
  c.strokeStyle = '#ff8645'
  for (const n of r.track.blocks) {
    const x = xOf(n) * s,
      y = zOf(n) * s
    c.beginPath()
    c.moveTo(x - 6, y - 6)
    c.lineTo(x + 6, y + 6)
    c.moveTo(x - 6, y + 6)
    c.lineTo(x + 6, y - 6)
    c.stroke()
  }
  for (const a of r.rivals) {
    c.fillStyle = a.stun > 0 ? '#a1a6b0' : '#ff3552'
    c.beginPath()
    c.arc(a.x * s, a.z * s, 9, 0, Math.PI * 2)
    c.fill()
  }
  c.translate(r.player.x * s, r.player.z * s)
  c.rotate(r.player.angle)
  c.fillStyle = '#43fff3'
  c.strokeStyle = '#002b43'
  c.beginPath()
  c.moveTo(0, -17)
  c.lineTo(13, 13)
  c.lineTo(0, 8)
  c.lineTo(-13, 13)
  c.closePath()
  c.stroke()
  c.fill()
  c.restore()
}
let oldScore = -1
const cornerControls = ['stats', 'radar', 'stop', 'gauges', 'smoke'].map((id) => el(id))
let bounds: DOMRect[] = []
window.addEventListener('resize', () => {
  bounds = []
})
function paint(r: Race) {
  // Keep the road visible even when passing directly below fixed controls.
  const v = view!,
    pos = v.playerScreen
  const x = ((pos.x + 1) * v.width) / 2,
    y = ((1 - pos.y) * v.height) / 2
  if (!bounds.length) bounds = cornerControls.map((node) => node.getBoundingClientRect())
  bounds.forEach((b, i) =>
    cornerControls[i].classList.toggle(
      'overlap',
      x > b.left - 32 && x < b.right + 32 && y > b.top - 36 && y < b.bottom + 36,
    ),
  )
  if (oldScore !== r.score) {
    el('points').textContent = score(r.score)
    el('best').textContent = score(record(r.score))
    oldScore = r.score
  }
  const write = (id: string, value: string) => {
    const node = el(id)
    if (node.textContent !== value) node.textContent = value
  }
  write('collected', 12 - r.flags.size + '/12')
  write('lives', '× ' + r.lives)
  const fuel = el('tank').firstElementChild as HTMLElement
  fuel.style.width = Math.ceil(r.fuel) + '%'
  fuel.style.backgroundColor = r.fuel < 20 ? '#ff4959' : ''
  smoke.disabled = r.cooldown > 0 || r.fuel <= 4 || r.phase !== 'play'
  write('dir', ['↑', '→', '↓', '←'][r.queued] || '')
  if (performance.now() > noteUntil) write('note', '')
  map(r)
}
function loop(now: number) {
  requestAnimationFrame(loop)
  if (!game || !view || panel.open || document.hidden) return
  const r = game
  const dt = last ? Math.min(0.15, (now - last) / 1000) : 0
  last = now
  elapsed += dt
  while (elapsed >= tick) {
    r.step()
    elapsed -= tick
  }
  const cap = view.quality === 4 ? 30 : 60
  if (now - lastDraw < 1000 / cap - 1) return
  const gap = now - lastDraw
  lastDraw = now
  view.draw(r, Math.min(0.12, gap / 1000))
  paint(r)
  if (frames % 6 === 0) audio.engine(r.phase === 'play', r.clock)
  frames++
  fpsTime += Math.min(gap, 140)
  if (fpsTime > 2200) {
    const fps = (1000 * frames) / fpsTime
    const old = view.quality
    good = fps >= cap * 0.96 ? good + 1 : 0
    if (fps < cap * 0.84) view.quality = Math.min(4, old + 1)
    else if (good > 4 && old > 0) {
      view.quality--
      good = 0
    }
    if (old !== view.quality) view.resize()
    frames = fpsTime = 0
  }
  if (r.phase === 'clear') {
    show(
      '코스 완주',
      '연료 보너스 +' + Math.floor(r.fuel) * 10 + '<br>누적 점수 ' + score(r.score),
      '다음 코스',
      () => {
        r.next()
        begin()
      },
    )
  } else if (r.phase === 'end') {
    show(
      '게임 종료',
      '최종 점수 ' + score(r.score) + '<br>최고 기록 ' + el('best').textContent,
      '다시 도전',
      () => {
        selected = r.track.index
        void launch()
      },
    )
  }
}
requestAnimationFrame(loop)
async function prepareOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    offline = '오프라인 모드는 HTTPS 배포본에서 지원합니다.'
    return
  }
  try {
    const service = await navigator.serviceWorker.register('./sw.js')
    const worker = service.installing
    if (worker)
      await new Promise<void>((resolve, reject) => {
        const check = () => {
          if (worker.state === 'redundant') reject()
          else if (worker.state === 'activated' || worker.state === 'installed') resolve()
        }
        worker.addEventListener('statechange', check)
        check()
      })
    await navigator.serviceWorker.ready
    offline = '오프라인 플레이 준비 완료'
  } catch {
    offline = '파일 저장 실패 · 연결과 저장 공간을 확인한 후 다시 열어 주세요.'
  }
  const node = el('offline')
  if (node) node.textContent = offline
}
void prepareOffline()
