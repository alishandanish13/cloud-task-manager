'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp } = require('./helpers');

test('health check reports status and version', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('GET', '/health');
  assert.equal(result.status, 200);
  assert.equal(result.body.status, 'ok');
  assert.equal(result.body.version, 'test123');
  assert.equal(result.body.builtBy, 'test');
});

test('home page is served with security headers', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('GET', '/');
  assert.equal(result.status, 200);
  assert.match(result.body, /Cloud Task Manager/);
  assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(result.headers.get('x-powered-by'), null);
});

test('unknown API address returns 404', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('GET', '/api/nothing');
  assert.equal(result.status, 404);
});

test('broken JSON returns 400, not a crash', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('POST', '/api/tasks', '{not json');
  assert.equal(result.status, 400);
});
