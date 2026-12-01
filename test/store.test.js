'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../src/store');
const { startTestApp } = require('./helpers');

test('saved data is still there after a restart', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'task-store-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const file = path.join(folder, 'nested', 'tasks.json');

  const firstRun = await startTestApp(createStore(file));
  await firstRun.request('POST', '/api/tasks', { title: 'Survive restart' });
  await firstRun.stop();

  const secondRun = createStore(file);
  assert.equal(secondRun.data.tasks[0].title, 'Survive restart');
  assert.equal(secondRun.mode, 'file');
});

test('if the data file cannot be written, the app still works and says so', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'task-store-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  // A normal file where a folder is needed makes writing impossible.
  const blocker = path.join(folder, 'blocker');
  fs.writeFileSync(blocker, '');

  const warnings = [];
  const store = createStore(path.join(blocker, 'tasks.json'), (text) => warnings.push(text));
  const app = await startTestApp(store);
  t.after(app.stop);

  assert.equal((await app.request('POST', '/api/tasks', { title: 'Still works' })).status, 201);
  assert.equal((await app.request('GET', '/health')).body.storage, 'memory');
  assert.match(warnings[0], /cannot write/);
});
