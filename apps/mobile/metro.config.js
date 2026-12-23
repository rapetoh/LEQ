// Expo's Metro configuration, with Sentry's serializer on top: it stamps each bundle with a debug
// id, so a crash's stack trace is matched to the source maps the archive uploads.
const { getSentryExpoConfig } = require('@sentry/react-native/metro')

module.exports = getSentryExpoConfig(__dirname)
