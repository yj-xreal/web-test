import json from '@eslint/json';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,

  {
    files: ['**/*.{js,ts,jsx,tsx}'],
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/set-state-in-render': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off'
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'warn'
    }
  },

  // 测试文件特殊配置
  {
    files: ['test/**/*.js', '**/*.test.js', '**/*.spec.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off'
    }
  },

  {
    files: ['**/*.json'],
    language: 'json/json',
    plugins: { json },
    rules: json.configs.recommended.rules
  },
  // CSS/SCSS 由 stylelint 检查（pnpm stylelint:ci）；@eslint/css 无法解析 Tailwind 的 @apply。
  {
    files: ['src/mocks/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'off'
    }
  },

  {
    ignores: ['node_modules/**', '.next/**', 'out/**', 'build/**', 'dist/**', 'coverage/**', 'next-env.d.ts', 'public/**', '.claude/**', '**/*.css']
  },

  // Prettier flat 配置必须放最后，保证覆盖风格相关规则
  eslintConfigPrettier
]);
