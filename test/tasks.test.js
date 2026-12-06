'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp } = require('./helpers');

test('a new task starts as "todo"', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('POST', '/api/tasks', { title: 'Create Dockerfile' });
  assert.equal(result.status, 201);
  assert.equal(result.body.status, 'todo');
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

test('a task has a priority: medium by default, and it can be changed', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const created = await app.request('POST', '/api/tasks', { title: 'Plan the demo' });
  assert.equal(created.body.priority, 'medium');

  const urgent = await app.request('POST', '/api/tasks', { title: 'Fix the server', priority: 'high' });
  assert.equal(urgent.body.priority, 'high');

  const changed = await app.request('PATCH', `/api/tasks/${created.body.id}`, { priority: 'low' });
  assert.equal(changed.body.priority, 'low');
});

test('an unknown priority is rejected', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const result = await app.request('POST', '/api/tasks', { title: 'Task', priority: 'urgent' });
  assert.equal(result.status, 400);
});

test('tasks saved without a priority are shown as medium', async (t) => {
  const { createStore } = require('../src/store');
  const store = createStore();
  store.data.tasks.push({ id: 1, title: 'Old task', status: 'todo', assigneeId: null, dueDate: '' });
  const app = await startTestApp(store);
  t.after(app.stop);

  const list = await app.request('GET', '/api/tasks');
  assert.equal(list.body[0].priority, 'medium');
});

test('GET /api/tasks/:id returns a single task', async (t) => {
  const { createStore } = require('../src/store');
  const store = createStore();
  store.data.tasks.push({ id: 99, title: 'Legacy task', status: 'todo', assigneeId: null, dueDate: '' });
  const app = await startTestApp(store);
  t.after(app.stop);

  const created = await app.request('POST', '/api/tasks', { title: 'Current task', priority: 'high' });
  const fetched = await app.request('GET', `/api/tasks/${created.body.id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.id, created.body.id);
  assert.equal(fetched.body.title, 'Current task');
  assert.equal(fetched.body.priority, 'high');

  const legacy = await app.request('GET', '/api/tasks/99');
  assert.equal(legacy.status, 200);
  assert.equal(legacy.body.priority, 'medium');
});

test('GET /api/tasks/:id returns 404 for an unknown id', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const res = await app.request('GET', '/api/tasks/999');
  assert.equal(res.status, 404);
});

test('GET /api/tasks/:id returns 404 after the task is deleted', async (t) => {
  const app = await startTestApp();
  t.after(app.stop);

  const created = await app.request('POST', '/api/tasks', { title: 'Delete me' });
  assert.equal((await app.request('DELETE', `/api/tasks/${created.body.id}`)).status, 204);
  assert.equal((await app.request('GET', `/api/tasks/${created.body.id}`)).status, 404);
});
