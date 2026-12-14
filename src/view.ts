import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Race, Track, END, L, xOf, zOf, random, type Car } from './game'
import { canvas, ground, span, water } from './terrain'

const plane = new T.PlaneGeometry(1, 1)
const cube = new T.BoxGeometry()
const ball = new T.IcosahedronGeometry(1, 1)
const rod = new T.CylinderGeometry(0.45, 0.6, 1, 7)
const leaf = new T.SphereGeometry(0.5, 6, 4)
const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.15)
const tire = new T.CylinderGeometry(0.49, 0.49, 0.42, 16)
const angle = Math.PI / 2
function texture(source: HTMLCanvasElement) {
  const map = new T.CanvasTexture(source)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function badge() {
  const c = canvas(192)
  c.fillStyle = '#ffdd24'
  c.strokeStyle = '#1a2433'
  c.lineWidth = 8
  c.beginPath()
  c.arc(96, 83, 72, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.beginPath()
  c.moveTo(72, 141)
  c.lineTo(96, 187)
  c.lineTo(120, 141)
  c.fill()
  c.fillStyle = '#11182c'
  c.fillRect(55, 43, 8, 87)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      c.fillStyle = (i + j) % 2 ? 'white' : '#101527'
      c.fillRect(63 + i * 19, 45 + j * 19, 19, 19)
    }
  return texture(c.canvas)
}
function glow() {
  const c = canvas(128),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.45, '#ffffff99')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return texture(c.canvas)
}
const halo = glow(),
  icon = badge()
