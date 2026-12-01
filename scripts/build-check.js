'use strict';

// "Build" step: this app needs no compiling, so we check that it is complete and valid.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const required = [
  'package.json',
  'package-lock.json',
  'Dockerfile',
  'src/server.js',
  'public/index.html',
  'public/app.js',
  'public/styles.css',
];

const missing = required.filter((file) => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error(`Build failed. Missing files: ${missing.join(', ')}`);
  process.exit(1);
}

let checked = 0;
for (const folder of ['src', 'public', 'scripts', 'test']) {
  for (const entry of fs.readdirSync(path.join(root, folder), { recursive: true })) {
    if (!entry.endsWith('.js')) continue;
    // Stops with an error if a file has a syntax mistake.
    execFileSync(process.execPath, ['--check', path.join(root, folder, entry)], { stdio: 'inherit' });
    checked += 1;
  }
}

// Loads the app to catch broken imports or missing packages.
require('../src/app');

console.log(`Build OK: ${required.length} required files found, ${checked} JavaScript files valid.`);
