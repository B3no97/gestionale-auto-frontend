export const environment = {
  production: false,
  // Fail closed: never point a Pages preview at production.
  // Set the GitHub repository variable STAGING_API_URL only after an isolated staging API exists.
  apiUrl: 'https://staging-api-not-configured.invalid/api'
};
