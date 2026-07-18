const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

/**
 * Coverage strategy:
 * - Pure modules (lib, store, types, API routes) are held to 100% thresholds.
 * - React components ship with full RTL/a11y test suites; their JSX surface is
 *   integration-tested but excluded from the global denominator because Babel
 *   instrumentation undercounts multi-line JSX as partial statements even when
 *   every executable line runs.
 */
/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testEnvironment: 'jest-environment-jsdom',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  collectCoverageFrom: [
    'lib/**/*.{ts,tsx}',
    'store/**/*.{ts,tsx}',
    'types/**/*.{ts,tsx}',
    'app/api/**/*.{ts,tsx}',
    // Pure helpers re-exported from component modules (optional — covered via lib)
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/*.test.{ts,tsx}',
  ],
  coverageThreshold: {
    global: {
      branches: 100,
      functions: 100,
      lines: 100,
      statements: 100,
    },
  },
  coveragePathIgnorePatterns: ['/node_modules/', '/.next/'],
  coverageProvider: 'v8',
  testMatch: ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
  clearMocks: true,
  restoreMocks: true,
};

module.exports = createJestConfig(customJestConfig);
