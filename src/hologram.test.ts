import { assert, test } from 'orca/testing'
import { hologram, projecting, transfer } from './hologram.js'

const home = { x: 12, y: 23, mode: 'desk' }
const coffee = { x: 58, y: 91, mode: 'away' }

test('agents dissolve and rebuild at endpoints without walking through the room', () => {
  for (const [a,b] of [[home, coffee], [coffee, home]]) {
    let unit = a
    const modes = new Set<string>()
    for (let i = 0; i < 20; i++) {
      unit = transfer(unit, b)
      modes.add(unit.mode)
      const spot = unit.mode === 'teleport-out' ? a : b
      assert.deepEqual([unit.x, unit.y], [spot.x, spot.y])
    }
    assert.deepEqual([...modes], ['teleport-out', 'teleport-in', b.mode])
    assert.equal(unit, b)
    assert.equal(transfer(a, b, true), b)
  }
})

test('a recalled agent reverses its scan and a cancelled helper disappears', () => {
  const leaving = transfer(transfer(home, coffee), coffee)
  const back = transfer(leaving, home)
  assert.equal(back.level, leaving.level + 1)
  assert.equal(transfer(back, home), home)
  const stool = { ...coffee, mode: 'seated' }
  let v = transfer(null, stool)
  assert.ok(projecting(v))
  for (let i = 0; i < 8; i++) v = transfer(v, { ...stool })
  assert.equal(v.mode, 'seated')
  v = transfer(v, null)
  assert.equal(v.mode, 'teleport-out')
  assert.equal(transfer(v, stool), stool)
  for (let i = 0; i < 10; i++) v = transfer(v, null)
  assert.equal(v, null)
})

test('the reconstruction plane clips the sprite and keeps cyan and violet scans distinct', () => {
  for (const helper of [true, false]) {
    const strokes: unknown[][] = []
    hologram((...args: unknown[]) => strokes.push(args), { level: 3 },
      (paint: (...args: unknown[]) => void) => paint(1, 0, 6, 15, '#000000'), helper)
    assert.deepEqual(strokes.find(([x, y, width]) => x === 1 && y === 8 && width === 6),
      [1, 8, 6, 7, helper ? '#eb8bff' : '#4cf1ff'])
  }
})
