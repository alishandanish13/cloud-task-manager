'use strict';

// Module 2: tasks.

const express = require('express');
const { HttpError, readText, findById } = require('../http');

const STATUSES = ['todo', 'in-progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_TASKS = 500;

// Tasks saved before priorities existed count as "medium".
const withPriority = (task) => ({ ...task, priority: task.priority ?? 'medium' });

function readPriority(value) {
  if (value === undefined || value === null || value === '') return 'medium';
  if (!PRIORITIES.includes(value)) {
    throw new HttpError(400, `priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  return value;
}

function readStatus(value) {
  if (!STATUSES.includes(value)) {
    throw new HttpError(400, `status must be one of: ${STATUSES.join(', ')}`);
  }
  return value;
}

// Accepts an empty value or a real calendar date written as YYYY-MM-DD.
function readDueDate(body) {
  const value = readText(body, 'dueDate', { max: 10 });
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  const isReal =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value);
  if (!isReal) throw new HttpError(400, 'dueDate must be a real date written as YYYY-MM-DD');
  return value;
}

function readAssignee(store, value) {
  if (value === undefined || value === null || value === '') return null;
  const member = store.data.members.find((m) => m.id === Number(value));
  if (!member) throw new HttpError(400, 'assigneeId does not match any member');
  return member.id;
}

function tasksRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const { status } = req.query;
    if (status === undefined) return res.json(store.data.tasks.map(withPriority));
    readStatus(status);
    return res.json(store.data.tasks.filter((task) => task.status === status).map(withPriority));
  });

  router.get('/:id', (req, res) => {
    const task = findById(store.data.tasks, req.params.id, 'Task');
    res.json(withPriority(task));
  });

  router.post('/', (req, res) => {
    const title = readText(req.body, 'title', { required: true, max: 120 });
    if (store.data.tasks.length >= MAX_TASKS) throw new HttpError(409, 'Task limit reached');

    const task = {
      title,
      description: readText(req.body, 'description', { max: 500 }),
      assigneeId: readAssignee(store, req.body.assigneeId),
      dueDate: readDueDate(req.body),
      priority: readPriority(req.body.priority),
      status: 'todo',
      createdAt: new Date().toISOString(),
    };
    task.id = store.newId();
    store.data.tasks.push(task);
    store.save();
    res.status(201).json(task);
  });

  router.patch('/:id', (req, res) => {
    const task = findById(store.data.tasks, req.params.id, 'Task');
    const body = req.body ?? {};
    const changes = {};

    // Check every field before changing anything.
    if ('status' in body) changes.status = readStatus(body.status);
    if ('title' in body) changes.title = readText(body, 'title', { required: true, max: 120 });
    if ('description' in body) changes.description = readText(body, 'description', { max: 500 });
    if ('assigneeId' in body) changes.assigneeId = readAssignee(store, body.assigneeId);
    if ('dueDate' in body) changes.dueDate = readDueDate(body);
    if ('priority' in body) changes.priority = readPriority(body.priority);
    if (Object.keys(changes).length === 0) throw new HttpError(400, 'Nothing to change');

    Object.assign(task, changes);
    store.save();
    res.json(withPriority(task));
  });

  router.delete('/:id', (req, res) => {
    const task = findById(store.data.tasks, req.params.id, 'Task');
    store.data.tasks.splice(store.data.tasks.indexOf(task), 1);
    store.save();
    res.status(204).end();
  });

  return router;
}

module.exports = { tasksRouter, STATUSES, PRIORITIES };
