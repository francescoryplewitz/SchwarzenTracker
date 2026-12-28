const { API_ERROR_CODES } = require('../constants/api-error-codes')
const LOG = new Logger('API-ERRORS')

const sendApiError = (res, status, code, message, details) => {
  return res.status(status).json({ code, message, ...details })
}

const sendValidationError = (res, fieldErrors) => {
  return sendApiError(res, 422, API_ERROR_CODES.VALIDATION_FAILED, 'Validation failed', { fieldErrors })
}

const sendInvalidRequestError = (res, message) => {
  return sendApiError(res, 400, API_ERROR_CODES.INVALID_REQUEST, message)
}

const sendAuthenticationRequiredError = (res) => {
  return sendApiError(res, 401, API_ERROR_CODES.AUTHENTICATION_REQUIRED, 'Authentication required')
}

const sendLoginFailedError = (res) => {
  return sendApiError(res, 401, API_ERROR_CODES.LOGIN_FAILED, 'Login failed')
}

const sendLoginUnavailableError = (res) => {
  return sendApiError(res, 503, API_ERROR_CODES.LOGIN_UNAVAILABLE, 'Login provider not reachable')
}

const sendForbiddenError = (res, message) => {
  return sendApiError(res, 403, API_ERROR_CODES.FORBIDDEN, message)
}

const sendNotFoundError = (res, message) => {
  return sendApiError(res, 404, API_ERROR_CODES.NOT_FOUND, message)
}

const sendConflictError = (res, message) => {
  return sendApiError(res, 409, API_ERROR_CODES.CONFLICT, message)
}

const sendExerciseInUseError = (res) => {
  return sendApiError(res, 409, API_ERROR_CODES.EXERCISE_IN_USE, 'Exercise is in use')
}

const sendAppContractRequiredError = (res) => {
  return sendApiError(res, 400, API_ERROR_CODES.APP_CONTRACT_REQUIRED, 'App contract header required')
}

const sendAppContractUnsupportedError = (res) => {
  return sendApiError(res, 426, API_ERROR_CODES.APP_CONTRACT_UNSUPPORTED, 'App contract version not supported')
}

const handleUnexpectedError = (err, req, res, next) => {
  if (err.expose && err.status < 500) return sendApiError(res, err.status, API_ERROR_CODES.INVALID_REQUEST, err.message)

  LOG.error(`Unexpected error on ${req.method} ${req.originalUrl}: ${err.stack}`)
  return sendApiError(res, 500, API_ERROR_CODES.INTERNAL_ERROR, 'Internal server error')
}

module.exports = {
  handleUnexpectedError,
  sendApiError,
  sendValidationError,
  sendInvalidRequestError,
  sendAuthenticationRequiredError,
  sendLoginFailedError,
  sendLoginUnavailableError,
  sendForbiddenError,
  sendNotFoundError,
  sendConflictError,
  sendExerciseInUseError,
  sendAppContractRequiredError,
  sendAppContractUnsupportedError
}
