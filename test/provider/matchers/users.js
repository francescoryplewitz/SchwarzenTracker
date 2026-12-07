// Matchers for user and dev login responses
// They back the fixtures of the mobile app

const isString = (v) => typeof v === 'string'
const isBoolean = (v) => typeof v === 'boolean'
const isNumber = (v) => typeof v === 'number'
const isStringArray = (v) => Array.isArray(v) && v.every(isString)
const isOptionalString = (v) => v === null || typeof v === 'string'
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Matcher for GET /api/user/current
const currentUserMatcher = {
  id: isNumber,
  firstName: isOptionalString,
  lastName: isOptionalString,
  email: isOptionalString,
  mobile: isOptionalString,
  roles: isStringArray,
  externalId: isOptionalString,
  createdAt: isString,
  modifiedAt: isString,
  isActive: isBoolean,
  filterSettings: isObject,
  locale: isString
}

// Matcher for one entry of GET /api/dev/users
const devUserMatcher = {
  id: isNumber,
  firstName: isOptionalString,
  lastName: isOptionalString,
  email: isOptionalString,
  roles: isStringArray
}

// Matcher for POST /api/dev/config
const devConfigMatcher = {
  userId: isNumber,
  roles: isStringArray
}

module.exports = {
  currentUserMatcher,
  devUserMatcher,
  devConfigMatcher
}
