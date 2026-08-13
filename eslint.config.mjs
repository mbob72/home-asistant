import expoConfig from 'eslint-config-expo/flat.js';

export default [
  ...expoConfig,
  {
    ignores: ['**/node_modules/**', '**/.expo/**', '**/dist/**', '**/coverage/**'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      'import/order': 'off',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['packages/floor-plan/**/*.tsx'],
    rules: {
      // Reanimated SharedValue writes are the library's supported UI-thread mutation model.
      'react-hooks/immutability': 'off',
    },
  },
];