const roofs: T.MeshStandardMaterial[] = []
const colors = new Map<string, T.Material>()
function paint(color: string, lit = true) {
  const key = color + lit
  if (!colors.has(key))
    colors.set(
      key,
      lit
        ? new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1 })
        : new T.MeshBasicMaterial({ color }),
    )
  return colors.get(key)!
}
function component(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  l = 1,
) {
  const m = new T.Mesh(geo, mat)
  m.scale.set(w, h, l)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function shade(
  parent: T.Object3D,
  color: string,
  x: number,
  z: number,
  w: number,
  l: number,
  opacity: number,
  y = 0.045,
) {
  const mat = new T.MeshBasicMaterial({
    map: halo,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  })
  const shadow = component(parent, plane, mat, x, y, z, w, l)
  shadow.rotation.x = -angle
  return shadow
}
function vehicle(player: boolean, night: boolean) {
  const root = new T.Group(),
    black = paint('#101729'),
    body = paint(player ? '#ff6202' : '#df123c')
  const box = (
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    geo: T.BufferGeometry = cube,
  ) => component(root, geo, mat, x, y, z, w, h, l)
  shade(root, '#020617', 0, 0.2, 4.8, 7.8, 0.93)
  box(black, 0, 0.48, 0, 2.5, 0.55, 5.1, rounded)
  box(body, 0, 0.9, 0, 2.64, 0.87, 5.15, rounded)
  box(paint('#102843'), 0, 1.34, 0.22, 2.23, 0.65, 3.1, rounded)
  box(player ? paint('#ff7814', false) : paint('#eff8ff'), 0, 1.68, 0.33, 2, 0.14, 1.46, rounded)
  box(paint('#5484ac'), 0, 1.58, -0.85, 1.87, 0.05, 0.18).rotation.x = -0.21
  box(paint('#355976'), 0, 1.56, -0.94, 1.92, 0.06, 0.69).rotation.x = -0.21
  for (const t of [-1, 1]) {
    box(body, t * 1.08, 1.5, 0.2, 0.11, 0.24, 2.35)
    box(black, t * 1.38, 1.16, -0.69, 0.33, 0.21, 0.26, rounded)
    box(paint('#f6ffff', false), t * 0.85, 1.12, -2.49, 0.75, 0.24, 0.3)
    box(paint('#ff1521', false), t * 0.8, 1.08, 2.51, 0.82, 0.23, 0.22)
    box(black, t * 0.84, 1.41, 2.08, 0.12, 0.38, 0.18)
    box(black, t * 0.48, 1.34, -1.8, 0.22, 0.04, 0.48)
    for (const z of [-1.56, 1.6]) {
      const wheel = box(paint('#101018'), t * 1.18, 0.5, z, 1, 1, 1, tire)
      wheel.rotation.z = angle
      wheel.name = 'wheel'
      box(paint('#939aa9'), t * 1.4, 0.5, z, 0.56, 0.08, 0.56, tire).rotation.z = angle
    }
    if (night) shade(root, '#bafaff', t * 0.88, -4.2, 2.8, 6, 0.53)
  }
  if (player) {
    shade(root, '#29f7ff', 0, 0, 6, 7, 0.8, 0.06).name = 'shield'
    for (const t of [-1, 1]) box(paint('#ffbf51', false), t * 1.14, 1.32, -1.68, 0.085, 0.045, 1.2)
    for (let i = 0; i < 4; i++) box(black, 0, 1.63, 1.18 + i * 0.16, 1.8, 0.06, 0.085)
    box(black, 0, 1.64, 2.1, 2.85, 0.15, 0.45)
    box(paint('#ffb320', false), 0, 1.7, 2.1, 2.6, 0.05, 0.1)
    const pointer = new T.Mesh(new T.ConeGeometry(0.78, 1.15, 3), paint('#ffe11b', false))
    pointer.rotation.x = -angle
    pointer.position.set(0, 1, -3.6)
    root.add(pointer)
  } else {
    box(paint('#1159ff', false), -0.48, 1.85, 0, 0.96, 0.18, 0.5)
    box(paint('#ff1532', false), 0.48, 1.85, 0, 0.96, 0.18, 0.5)
    shade(root, '#ff1449', 0, 0, 5, 7, 0.48)
  }
  return root
}

// The city is built once per track. Batching keeps draw calls independent of block count.
function city(root: T.Object3D, map: Track) {
  const rng = random(492 + map.index * 31),
    night = map.index === 2,
    port = map.index === 1
  const batches = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: T.Color }[]>()
  const tmp = new T.Object3D()
  const roofTiles: T.BufferGeometry[] = roofs.map(() => plane.clone())
  const roof = (
    tile: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    col = '#ffffff',
  ) => {
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, 1)
    tmp.rotation.set(-angle, 0, 0)
    tmp.updateMatrix()
    const geo = roofTiles[tile]
    if (!batches.has(geo)) batches.set(geo, [])
    batches.get(geo)!.push({ matrix: tmp.matrix.clone(), color: new T.Color(col) })
  }
  function add(
    geo: T.BufferGeometry,
    col: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
  ) {
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    tmp.rotation.set(0, ry, rz, 'YXZ')
    tmp.updateMatrix()
    if (!batches.has(geo)) batches.set(geo, [])
    batches.get(geo)!.push({ matrix: tmp.matrix.clone(), color: new T.Color(col) })
  }
  function palm(x: number, z: number) {
    const h = 3 + rng() * 2
    add(rod, '#905937', x, h / 2, z, 0.38, h, 0.38)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        r = i < 7 ? 1.03 : 0.52
      add(
        leaf,
        ['#24763a', '#559c36', '#438638', '#82b840'][i % 4],
        x + Math.cos(a) * r,
        h + (0.65 - r) * 1.1,
        z - Math.sin(a) * r,
        r * 2.35,
        0.24,
        0.57,
        a,
        i < 7 ? -0.33 : 0.61,
      )
    }
  }
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const x = i * L + 9,
        z = j * L + 9
      if (port) {
        for (let k = -1; k < 2; k++) {
          const col = ['#bb3419', '#126380', '#db9c23', '#497974', '#d2cec1'][Math.floor(rng() * 5)]
          const h = rng() > 0.46 ? 2.2 : 4.4
          add(cube, col, x + k * 2.35, h / 2, z, 2.22, h, 7.3)
          roof(2, x + k * 2.35, h + 0.02, z, 2.22, 7.3, col)
          for (const t of [-1, 1])
            add(cube, '#353c4b', x + k * 2.35 + t * 0.78, h / 2, z + 3.66, 0.06, h, 0.07)
        }
        continue
      }
      if (!night && ((i + j * 3) % 5 === 0 || rng() < 0.32)) {
        palm(x - 3, z - 2)
        palm(x + 2.8, z + 3)
        if ((i + j * 3) % 5 !== 0) {
          for (let k = 0; k < 15; k++)
            add(
              ball,
              k % 2 ? '#4a963a' : '#70b541',
              x + rng() * 5 - 2.5,
              0.5,
              z + rng() * 5 - 2.5,
              0.94,
              0.9,
              0.93,
            )
        }
        continue
      }
      const h = night ? 3 + rng() * 6 : 1.7 + rng() * 3.5,
        w = 4.2 + rng() * 2,
        d = 3 + rng() * 3
      const col = night ? '#263251' : ['#fff1d7', '#fff8ef', '#e4b28a', '#c7e7eb'][Math.floor(rng() * 4)]
      add(cube, col, x, h / 2, z, w, h, d)
      const neon = ['#ff299c', '#14efff', '#9966ff', '#ff6e60'][(i + j * 3) % 4]
      for (const t of [-1, 1]) {
        for (let k = 0.62; k < h - 0.2; k += 1.48) {
          add(cube, night ? neon : '#305172', x, k, z + (t * d) / 2, w * 0.9, 0.38, 0.06)
          add(cube, night ? neon : '#38556a', x + (t * w) / 2, k, z, 0.06, 0.38, d * 0.9)
        }
        add(cube, night ? neon : '#faf6e9', x, h + 0.1, z + (t * d) / 2, w + 0.28, 0.18, 0.21)
        add(cube, night ? neon : '#faf6e9', x + (t * w) / 2, h + 0.1, z, 0.21, 0.18, d)
      }
      const tile = night ? 3 : (i + j) % 3 === 0 ? 1 : 0
      roof(tile, x, h + 0.22, z, w + (night ? -0.18 : 0.36), d + (night ? -0.18 : 0.36))
      if (!night) {
        palm(x - 3, z + 2.9)
        palm(x + 3, z - 2.7)
      }
    }
  for (let i = 0; i < 32; i++) {
    const x = i * 6 - 18
    if (!night) {
      add(cube, '#f3ece2', -5.82, 0.52, x, 0.13, 0.12, 6)
      add(cube, '#726e72', -5.82, 0.3, x, 0.15, 0.6, 0.2)
      if (!port && i % 2 === 0) palm(x, END + 6.3)
      if (!port && i % 3 === 1) {
        palm(-5.45, x)
        const offset = -14 - rng() * 12
        add(leaf, '#ecf7ff', offset, 0.6, x, 2.2, 1.4, 6.3)
        add(leaf, '#214b70', offset, 1.09, x, 1.8, 0.72, 3.2)
        add(cube, '#e1f6ff', offset, 1.4, x + 0.38, 1.43, 0.22, 1.73)
      }
      if (port && i % 4 === 0) {
        add(cube, '#cf521b', x, 4, END + 9, 0.68, 8, 0.7)
        add(cube, '#f9a42a', x - 2, 8, END + 9, 13, 0.6, 0.6)
        add(cube, '#413138', x - 7, 6, END + 9, 0.1, 4, 0.12)
      }
    } else {
      for (const t of [-9, END + 9]) add(cube, '#202e56', x, 2.6, t, 5, 5.2, 5)
    }
  }
  for (const n of map.blocks) {
    const x = xOf(n),
      z = zOf(n)
    add(cube, '#202431', x, 0.6, z, 4, 1.1, 1.7)
    for (let k = -1.5; k < 2; k += 1) add(cube, '#ff8d16', x + k, 0.72, z, 0.46, 1.15, 1.72, 0, -0.3)
  }
  for (const [geo, items] of batches) {
    const tile = roofTiles.indexOf(geo)
    const batch = new T.InstancedMesh(geo, tile < 0 ? paint('#ffffff') : roofs[tile], items.length)
    if (tile >= 0) batch.name = 'roof'
    items.forEach((v, i) => {
      batch.setMatrixAt(i, v.matrix)
      batch.setColorAt(i, v.color)
    })
    batch.castShadow = true
    batch.receiveShadow = true
    root.add(batch)
  }
}

