import { vi } from 'vitest'

export const jpegData = '/9j/4AAQ'

// jsdom decodes no images and has no canvas: every file is an image of the given size, unless readable is false.
// Returns the drawImage spy
export function mockImages ({ width = 800, height = 600, readable = true } = {}) {
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage })
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(`data:image/jpeg;base64,${jpegData}`)
  vi.stubGlobal('Image', class {
    naturalWidth = width
    naturalHeight = height
    set src (url) {
      queueMicrotask(() => readable ? this.onload() : this.onerror())
    }
  })
  URL.createObjectURL = vi.fn(() => 'blob:image')
  URL.revokeObjectURL = vi.fn()
  return drawImage
}
