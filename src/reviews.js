import { painter, walker } from './sprites.js'
import { hologram, projecting, transfer } from './hologram.js'

const STORE = 'office-tycoon.reviewed.v1'

// A completion belongs to one pane and one turn, even across a panel reload.
export function reviewQueue(storage) {
  let receipts = new Map()
  try {
    receipts = new Map(JSON.parse(storage.getItem(STORE) ?? '[]'))
  } catch {
    // The in-memory queue still works when the panel has no local storage.
  }
  const pending = new Map()
  let viewing = null
  let lastFocus
  function save() {
    try { storage.setItem(STORE, JSON.stringify([...receipts])) } catch { /* session only */ }
  }
  function sync(seats) {
    pending.clear()
    let dirty = false
    for (const seat of seats) {
      const { key, staff } = seat
      if (staff.state === 'working' && receipts.delete(key)) dirty = true
      if (!staff.id || staff.state !== 'done' || staff.reviewable === false) continue
      if (receipts.get(key) !== staff.since) pending.set(key, seat)
    }
    if (dirty) save()
    if (viewing && pending.get(viewing.key)?.staff.since !== viewing.since) viewing = null
  }
  function focus(key, opened = false) {
    if (key === false || key === undefined) return
    if (viewing && viewing.key !== key) {
      receipts.set(viewing.key, viewing.since)
      if (receipts.size > 1500) receipts.delete(receipts.keys().next().value)
      pending.delete(viewing.key)
      viewing = null
      save()
    }
    // A startup snapshot or a repeated focus poll is not a new visit.
    if (pending.has(key) && (opened || (lastFocus !== undefined && key !== lastFocus))) {
      viewing = { key, since: pending.get(key).staff.since }
    }
    lastFocus = key
  }
  return {
    sync, focus, pending,
    get viewing() { return viewing?.key ?? null },
    ordered: () => [...pending.values()].sort((a,b) => a.staff.since - b.staff.since)
  }
}

function drawCourier(canvas, seat, unit, dark, active) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!unit) return
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  const p = painter(ctx, 6, 4, dark)
  const light = active ? '#5efde0' : '#ffcb68'
  p(-3, 16, 15, 1, dark ? '#314865' : '#a9a1a0')
  p(-1, 16, 11, 1, light)
  const sprite = (q) => {
    walker(q, seat.staff, 1, false, false, null, 'project')
    // A folded report held in the courier's hand.
    q(6, 6, 6, 8, '#162740')
    q(7, 7, 4, 6, light)
    q(10, 7, 1, 1, '#ffffff')
    q(8, 9, 2, 1, '#345079')
    q(8, 11, 2, 1, '#345079')
  }
  if (projecting(unit)) hologram(p, unit, sprite)
  else sprite(p)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

export function reviewRail(queue, open) {
  const root = document.getElementById('reviews')
  const line = document.getElementById('review-line')
  const hint = document.getElementById('review-hint')
  const entries = new Map()
  const scroll = (key) => {
    const el = entries.get(key)?.button
    if (!el) return
    const left = el.offsetLeft - line.scrollLeft
    if (left < 0) line.scrollLeft += left
    else if (left + el.offsetWidth > line.clientWidth) line.scrollLeft += left + el.offsetWidth - line.clientWidth
  }
  let status = ''
  function sync(active, opening) {
    const seats = queue.ordered()
    for (const [key, item] of entries) {
      if (queue.pending.has(key)) continue
      item.button.disabled = true
    }
    seats.forEach((seat, i) => {
      const { key, desk, staff } = seat
      let item = entries.get(key)
      if (!item) {
        const button = document.createElement('button')
        button.type = 'button'
        const canvas = document.createElement('canvas')
        canvas.width = 42
        canvas.height = 44
        const name = document.createElement('span')
        button.append(canvas, name)
        item = { button, canvas, name, unit: null }
        entries.set(key, item)
        button.addEventListener('click', () => {
          const current = queue.pending.get(key)
          if (current) open(current)
        })
        button.addEventListener('mouseenter', () => { hint.textContent = button.title })
        button.addEventListener('mouseleave', () => { hint.textContent = status })
        line.append(button)
      }
      const { button, name } = item
      item.seat = seat
      button.style.order = i
      button.disabled = false
      button.setAttribute('aria-current', String(key === active))
      button.setAttribute('aria-busy', String(opening?.busy && opening.key === key || false))
      const title = staff.name || staff.label || desk.name
      const label = (desk.host || 'Local') + ' · ' + title
      button.title = label
      button.setAttribute('aria-label', '查看 ' + label)
      name.textContent = title
    })
    const count = queue.pending.size
    document.getElementById('review-count').textContent = String(count)
    root.hidden = !entries.size
    status = opening?.busy ? '正在打开…' : opening?.text && queue.pending.has(opening.key) ? '打开失败，点击重试' :
      queue.viewing ? '查看中 · 离开会话后归队休息' : '点击小人查看'
    if (!line.matches(':hover') || opening?.busy || opening?.text) hint.textContent = status
    if (queue.viewing) scroll(queue.viewing)
  }
  function step(walkers, dark, instant, active) {
    for (const [key, item] of entries) {
      const waiting = queue.pending.has(key)
      const atRail = walkers.get(key)?.mode === 'review'
      const target = waiting && atRail ? { x: 0, y: 0, mode: 'ready' } : null
      item.unit = transfer(item.unit, target, instant)
      if (!waiting && !item.unit) {
        item.button.remove()
        entries.delete(key)
        continue
      }
      drawCourier(item.canvas, item.seat, item.unit, dark, key === active)
    }
    root.hidden = !entries.size
  }
  return { sync, step, scroll, holds: (key) => entries.has(key) }
}
