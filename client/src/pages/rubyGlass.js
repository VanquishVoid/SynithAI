import { animate } from 'animejs'

const { cos, sin, PI } = Math
const tau = 2 * PI
const profiles = [
  { speed: .36, depth: .13, waves: 3, hue: -8 },
  { speed: .8, depth: .26, waves: 5, hue: 0 },
  { speed: 1.92, depth: .35, waves: 9, hue: 6 },
  { speed: .55, depth: .24, waves: 4, hue: -18 }
]

// Cache the glass bevel and studio lights once, then project each disc in 3D.
function lens() {
  const image = document.createElement('canvas')
  image.width = image.height = 384
  const c = image.getContext('2d')
  c.translate(192, 192)
  c.arc(0, 0, 190, 0, tau)
  c.clip()
  function layer(gradient, stops) {
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, '#' + color))
    c.fillStyle = gradient
    c.fillRect(-192, -192, 384, 384)
  }
  layer(c.createRadialGradient(0,0,0,0,0,190), [
    [0,'38000962'], [.65,'53000777'], [.82,'a5000b66'], [.90,'ed00134a'],
    [.94,'ff0d236a'], [.965,'87000edd'], [.984,'ff2437ee'], [1,'ffbe9c']
  ])
  layer(c.createConicGradient(0,0,0), [
    [0,'68000724'], [.12,'ff081528'], [.22,'ff483c50'], [.255,'ff593658'],
    [.27,'ffddd681'], [.30,'ff252544'], [.47,'a1000022'], [.55,'19000584'],
    [.63,'ff10102a'], [.66,'ffaaa470'], [.68,'ff454540'], [.72,'3100005b'],
    [.79,'d5000932'], [.81,'fff6f67a'], [.84,'ff575749'], [1,'68000724']
  ])
  return image
}

