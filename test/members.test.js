'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp } = require('./helpers');

test('a member can be added and listed', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const created = await app.request('POST', '/api/members', { name: '  Sample  ', role: 'Tester' });
  assert.equal(created.status, 201);
  assert.equal(created.body.name, 'Sample');

  const list = await app.request('GET', '/api/members');
  assert.equal(list.body.length, 1);
});

test('a member needs a name, and names cannot repeat', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  assert.equal((await app.request('POST', '/api/members', { name: '   ' })).status, 400);
  assert.equal((await app.request('POST', '/api/members', { name: 'Sample' })).status, 201);
  assert.equal((await app.request('POST', '/api/members', { name: 'sample' })).status, 409);
});

test('removing a member leaves their tasks unassigned', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const member = await app.request('POST', '/api/members', { name: 'Sample' });
  await app.request('POST', '/api/tasks', { title: 'Write report', assigneeId: member.body.id });

  const removed = await app.request('DELETE', `/api/members/${member.body.id}`);
  assert.equal(removed.status, 204);

  const tasks = await app.request('GET', '/api/tasks');
  assert.equal(tasks.body[0].assigneeId, null);
});
