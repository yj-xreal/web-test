module.exports = {
  '**/*.{js,jsx,ts,tsx}': ['prettier --check --ignore-unknown', 'eslint'],
  '*.{css,scss,less}': ['prettier --check', 'stylelint'],
  '*.json': ['prettier --check'],
  '*.{html,yaml,yml}': ['prettier --check']
};
