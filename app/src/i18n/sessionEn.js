// Start page and account menu
export default {
  start: {
    apple: 'Sign in with Apple',
    google: 'Sign in with Google',
    // Only dev builds have the button and its text
    ...(import.meta.env.DEV && { devUser: 'Start as test user' }),
    loginFailed: 'The sign-in did not work',
    expiredTitle: 'Your session has expired',
    expiredDescription: 'Sign in with the same account to keep all data on this device.',
    discardTitle: 'Use another account?',
    discardMessage: 'One change of another account on this device has not been sent yet. It will be lost if you continue. | {count} changes of another account on this device have not been sent yet. They will be lost if you continue.',
    discard: 'Discard and continue',
    cancel: 'Cancel'
  },
  profile: {
    photoAdd: 'Add profile picture',
    photoChange: 'Change profile picture',
    photoTitle: 'Profile picture',
    photoChoose: 'Choose a new picture',
    photoRemove: 'Remove picture',
    photoFailed: 'The profile picture was not saved',
    photoUnreadable: 'This picture cannot be read. Please choose another one.',
    close: 'Close',
    workoutsTotal: 'workouts',
    workoutsMonth: 'this month',
    language: 'Language',
    languages: {
      de: 'Deutsch',
      en: 'English'
    },
    localeFailed: 'The language could not be saved.',
    account: 'Account',
    cancel: 'Cancel',
    signOut: 'Sign out',
    signOutTitle: 'Sign out?',
    signOutMessage: 'Your data is removed from this device and is back after the next sign-in. | One change has not been sent yet and will be lost. Everything else is back after the next sign-in. | {count} changes have not been sent yet and will be lost. Everything else is back after the next sign-in.',
    signOutFailed: 'Signing out did not work',
    delete: 'Delete account',
    deleteTitle: 'Delete account?',
    deleteMessage: 'Your account is deleted at once, with all workouts, own plans and own exercises. You cannot undo this.',
    deleteWithApple: 'To confirm, you sign in with Apple once more.',
    deleteFailed: 'Your account was not deleted',
    deleteUnconfirmed: 'The deletion is not confirmed',
    deleteUnconfirmedDescription: 'The connection was lost, your account may already be deleted. Try again as soon as you are online.',
    deleteForbidden: 'Please confirm with the Apple ID you are signed in with in the app.'
  }
}
