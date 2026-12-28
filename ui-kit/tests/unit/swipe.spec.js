import { describe, expect, it, vi } from 'vitest'
import { useSwipe } from '../../src/composables/useSwipe.js'

const swipe = (from, to) => {
  const onLeft = vi.fn()
  const onRight = vi.fn()
  const { startSwipe, endSwipe } = useSwipe({ onLeft, onRight })
  startSwipe({ touches: [{ clientX: from.x, clientY: from.y }] })
  endSwipe({ changedTouches: [{ clientX: to.x, clientY: to.y }] })
  return { left: onLeft.mock.calls.length, right: onRight.mock.calls.length }
}

describe('useSwipe', () => {
  it('calls onLeft when the finger moves far enough to the left', () => {
    expect(swipe({ x: 300, y: 400 }, { x: 240, y: 410 })).toEqual({ left: 1, right: 0 })
  })

  it('calls onRight when the finger moves far enough to the right', () => {
    expect(swipe({ x: 100, y: 400 }, { x: 180, y: 380 })).toEqual({ left: 0, right: 1 })
  })

  it('ignores a movement that is too short', () => {
    expect(swipe({ x: 300, y: 400 }, { x: 241, y: 400 })).toEqual({ left: 0, right: 0 })
  })

  it('leaves a touch at the left edge to the edge swipe of the frame', () => {
    expect(swipe({ x: 32, y: 400 }, { x: 200, y: 400 })).toEqual({ left: 0, right: 0 })
  })

  it('ignores a movement that is not clearly sideways, like scrolling', () => {
    expect(swipe({ x: 300, y: 400 }, { x: 220, y: 460 })).toEqual({ left: 0, right: 0 })
  })
})
