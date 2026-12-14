import { END, L, Track, random, xOf, zOf } from './game'

export function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c.getContext('2d')!
}
export const span = END + 32
export function water(port: boolean) {
  const c = canvas(1024),
    rng = random(341)
  const sea = c.createLinearGradient(0, 0, 1024, 0)
  sea.addColorStop(0, port ? '#393753' : '#004481')
  sea.addColorStop(0.78, port ? '#99575f' : '#00a6b2')
  sea.addColorStop(1, port ? '#f9ac61' : '#74ecda')
  c.fillStyle = sea
  c.fillRect(0, 0, 1024, 1024)
  for (let n = 0; n < 34000; n++) {
    const x = rng() * 1024,
      y = rng() * 1024
    c.fillStyle = rng() < 0.53 ? '#ffffff27' : '#002a6114'
    c.fillRect(x, y, 1 + rng() * 13, 0.6 + rng() * 2.1)
    if (rng() > 0.968) c.fillRect(x, y, 7, 2)
  }
  for (let n = 0; n < 16; n++) {
    c.strokeStyle = '#efffff52'
    c.lineWidth = 1 + rng() * 2
    c.beginPath()
    for (let y = 0; y <= 1024; y += 2)
      c.lineTo(1022 - n * 2 + (7 + n) * Math.sin(y * 0.0675) + rng() * 11, y)
    c.stroke()
  }
  return c.canvas
}
export function ground(map: Track) {
  const ctx = canvas(3072),
    scale = ctx.canvas.width / span,
    rand = random(180)
  const index = map.index,
    night = index === 2
  const rect = (color: string, x: number, z: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, z, w, h)
  }
  ctx.scale(scale, scale)
  ctx.translate(16, 16)
  const edges = (render: (length: number) => void) => {
    map.roads.forEach((links, n) => {
      for (const d of [1, 2]) {
        if (links[d] < 0) continue
        ctx.save()
        ctx.translate(xOf(n), zOf(n))
        if (d === 2) ctx.rotate(Math.PI / 2)
        render(L)
        ctx.restore()
      }
    })
  }
  rect(['#eddaac', '#ac9082', '#1d253f'][index], -16, -16, span, span)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const x = i * L,
        z = j * L
      rect(['#74ad62', '#998d88', '#22223a'][index], x, z, L, L)
      if (!index) {
        for (let k = 0; k < 6; k++) rect('#c7f77a24', x + k * 3, z, 1.5, L)
        if ((i + j * 3) % 5 === 0) {
          rect('#fff5e5', x + 5, z + 5, 8, 8)
          rect('#32d8ee', x + 5.4, z + 5.4, 7.2, 7.2)
          for (let k = 0; k < 12; k++)
            rect('#96f7fa', x + 5.4 + rand() * 6, z + 5.5 + rand() * 6, 1.2, 0.09)
        }
      }
    }
  const border = (w: number, color: string) => {
    edges((l) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-w, -w, l + 2 * w, w * 2, 1.5)
      ctx.fill()
    })
  }
  border(5.2, night ? '#373c5c' : '#bdb2a5')
  border(4.95, night ? '#50506e' : '#e6dfd4')
  border(4.08, '#252e3f')
  border(3.9, ['#545c67', '#5a5056', '#212440'][index])
  edges((l) => {
    // Weathered lane paint, rubber marks, curbs and light pools.
    for (const t of [-1, 1]) {
      for (let k = 0; k < 13; k++) rect('#050a1612', 0, (0.9 + rand() * 2) * t, l, 0.04 + rand() * 0.14)
      rect(night ? '#8b93b7' : '#efe7ce', 4, 3.52 * t, l - 8, 0.1)
      for (let k = 4; k < l - 4; k++) {
        rect(k % 2 ? '#eee7db' : '#c75847', k, t * 4 - 0.09, 1, 0.19)
        rect('#12182540', k, t * 4.52 - 0.5, 0.025, 1)
      }
      if (night) {
        const hue = rand() < 0.5 ? '21,195,255' : '255,20,131'
        const g = ctx.createRadialGradient(l / 2, t * 4, 0.1, l / 2, t * 4, 6)
        g.addColorStop(0, 'rgba(' + hue + ',.66)')
        g.addColorStop(1, 'rgba(' + hue + ',0)')
        ctx.fillStyle = g
        ctx.fillRect(2, -6, l - 4, 12)
        for (let i = 0; i < 95; i++)
          rect('rgba(' + hue + ',.15)', l / 2 + rand() * 6 - 3, t * rand() * 4, rand() * 0.7, 0.05)
      }
    }
    for (let k = 4; k < l - 4; k += 3) rect('#ffd771', k, -0.08, 1.65, 0.16)
    if (rand() < 0.42) for (let k = -3; k <= 3; k++) rect('#eee8d499', 4.1, k - 0.24, 1.18, 0.48)
  })
  if (!night) rect('#fffaca', -6.45, -16, 0.2, span)
  const data = ctx.getImageData(0, 0, 3072, 3072),
    px = data.data
  for (let i = 0; i < px.length; i += 4) {
    const grain = (rand() - 0.5) * 20
    px[i] += grain
    px[i + 1] += grain
    px[i + 2] += grain
  }
  ctx.putImageData(data, 0, 0)
  return ctx.canvas
}
