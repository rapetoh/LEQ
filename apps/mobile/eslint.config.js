// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

const minuteries =
  'Screens and components start timers through useMinuteries (src/hooks/useMinuteries.ts), which dies with them: a raw countdown opened the microphone outside its scene on 2026-11-27.'

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'ios/*', 'android/*', '.expo/*'],
  },
  {
    // Screens and components: a timer started there must die with them (src/hooks/useMinuteries.ts).
    files: ['src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}', 'src/hooks/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'setTimeout', message: minuteries },
        { name: 'setInterval', message: minuteries },
      ],
    },
  },
  {
    // Only the three recorders of the app open the microphone, and each passes the guard
    // (src/services/gardeMicro.ts) that keeps it on the screen that uses it.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/services/microJeu.ts',
      'src/services/enregistrement.ts',
      'src/services/debatAudio.ts',
      '**/*.test.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native-audio-api',
              importNames: ['AudioRecorder'],
              message:
                'The microphone opens through microJeu, enregistrement or debatAudio, all held by src/services/gardeMicro.ts.',
            },
          ],
        },
      ],
    },
  },
])
