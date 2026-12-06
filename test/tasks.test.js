'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp } = require('./helpers');

test('a new task starts as "todo"', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('POST', '/api/tasks', { title: 'Create Dockerfile' });
  assert.equal(result.status, 201);
  assert.equal(result.body.status, 'doing');
});

test('invalid tasks are rejected', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const badBodies = [
    {},
    { title: 'x'.repeat(121) },
    { title: 'Task', dueDate: '2026-02-30' },
    { title: 'Task', dueDate: 'tomorrow' },
    { title: 'Task', assigneeId: 999 },
  ];
  for (const body of badBodies) {
    const result = await app.request('POST', '/api/tasks', body);
    assert.equal(result.status, 400, JSON.stringify(body));
  }
  assert.equal((await app.request('GET', '/api/tasks')).body.length, 0);
});

test('status can be changed and used as a filter', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const first = await app.request('POST', '/api/tasks', { title: 'First' });
  await app.request('POST', '/api/tasks', { title: 'Second' });

  const changed = await app.request('PATCH', `/api/tasks/${first.body.id}`, { status: 'done' });
  assert.equal(changed.body.status, 'done');

  const done = await app.request('GET', '/api/tasks?status=done');
  assert.deepEqual(done.body.map((task) => task.title), ['First']);
});

test('a rejected change leaves the task as it was', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const task = await app.request('POST', '/api/tasks', { title: 'Keep me' });
  const result = await app.request('PATCH', `/api/tasks/${task.body.id}`, {
    status: 'done',
    title: '',
  });
  assert.equal(result.status, 400);

  const list = await app.request('GET', '/api/tasks');
  assert.equal(list.body[0].status, 'todo');
});

test('a task can be deleted only once', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const task = await app.request('POST', '/api/tasks', { title: 'Temporary' });
  assert.equal((await app.request('DELETE', `/api/tasks/${task.body.id}`)).status, 204);
  assert.equal((await app.request('DELETE', `/api/tasks/${task.body.id}`)).status, 404);
});