export class View {
  engine: T.WebGPURenderer
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 240)
  sun = new T.DirectionalLight()
  cars: T.Group[] = []
  markers = new Map<number, T.Sprite>()
  clouds: T.Mesh[] = []
  sparks: T.Mesh[] = []
  course?: Track
  cx = 0
  cz = 0
  quality = 0
  width = 0
  height = 0
  playerScreen = new T.Vector3()
  private playerRef?: Car
  constructor(el: HTMLCanvasElement) {
    this.engine = new T.WebGPURenderer({ canvas: el, antialias: true, alpha: false })
    this.engine.shadowMap.enabled = true
    this.engine.shadowMap.type = T.PCFShadowMap
  }
  async init() {
    await this.engine.init()
    const loader = new T.TextureLoader()
    const tiles = await Promise.all([0, 1, 2, 3].map((i) => loader.loadAsync('./tile' + i + '.webp')))
    for (const map of tiles) {
      map.colorSpace = T.SRGBColorSpace
      roofs.push(new T.MeshStandardMaterial({ map, roughness: 0.8 }))
    }
  }
  resize() {
    this.width = innerWidth
    this.height = innerHeight
    const maxPixels = [3200000, 2350000, 1600000, 1050000, 850000][this.quality]
    this.engine.setPixelRatio(
      Math.min(devicePixelRatio, 2.4, Math.sqrt(maxPixels / (this.width * this.height))),
    )
    this.engine.setSize(this.width, this.height, false)
    const a = this.width / this.height,
      large = Math.min(this.width, this.height) > 570
    const v = Math.min(106, Math.max(large ? 60 : 52, (large ? 52 : 40) / a)),
      c = this.camera
    c.left = (-v * a) / 2
    c.right = (v * a) / 2
    c.top = v / 2
    c.bottom = -v / 2
    c.updateProjectionMatrix()
  }
  load(race: Race) {
    this.disposeStage()
    const track = (this.course = race.track),
      i = track.index
    const s = (this.scene = new T.Scene())
    s.background = new T.Color(['#109dc0', '#745669', '#101632'][i])
    s.add(new T.HemisphereLight(['#e8f6ff', '#ffe6d9', '#b6beff'][i], '#88859a', i === 2 ? 1.75 : 1.68))
    const sun = (this.sun = new T.DirectionalLight(
      ['#fff2e2', '#ffb570', '#96baff'][i],
      i === 2 ? 1.3 : 2.12,
    ))
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(1536)
    Object.assign(sun.shadow.camera, { left: -62, right: 62, bottom: -62, top: 62, near: 1, far: 220 })
    sun.shadow.normalBias = 0.045
    sun.shadow.bias = -0.0003
    sun.target.position.set(END / 2, 0, END / 2)
    s.add(sun, sun.target)
    const land = component(
      s,
      plane,
      new T.MeshStandardMaterial({ map: texture(ground(track)), roughness: i === 2 ? 0.34 : 0.91 }),
      END / 2,
      0,
      END / 2,
      span,
      span,
    )
    land.rotation.x = -angle
    land.receiveShadow = true
    land.name = 'land'
    // Continue the shoreline and ground beyond the course limits.
    const outer = component(
      s,
      plane,
      paint(['#e7cfa6', '#a18d81', '#1b2844'][i]),
      END / 2 + 100,
      -0.08,
      END / 2,
      END + 232,
      500,
    )
    outer.rotation.x = -angle
    if (i !== 2) outer.position.x += 10
    if (i !== 2) {
      const ocean = texture(water(i === 1))
      ocean.wrapT = T.RepeatWrapping
      ocean.repeat.y = 3
      const beach = component(
        s,
        plane,
        new T.MeshBasicMaterial({ map: ocean }),
        -38.4,
        0.024,
        END / 2,
        64,
        192,
      )
      beach.rotation.x = -angle
      beach.name = 'land'
    }
    city(s, track)
    this.cars = [race.player, ...race.rivals].map((_, k) => {
      const v = vehicle(k === 0, i === 2)
      v.children.forEach((m) => {
        if (m instanceof T.Mesh && !m.material.transparent) m.castShadow = true
      })
      s.add(v)
      return v
    })
    for (const id of track.flags) {
      const flag = new T.Sprite(new T.SpriteMaterial({ map: icon, depthWrite: false }))
      flag.position.set(xOf(id), 2, zOf(id))
      flag.scale.setScalar(4.6)
      s.add(flag)
      this.markers.set(id, flag)
    }
    for (let n = 0; n < 36; n++) {
      const m = component(
        s,
        ball,
        new T.MeshBasicMaterial({
          color: n % 2 ? '#dde5ed' : '#ffffff',
          transparent: true,
          depthWrite: false,
        }),
        0,
        0,
        0,
      )
      this.clouds.push(m)
    }
    for (let n = 0; n < 20; n++)
      this.sparks.push(
        component(s, cube, paint(n % 2 ? '#ffc321' : '#ff5700', false), 0, 0, 0, 0.18, 0.2, 0.7),
      )
    this.cx = race.player.x
    this.cz = race.player.z - 6
    this.resize()
  }
  disposeStage() {
    this.sun.shadow.dispose()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh && o.name === 'roof') o.geometry.dispose()
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o instanceof T.Mesh && o.name === 'land') {
        o.material.map.dispose()
        o.material.dispose()
      }
      if (o instanceof T.Sprite || (o instanceof T.Mesh && o.material.transparent)) o.material.dispose()
    })
    this.markers.clear()
    this.clouds = []
    this.sparks = []
  }
  draw(race: Race, dt: number) {
    if (race.track !== this.course) this.load(race)
    const p = race.player,
      cam = this.camera,
      lerp = 1 - Math.exp(-dt * 5)
    this.cx += (p.x + Math.sin(p.angle) * 5 - this.cx) * lerp
    this.cz += (p.z - Math.cos(p.angle) * 6 - this.cz) * lerp
    if (this.playerRef !== p) {
      this.playerRef = p
      this.cx = p.x
      this.cz = p.z - 6
    }
    const x = T.MathUtils.clamp(
      this.cx,
      this.course?.index === 2 ? -cam.left - 13 : -cam.left * 0.42 - 6,
      END + 13 + cam.left,
    )
    const z = T.MathUtils.clamp(this.cz, cam.top - 14, END + 14 - cam.top)
    cam.position.set(x, 95, z + 27)
    cam.lookAt(x, 0, z)
    cam.updateMatrixWorld()
    this.playerScreen.set(p.x, 1, p.z).project(cam)
    this.sun.target.position.set(x, 0, z)
    this.sun.position.set(x - 38, this.course?.index === 1 ? 39 : 75, z - 31)
    this.sun.castShadow = this.quality < 3
    const update = (c: Car, k: number) => {
      const v = this.cars[k]
      v.position.set(c.x, 0, c.z)
      v.rotation.y = -c.angle
      for (const part of v.children) {
        if (part.name === 'wheel') part.rotateY(dt * 22)
        if (part.name === 'shield')
          part.visible = race.immunity > 0 && Math.floor(race.clock * 10) % 4 !== 0
      }
    }
    update(p, 0)
    race.rivals.forEach((r, i) => update(r, i + 1))
    for (let i = 0; i < this.sparks.length; i++) {
      const m = this.sparks[i],
        t = 1.25 - race.timer,
        a = i * 2.4,
        r = 1 + t * (4 + (i % 6))
      m.visible = race.phase === 'crash' && t < 0.76
      if (m.visible) {
        m.position.set(p.x + Math.sin(a) * r, 1 + 9 * t - 13 * t * t, p.z + Math.cos(a) * r)
        m.rotation.set(t * 8, a, 0)
      }
    }
    for (const [id, m] of this.markers) {
      m.visible = race.flags.has(id)
      m.position.y = 2.3 + 0.5 * Math.sin(race.clock * 4 + id)
    }
    this.clouds.forEach((m, i) => {
      const puff = race.smoke[Math.floor(i / 12)],
        a = i * 2.4
      m.visible = !!puff
      if (!puff) return
      const r = (i % 4) * 0.68
      m.position.set(puff.x + Math.cos(a) * r, 1 + (i % 3) * 0.4, puff.z + Math.sin(a) * r)
      m.scale.setScalar(0.72 + Math.min(1, (3 - puff.ttl) * 3) + 0.3 * Math.sin(a + race.clock * 3))
      ;(m.material as T.Material).opacity = Math.min(0.76, puff.ttl)
    })
    this.engine.render(this.scene, cam)
  }
}
