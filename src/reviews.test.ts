import { assert, test } from 'orca/testing'
import { reviewQueue } from './reviews.js'

const seat = (key: string, since: number, state = 'done', reviewable = true) => ({
  key, staff: { id: 'pane', name: 'Shared title', since, state, reviewable }
})
const local = seat('local|pane', 100)
const remote = seat('lg1|local|pane', 200)
function memory() {
  let saved: string | null = null
  return {
    getItem: () => saved,
    setItem: (_: string, value: string) => { saved = value }
  }
}

test('completed conversations queue oldest first, independent of desk order and titles', () => {
  const q = reviewQueue(memory())
  const seats = [remote, local, seat('cancelled', 20, 'done', false), seat('working', 0, 'working'),
    seat('blocked', 0, 'blocked'), seat('needs-input', 1, 'waiting'), seat('watch', 2, 'monitoring')]
  q.sync(seats)
  q.sync(seats)
  assert.deepEqual(q.ordered(), [local, remote])
  q.focus(remote.key)
  q.focus(null)
  assert.equal(q.pending.size, 2, 'the initial tab is not a new visit')
  q.focus(remote.key)
  q.focus(false)
  q.sync(seats)
  q.focus(remote.key)
  assert.equal(q.pending.size, 2, 'unavailable focus, polling and time do not acknowledge a job')
  assert.equal(q.viewing, remote.key)
  q.focus(local.key)
  assert.deepEqual(q.ordered(), [local])
  assert.equal(q.viewing, local.key)
  q.focus(null)
  assert.equal(q.pending.size, 0)
})

test('clicking a completed job already in focus still requires leaving it', () => {
  const storage = memory()
  const q = reviewQueue(storage)
  q.focus(remote.key)
  q.sync([remote])
  q.focus(remote.key, true)
  assert.equal(q.viewing, remote.key)
  assert.equal(storage.getItem(), null)
  q.focus(null)
  assert.ok(!storage.getItem()?.includes('Shared title'))
  const next = reviewQueue(storage)
  next.sync([remote, local])
  assert.deepEqual(next.ordered(), [local])
  next.sync([seat(remote.key, 400), local])
  assert.equal(next.pending.size, 2)
})

test('a new turn, a closed task or a missing SSH host cannot mark a later completion read', () => {
  const q = reviewQueue(memory())
  q.sync([remote])
  q.focus(remote.key, true)
  q.sync([])
  q.focus(false)
  q.sync([remote])
  assert.equal(q.pending.size, 1)
  q.focus(remote.key, true)
  q.sync([seat(remote.key, 301, 'working')])
  assert.equal(q.pending.size, 0)
  q.sync([seat(remote.key, 302)])
  q.focus(null)
  assert.equal(q.pending.size, 1)
  q.focus(remote.key)
  q.sync([seat(remote.key, 303)])
  q.focus(local.key)
  assert.equal(q.pending.size, 1)
})
