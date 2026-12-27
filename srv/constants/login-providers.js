const LOGIN_PROVIDERS = {
  APPLE: 'apple',
  GOOGLE: 'google'
}

const LOGIN_ISSUERS = {
  apple: ['https://appleid.apple.com'],
  google: ['https://accounts.google.com', 'accounts.google.com']
}

module.exports = {
  LOGIN_PROVIDERS,
  LOGIN_ISSUERS
}
