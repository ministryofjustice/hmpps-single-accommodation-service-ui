import hmppsConfig from '@ministryofjustice/eslint-config-hmpps'

export default hmppsConfig({
  extraPathsAllowingDevDependencies: [
    'wiremock/**',
    'e2e/**',
    'e2e-data-setup/**',
    'script/**',
    'assets/js/accessibleAutocomplete.js',
  ],
})
