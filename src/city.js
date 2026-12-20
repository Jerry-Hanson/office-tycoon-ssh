// One static panorama per hall. Keep the skyline stable while resizing the panel.
export function cityWindow(p, w, h) {
  let seed = 3919
  const roll = (n) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n
  const rect = (x, y, width, height, color) => {
    const x0 = Math.max(0, x)
    const y0 = Math.max(0, y)
    const x1 = Math.min(w, x + width)
    const y1 = Math.min(h, y + height)
    if (x1 > x0 && y1 > y0) p(x0, y0, x1 - x0, y1 - y0, color)
  }
  const fade = (a, b, t) => '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')
  const sun = Math.round(w * 0.64)
  const base = h - 5
  const sky = [[9, 14, 44], [41, 32, 93], [109, 52, 141], [219, 88, 149]]
  for (let y = 0; y < 48; y++) rect(0, y, w, 1, fade(sky[y >> 4], sky[1 + (y >> 4)], (y % 16) / 16))
  for (let i = 0; i < w / 4; i++) rect(roll(w), roll(22), 1, 1, roll(5) ? '#675da5' : '#a7dcff')

  // A scan-lined disc, with its lower bands disappearing into the distant roofs.
  for (let r = 32; r >= 14; r -= 3) {
    for (let y = -r; y <= r; y++) {
      const dx = Math.round(Math.sqrt(r * r - y * y))
      rect(sun - dx, 25 + y, 2 * dx + 1, 1, 'rgba(255,62,147,0.065)')
    }
  }
  for (let y = -13; y <= 13; y++) {
    if (y >= 0 && (y % 4 === 0 || (y >= 8 && y % 4 === 1))) continue
    const dx = Math.round(Math.sqrt(180 - y * y))
    rect(sun - dx, 25 + y, 2 * dx + 1, 1, fade([255, 208, 139], [255, 49, 137], (y + 13) / 26))
  }
  for (let i = 0; i < w / 8; i++) rect(roll(w), 18 + roll(20), 4 + roll(24), 1, 'rgba(255,132,204,0.24)')
  for (let x = 0; x < w; x += 4) {
    const y = 32 + roll(12)
    rect(x, y, 5 + roll(6), 17, '#563882')
    rect(x + 1, y - roll(6), 1, 8, '#563882')
    rect(x + 1, y + 2, 2, 1, '#de71c6')
  }

  // Towers on either side of a low central avenue. The sun catches their inside edges.
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -3; x < w;) {
      const width = 7 + roll(8) + layer * 4
      const mid = x + (width >> 1)
      const inside = mid < sun ? x + width - 1 : x
      const y = Math.max(16 + layer * 12 + roll(22), 40 + layer * 6 - Math.max(0, Math.abs(mid - sun) - 14))
      const face = layer ? '#0b122b' : '#252051'
      const glow = roll(3) ? '#47daef' : '#ff58b2'
      rect(x, y, width, base - y, face)
      rect(mid - 2, y - 2, 4, 2, face)
      rect(inside, y, 1, base - y, layer ? '#593975' : '#9c51a0')
      if (roll(3) === 0) {
        rect(mid, y - 9, 1, 8, face)
        rect(mid, y - 9, 1, 1, '#ff7abf')
      }
      for (let j = y + 3; j < base; j += 3) {
        for (let k = x + 2; k < x + width - 2; k += 3) {
          const n = roll(10)
          if (n < 5) rect(k, j, 2, 1, n === 0 ? glow : layer ? '#295486' : '#554d93')
        }
      }
      if (layer || roll(2)) {
        const stripe = inside === x ? x + 1 : x + width - 2
        rect(stripe - 1, y, 3, 13, 'rgba(176,103,255,0.22)')
        rect(stripe, y, 1, 4 + roll(10), glow)
        rect(stripe === x + 1 ? stripe : stripe - 3, y, 4, 1, glow)
      }
      x += width - roll(3)
    }
  }

  // An elevated rail and a passing commuter train.
  rect(0, base - 10, w, 3, '#080e20')
  rect(0, base - 10, w, 1, '#42598b')
  for (let x = 12; x < w; x += 26) rect(x, base - 8, 3, 8, '#090f22')
  const train = Math.round(w * 0.24)
  rect(train - 18, base - 12, 55, 1, '#76398e')
  rect(train, base - 15, 35, 5, '#2b4073')
  rect(train, base - 14, 37, 3, '#0f2344')
  for (let x = train + 1; x < train + 34; x += 4) rect(x, base - 14, 3, 1, '#8ff5ff')
  rect(train, base - 11, 37, 1, '#f64da6')
  rect(train + 36, base - 12, 3, 1, '#ecffff')
  for (const x of [0, w - 4]) rect(x, 0, 4, h, '#0b1726')
  rect(0, base, w, 5, '#0b1726')
  rect(0, base, w, 1, '#306380')
  for (let x = 8; x < w - 12; x += 38) rect(x, base + 2, 9, 1, '#45e7ed')
}
