/** @type {import('stylelint').Config} */
module.exports = {
  // extends 顺序很重要：先基础规则 -> scss 扩展 -> 属性顺序配置 -> Tailwind 最后覆盖 unknown-rule
  extends: ['stylelint-config-standard', 'stylelint-config-standard-scss', 'stylelint-config-clean-order', 'stylelint-config-tailwindcss'],

  plugins: ['stylelint-scss', 'stylelint-order'],

  rules: {
    'scss/at-rule-no-unknown': [true, { ignoreAtRules: ['plugin', 'theme', 'layer', 'screen'] }],
    'at-rule-no-unknown': null,
    'color-hex-length': null,
    'selector-class-pattern': '^[a-z][a-zA-Z0-9_-]+$', // 允许驼峰
    'no-descending-specificity': null,
    'scss/at-extend-no-missing-placeholder': null,
    'selector-pseudo-class-no-unknown': [
      true,
      {
        ignorePseudoClasses: ['global', 'local']
      }
    ]
  }
};
