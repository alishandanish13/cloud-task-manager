'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSummary } = require('../src/modules/dashboard');

const data = {
  members: [{ id: 1, name: 'Sample' }],
  tasks: [
    { id: 2, status: 'done', dueDate: '2026-01-01', assigneeId: 1 },
    { id: 3, status: 'todo', dueDate: '2026-01-01', assigneeId: 1, priority: 'high' },
    { id: 4, status: 'in-progress', dueDate: '2026-12-31', assigneeId: null },
    { id: 5, status: 'todo', dueDate: '', assigneeId: null },
  ],
};

test('dashboard counts tasks by status', () => {
  const summary = buildSummary(data, '2026-06-01');
  assert.deepEqual(summary.byStatus, { todo: 2, 'in-progress': 1, done: 1 });
  assert.equal(summary.completionPercent, 25);
  assert.equal(summary.unassigned, 2);
});

test('only unfinished tasks past their date are overdue', () => {
  assert.equal(buildSummary(data, '2026-06-01').overdue, 1);
});

test('dashboard shows the work of each member', () => {
  const [member] = buildSummary(data, '2026-06-01').byMember;
  assert.deepEqual(member, { id: 1, name: 'Sample', total: 2, done: 1 });
});

test('an empty board is 0 percent complete', () => {
  assert.equal(buildSummary({ members: [], tasks: [] }, '2026-06-01').completionPercent, 0);
});

test('the dashboard counts unfinished high priority tasks', () => {
  assert.equal(buildSummary(data, '2026-06-01').highPriority, 1);
});
