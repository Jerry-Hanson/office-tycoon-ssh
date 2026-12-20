// One scan lasts 750 ms at the office's eight frames per second.
const FRAMES = 6
export const projecting = (unit) => unit?.mode === 'teleport-out' || unit?.mode === 'teleport-in'

// Only the source and destination exist. Reverse the scan in place if a job is
// cancelled or resumes mid-transfer. A null target means leave the office.
export function transfer(from, target, instant = false) {
  if (instant || (!from && !target)) return target
  if (!from) return { ...target, mode: 'teleport-in', level: 0 }
  const here = target && from.x === target.x && from.y === target.y
  if (here && !projecting(from)) return target
  const level = (from.level ?? FRAMES) + (here ? 1 : -1)
  if (here && level >= FRAMES) return target
  if (level < 0) return target ? { ...target, mode: 'teleport-in', level: 0 } : null
  return { ...(here ? target : from), mode: here ? 'teleport-in' : 'teleport-out', level }
}

// Draw in sprite coordinates. The masked painter reveals real sprite rows
// below the scan line, with a thin field of pixel fragments above it.
export function hologram(p, unit, sprite, helper = false) {
  const step = unit.level
  const edge = 16 - Math.round(16 * step / FRAMES)
  const glow = helper ? '#eb8bff' : '#4cf1ff'
  const field = helper ? 'rgba(206,91,255,0.22)' : 'rgba(50,222,255,0.22)'
  const paint = (x, y, w, h, color) => {
    const first = Math.max(edge, y)
    if (y + h > first) p(x, first, w, y + h - first, first < edge + 2 ? glow : color)
  }
  paint.cyber = p.cyber
  p(-1, -1, 10, 17, field)
  p(-2, 15, 12, 1, glow)
  p(0, 16, 8, 1, field)
  sprite(paint)
  for (let i = 0; i < 16; i += 2) p(-1, i, 10, 1, field)
  for (let i = 0; i < 9; i++) {
    const y = (i * 7 + 18 - step * 3) % 18 - 1
    p((i * 5 + step) % 14 - 3, y, 1, 1, i % 3 ? glow : '#edffff')
  }
  p(-2, edge - 1, 12, 3, field)
  p(-2, edge, 12, 1, glow)
  p(1, edge, 6, 1, '#f2ffff')
}
