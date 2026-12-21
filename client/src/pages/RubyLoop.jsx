import { memo, useEffect, useRef } from 'react'

// Draw the ribbed loop once. The front half overlaps the far side of the ring.
function draw(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, 680, 280)
  const center = (t) => [
    339 + 251 * Math.cos(t),
    152 + 77 * Math.sin(t) - 49 * Math.cos(t) - 24 * Math.cos(2 * t) + 21 * Math.sin(3 * t),
  ]
  function section(t) {
    const [x, y] = center(t)
    const [x2, y2] = center(t + 0.001)
    const a = Math.atan2(y2 - y, x2 - x)
    const r = 52 + 8 * Math.sin(t * 2 - 0.5) + 4 * Math.sin(t * 3 + 0.2)
    const tilt = 0.79 * Math.cos(t)
    return Array.from({ length: 81 }, (_, k) => {
      const v = (k * Math.PI) / 80
      const normal = r * Math.cos(v),
        offset = r * tilt * Math.sin(v)
      return [
        x - normal * Math.sin(a) + offset * Math.cos(a),
        y + normal * Math.cos(a) + offset * Math.sin(a),
      ]
    })
  }
  const points = 160
  function half(start, end, step) {
    let prev = section(start)
    for (let i = 1; i <= points / 2; i++) {
      const t = start + ((end - start) * i) / (points / 2)
      const next = section(t)
      const light = 0.53 + 0.32 * Math.sin(t * 3 + 0.46) + 0.17 * Math.cos(t * 5)
      for (let j = 1; j < next.length; j++) {
        const u = j / 80
        const gleam =
          Math.exp(-Math.pow((u - 0.35 - 0.16 * Math.sin(t * 4)) / 0.086, 2)) *
          Math.pow(Math.max(0, Math.cos(t * 4 - 0.8)), 4)
        const lum = 4 + 23 * light + 17 * Math.sin(u * Math.PI) + 51 * gleam + (step ? 3 : -3)
        ctx.beginPath()
        ctx.moveTo(...prev[j - 1])
        ctx.lineTo(...prev[j])
        ctx.lineTo(...next[j])
        ctx.lineTo(...next[j - 1])
        ctx.closePath()
        ctx.fillStyle = ctx.strokeStyle = 'hsl(354 95% ' + lum + '%)'
        ctx.lineWidth = 0.8
        ctx.fill()
        ctx.stroke()
      }
      ctx.beginPath()
      next.forEach(([x, y]) => ctx.lineTo(x, y))
      ctx.strokeStyle = 'rgba(255,160,161,' + (0.38 + light * 0.49) + ')'
      ctx.lineWidth = 2.1
      ctx.stroke()
      prev = next
    }
  }
  half(Math.PI, Math.PI * 2, false)
  half(Math.PI, 0, true)
}

export default memo(function RubyLoop() {
  const ref = useRef(null)
  useEffect(() => {
    draw(ref.current)
  }, [])
  return <canvas ref={ref} className="ruby-loop" width="1360" height="560" aria-hidden="true" />
})
