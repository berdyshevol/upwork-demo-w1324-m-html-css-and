const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 90000,
  reporter: 'line',
  use: { baseURL: 'http://127.0.0.1:4324' },
  webServer: {
    command: 'npm start',
    url: 'http://127.0.0.1:4324',
    reuseExistingServer: true,
  },
});
