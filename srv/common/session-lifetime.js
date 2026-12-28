const SESSION_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000

// A session that was last used before this time has expired
const oldestValidUse = () => new Date(Date.now() - SESSION_LIFETIME_MS)

module.exports = { oldestValidUse }
