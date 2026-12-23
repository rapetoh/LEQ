// Jest setup for Expo SDK 57: worklets and reanimated mocks, in-memory AsyncStorage.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'))

// eslint-disable-next-line @typescript-eslint/no-require-imports
require('react-native-reanimated').setUpTests()

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)

// The store and the crash reports are native modules: the tests never reach either.
jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    logIn: jest.fn(async () => ({})),
    logOut: jest.fn(async () => ({})),
    isAnonymous: jest.fn(async () => false),
    getAppUserID: jest.fn(async () => ''),
    getOfferings: jest.fn(async () => ({ current: null, all: {} })),
    getCustomerInfo: jest.fn(async () => ({ entitlements: { active: {} } })),
    checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({})),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(async () => ({ entitlements: { active: {} } })),
    showManageSubscriptions: jest.fn(async () => undefined),
  },
  INTRO_ELIGIBILITY_STATUS: {
    INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0,
    INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1,
    INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2,
    INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS: 3,
  },
  PURCHASES_ERROR_CODE: { PAYMENT_PENDING_ERROR: '20' },
}))
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: (c: unknown) => c,
}))
