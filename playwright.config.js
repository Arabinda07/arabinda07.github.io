// @ts-check
const fs = require('fs');
const { defineConfig } = require('@playwright/test');

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
];
const chromePath = chromeCandidates.find((p) => fs.existsSync(p));
const launchOptions = chromePath
  ? { executablePath: chromePath }
  : undefined;

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
  },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    launchOptions,
  }
});