export function mountGlass(canvas) {
  const ctx = canvas.getContext('2d')
  const disc = lens()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const state = { ...profiles[1], entry: 0, pulse: 0, orbit: 0, infinity: 0, halo: 0, artist: 0 }
  let width, height, ratio, frame, last, intro, transition, turn
  let phase = 0, x = 0, y = 0, targetX = 0, targetY = 0
  const pieces = Array.from({ length: 168 }, (_, i) => ({ angle: tau * i / 168 }))
  // Reuse a small light texture instead of rasterizing hundreds of gradients per frame.
  const glow = document.createElement('canvas')
  glow.width = glow.height = 128
  const light = glow.getContext('2d')
  const pool = light.createRadialGradient(64,64,0,64,64,64)
  pool.addColorStop(0, '#ff142b57')
  pool.addColorStop(.5, '#fa00151c')
  pool.addColorStop(1, '#ff565600')
  light.fillStyle = pool
  light.fillRect(0, 0, 128, 128)

  function draw(now) {
    const dt = Math.min(.05, (now - (last ?? now)) / 1000)
    last = now
    if (!reduced.matches) phase += dt * (state.speed * (1 - state.orbit) + state.orbit * (.32 + .34 * state.artist))
    const follow = 1 - Math.exp(-6 * dt)
    x += (targetX - x) * follow
    y += (targetY - y) * follow
    const scroll = reduced.matches || state.orbit ? 0 : Math.min(1, Math.max(0, window.scrollY / (innerHeight * .32)))
    const scale = width < 760 ? .91 : .87
    const radius = Math.min(width * (width < 760 ? .095 : .067), height * .16)
    const a = Math.min(width * .448 - radius, height * 1.36)
    const b = Math.min(height * .266, a * .67) * (1 + .06 * y)
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.scale(ratio, ratio)
    ctx.translate(width / 2, height * .65)
    ctx.scale(scale * (1 + scroll * .075), scale * (1 + scroll * .055))
    ctx.rotate(x * .026)
    const sweep = phase * .12 + x * .23 + scroll * .58
    const shape = state.infinity + state.halo
    const extent = Math.min(width * .14, height * .35)
    for (const p of pieces) {
      const angle = p.angle + sweep
      const progress = Math.max(0, Math.min(1, state.entry * 2 - (1 + sin(angle)) / 2))
      const grow = 1 - (1 - progress) ** 3
      // Blend integer harmonics to keep the loop seamless during mood changes.
      const base = Math.floor(state.waves)
      const mix = state.waves - base
      const wave = (1 - mix) * sin(base * angle - phase)
        + mix * sin((base + 1) * angle - phase) + .39 * cos(8 * angle + phase * 1.3)
      const swell = state.pulse * (.5 + .5 * cos(3 * angle - phase))
      p.z = sin(angle)
      p.dx = cos(angle)
      p.light = (.5 + .5 * cos(3 * angle - phase * 1.6 - x)) ** 5
      p.x = a * cos(angle) * (1.25 - grow * .25)
      p.y = b * p.z + b * .105 * p.z ** 2 + radius * (.07 * wave - (1 - grow) * .8)
      const size = radius * (1 + state.depth * wave * (1 - .78 * state.orbit) + (.12 + .22 * state.orbit) * p.z + .24 * swell)
      const clearance = Math.min(1, Math.abs(p.dx) * 2.9)
      const limit = b * (.66 + .46 * clearance) + radius * .08 * p.z
      p.r = grow * Math.min(size, limit, height * .185)
      p.dy = sin(angle) * b / a
      p.rotation = 0
      if (shape > 0) {
        // A figure eight crosses at different depths. Orient each lens across
        // the path tangent, then blend the projection back into the orbit.
        const loop = state.infinity / shape
        const u = angle + PI / 2
        const twist = .51 * sin(2 * u)
        const dx = loop * 1.02 * cos(2 * u) + (1 - loop) * cos(u)
        const dy = -sin(u)
        const reach = extent * (1 + .025 * sin(phase * 3))
        const thickness = .245 + loop * (.057 + .048 * cos(u))
          + .018 * sin(angle * 4 - phase * 3) + .034 * state.artist
        p.x = (1 - shape) * p.x + reach * (loop * twist + (1 - loop) * sin(u)) * shape
        p.y = (1 - shape) * p.y + reach * cos(u) * shape
        p.r = (1 - shape) * p.r + grow * extent * thickness * shape
        p.z = (1 - shape) * p.z + shape * sin(u)
        p.rotation = Math.atan2(dy, dx) * shape
      }
    }
    pieces.sort((u, v) => u.z - v.z)
    // Pool the reflected light below the ring, with a softer halo behind each disc.
    ctx.globalCompositeOperation = 'lighter'
    for (const p of pieces) {
      if (p.r < 1) continue
      ctx.save()
      ctx.globalAlpha = (.3 + .44 * p.light) * (1 - .38 * state.orbit)
      ctx.translate(p.x, p.y)
      ctx.scale(p.r * 1.6, p.r * 1.65)
      ctx.drawImage(glow, -1, -1, 2, 2)
      ctx.restore()
      ctx.save()
      ctx.globalAlpha = (.32 + .31 * p.light) * (1 - .6 * state.orbit)
      ctx.translate(p.x, p.y + p.r * .94)
      ctx.scale(p.r * 1.4, p.r * .35)
      ctx.drawImage(glow, -1, -1, 2, 2)
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'source-over'
    // Project along the radial and vertical axes, retaining a thin edge in profile.
    for (const p of pieces) {
      if (p.r < 1) continue
      ctx.save()
      ctx.translate(p.x, p.y)
      const face = Math.hypot(.148 + .095 * state.orbit, p.dx)
      ctx.rotate(p.rotation)
      ctx.transform(face * (1 - shape) + .24 * shape, p.dy * p.dx / face * (1 - shape), 0, 1, 0, 0)
      ctx.drawImage(disc, -p.r, -p.r, 2 * p.r, 2 * p.r)
      if (p.light > .01) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = p.light * .55
        ctx.drawImage(disc, -p.r, -p.r, 2 * p.r, 2 * p.r)
      }
      ctx.restore()
    }
    if (!reduced.matches) frame = requestAnimationFrame(draw)
  }

  function refresh() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight / 1.4
    canvas.style.setProperty('--ring-y', (canvas.parentElement.offsetTop + height * .45) + 'px')
    ratio = Math.min(devicePixelRatio, 1.6, 2100 / width)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    refresh()
  }
  function move(event) {
    if (reduced.matches || event.pointerType === 'touch') return
    targetX = event.clientX / innerWidth * 2 - 1
    targetY = event.clientY / innerHeight * 2 - 1
  }
  function reset() { targetX = targetY = 0 }
  function motion() {
    if (reduced.matches) {
      intro?.complete()
      turn?.complete()
      transition?.complete()
      state.entry = 1
      reset()
      x = y = 0
    }
    refresh()
  }
  const observer = new ResizeObserver(resize)
  resize()
  if (reduced.matches) state.entry = 1
  else intro = animate(state, { entry: 1, duration: 1450, ease: 'inOutCubic' })
  observer.observe(canvas)
  window.addEventListener('pointermove', move)
  document.addEventListener('pointerleave', reset)
  reduced.addEventListener('change', motion)
  return {
    setScene(scene, artist) {
      turn?.cancel()
      const target = {
        orbit: Number(scene !== 'home'), infinity: Number(scene === 'register'),
        halo: Number(scene === 'halo'), artist: Number(artist)
      }
      if (reduced.matches) {
        Object.assign(state, target)
        refresh()
      } else {
        turn = animate(state, { ...target, duration: 1050, ease: 'inOutCubic' })
      }
    },
    setMood(i) {
      transition?.cancel()
      const profile = profiles[i]
      canvas.style.filter = 'hue-rotate(' + profile.hue + 'deg)'
      if (reduced.matches) {
        Object.assign(state, profile, { pulse: 0 })
        refresh()
      } else {
        transition = animate(state, {
          ...profile, pulse: [0, 1, 0], duration: 940, ease: 'inOutCubic'
        })
      }
    },
    dispose() {
      turn?.cancel()
      intro?.cancel()
      transition?.cancel()
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', reset)
      reduced.removeEventListener('change', motion)
    }
  }
}
