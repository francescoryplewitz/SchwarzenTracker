// Profile picture of the current user, a square JPEG kept in kv 'profilePhoto' so that it shows offline too.
//
// profilePhoto                ref: data URL or null
// saveProfilePhoto(file)      crops and shrinks the chosen image, uploads and stores it; rejects with UnreadableImageError
//                             when the file is no image the device can read
// removeProfilePhoto()        deletes it on the server and here
import { ref, watch } from 'vue'
import { api } from '../api/client.js'
import { getValue, setValue } from '../offline/kvStore.js'
import { registerPull, syncNow } from '../offline/sync.js'
import { currentUser, storeCurrentUser } from './currentUser.js'

const photoSize = 512
const photoQuality = 0.85

export class UnreadableImageError extends Error {}

export const profilePhoto = ref(null)

const storePhoto = async (updatedAt, data) => {
  await setValue('profilePhoto', { updatedAt, data })
  await refreshProfilePhoto()
}

async function refreshProfilePhoto () {
  const stored = await getValue('profilePhoto')
  profilePhoto.value = stored?.data ? `data:image/jpeg;base64,${stored.data}` : null
}

// App start, sync, sign-in and sign-out
watch(currentUser, refreshProfilePhoto)

// Another device may have changed the picture: the user says since when it is current
async function pullPhoto () {
  const { photoUpdatedAt } = await getValue('me')
  const stored = await getValue('profilePhoto')
  if (photoUpdatedAt !== (stored?.updatedAt ?? null)) {
    await storePhoto(photoUpdatedAt, photoUpdatedAt && (await api.get('/user/photo')).data.data)
  }
}

// Training data must not wait for a picture, the next sync tries again
registerPull('profilePhoto', () => pullPhoto().catch(error => console.warn('Photo pull failed', error)))

// A sync that ran during the change may have stored the user from before it
const syncAfterChange = () => syncNow().catch(error => console.warn('Sync after photo change failed', error))

const loadImage = (url) => new Promise((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = () => reject(new UnreadableImageError())
  image.src = url
})

// The middle square of the image in the size of the picture
async function toSquareJpeg (file) {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = photoSize
    canvas.height = photoSize
    canvas.getContext('2d').drawImage(
      image,
      (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side,
      0, 0, photoSize, photoSize
    )
    return canvas.toDataURL('image/jpeg', photoQuality).split(',')[1]
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function saveProfilePhoto (file) {
  const data = await toSquareJpeg(file)
  const user = (await api.put('/user/photo', { data })).data
  await storeCurrentUser(user)
  await storePhoto(user.photoUpdatedAt, data)
  syncAfterChange()
}

export async function removeProfilePhoto () {
  await storeCurrentUser((await api.delete('/user/photo')).data)
  await storePhoto(null, null)
  syncAfterChange()
}
