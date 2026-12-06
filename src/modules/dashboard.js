'use strict';

// Module 3: dashboard (a summary of all tasks).

const express = require('express');
const { STATUSES } = require('./tasks');

// "today" is passed in so the tests can use a fixed date.
function buildSummary({ members, tasks }, today) {
  const byStatus = Object.fromEntries(
    STATUSES.map((status) => [status, tasks.filter((t) => t.status === status).length]),
  );
  const overdue = tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== 'done').length;
  const completionPercent = tasks.length ? Math.round((byStatus.done / tasks.length) * 100) : 0;

  const byMember = members.map((member) => {
    const own = tasks.filter((t) => t.assigneeId === member.id);
    return {
      id: member.id,
      name: member.name,
      total: own.length,
      done: own.filter((t) => t.status === 'done').length,
    };
  });

  return {
    totalTasks: tasks.length,
    totalMembers: members.length,
    byStatus,
    overdue,
    unassigned: tasks.filter((t) => !t.assigneeId).length,
    highPriority: tasks.filter((t) => t.priority === 'high' && t.status !== 'done').length,
    completionPercent,
    byMember,
  };
}

function dashboardRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    res.json(buildSummary(store.data, today));
  });

  return router;
}

module.exports = { dashboardRouter, buildSummary };
