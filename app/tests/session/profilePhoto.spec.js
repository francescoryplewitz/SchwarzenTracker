import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { jpegData, mockImages } from '../setup/imageFile.js'
import currentUser from '../fixtures/currentUser.json'
import { getValue, setValue } from '../../src/offline/kvStore.js'
import { lastSyncedAt, stopSync, syncNow } from '../../src/offline/sync.js'
import { currentUser as storedUser, refreshCurrentUser } from '../../src/session/currentUser.js'
import { UnreadableImageError, profilePhoto, removeProfilePhoto, saveProfilePhoto } from '../../src/session/profilePhoto.js'

const file = new File(['image'], 'me.png', { type: 'image/png' })
const updatedAt = '2026-12-28T10:00:00.000Z'
const photoUrl = `data:image/jpeg;base64,${jpegData}`

const answerUser = photoUpdatedAt => server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json({ ...currentUser, photoUpdatedAt })))

beforeEach(async () => {
  await setValue('me', currentUser)
  await setValue('profilePhoto', null)
  await refreshCurrentUser()
})

afterEach(async () => {
  await stopSync()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('profilePhoto', () => {
  it('uploads the middle square of the image and stores it', async () => {
    const drawImage = mockImages({ width: 800, height: 600 })
    let body
    server.use(http.put(apiUrl('/user/photo'), async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ ...currentUser, photoUpdatedAt: updatedAt })
    }))

    await saveProfilePhoto(file)

    expect(drawImage.mock.calls[0].slice(1)).toEqual([100, 0, 600, 600, 0, 0, 512, 512])
    expect(body).toEqual({ data: jpegData })
    expect(profilePhoto.value).toBe(photoUrl)
    expect(storedUser.value.photoUpdatedAt).toBe(updatedAt)
    expect(await getValue('profilePhoto')).toEqual({ updatedAt, data: jpegData })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:image')
  })

  it('rejects a file that is no readable image without a request', async () => {
    mockImages({ readable: false })

    await expect(saveProfilePhoto(file)).rejects.toThrow(UnreadableImageError)
    expect(profilePhoto.value).toBe(null)
  })

  it('removes the picture on the server and here', async () => {
    mockImages()
    await saveProfilePhoto(file)

    await removeProfilePhoto()

    expect(profilePhoto.value).toBe(null)
    expect(storedUser.value.photoUpdatedAt).toBe(null)
  })

  it('syncs the other data when the picture does not load and tries again', async () => {
    server.use(http.get(apiUrl('/user/photo'), () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }), { once: true }))
    answerUser(updatedAt)
    lastSyncedAt.value = null

    await syncNow()
    expect(lastSyncedAt.value).not.toBe(null)
    expect(profilePhoto.value).toBe(null)

    server.use(http.get(apiUrl('/user/photo'), () => HttpResponse.json({ data: jpegData })))
    await syncNow()
    expect(profilePhoto.value).toBe(photoUrl)
  })

  it('loads a picture of another device once with the sync and drops a removed one', async () => {
    let requests = 0
    server.use(http.get(apiUrl('/user/photo'), () => {
      requests++
      return HttpResponse.json({ data: jpegData })
    }))
    answerUser(updatedAt)

    await syncNow()
    await syncNow()
    expect(profilePhoto.value).toBe(photoUrl)
    expect(requests).toBe(1)

    answerUser(null)
    await syncNow()
    expect(profilePhoto.value).toBe(null)
    expect(requests).toBe(1)
  })
})
