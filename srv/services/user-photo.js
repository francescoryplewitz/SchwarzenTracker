const prisma = require('../data/prisma')
const LOG = new Logger('USER-PHOTO')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError, sendNotFoundError } = require('../server/api-errors')

const MAX_PHOTO_BYTES = 300 * 1024
const MAX_BASE64_LENGTH = Math.ceil(MAX_PHOTO_BYTES / 3) * 4
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff])

const isJpeg = bytes => bytes.subarray(0, JPEG_SIGNATURE.length).equals(JPEG_SIGNATURE)

const getPhoto = async (req, res, next) => {
  try {
    const photo = await prisma.userPhoto.findUnique({ where: { userId: req.user.id } })
    if (!photo) return sendNotFoundError(res, 'Photo not found')
    return res.status(200).json({ data: Buffer.from(photo.data).toString('base64') })
  } catch (e) {
    return next(e)
  }
}

const savePhoto = async (req, res, next) => {
  const data = Buffer.from(req.body.data, 'base64')
  if (!isJpeg(data)) return sendValidationError(res, { data: FIELD_ERROR_CODES.INVALID_TYPE })

  try {
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        photoUpdatedAt: new Date(),
        photo: { upsert: { create: { data }, update: { data } } }
      }
    })
    LOG.info(`Saved photo of user ${user.id}`)
    return res.status(200).json(user)
  } catch (e) {
    return next(e)
  }
}

const deletePhoto = async (req, res, next) => {
  const userId = req.user.id
  try {
    const [, user] = await prisma.$transaction([
      prisma.userPhoto.deleteMany({ where: { userId } }),
      prisma.user.update({ where: { id: userId }, data: { photoUpdatedAt: null } })
    ])
    LOG.info(`Deleted photo of user ${userId}`)
    return res.status(200).json(user)
  } catch (e) {
    return next(e)
  }
}

module.exports = { MAX_BASE64_LENGTH, getPhoto, savePhoto, deletePhoto }
