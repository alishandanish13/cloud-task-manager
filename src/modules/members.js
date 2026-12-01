'use strict';

// Module 1: team members.

const express = require('express');
const { HttpError, readText, findById } = require('../http');

const MAX_MEMBERS = 100;

function membersRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json(store.data.members);
  });

  router.post('/', (req, res) => {
    const name = readText(req.body, 'name', { required: true, max: 60 });
    const role = readText(req.body, 'role', { max: 60 });
    const { members } = store.data;

    if (members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      throw new HttpError(409, 'A member with this name already exists');
    }
    if (members.length >= MAX_MEMBERS) throw new HttpError(409, 'Member limit reached');

    const member = { id: store.newId(), name, role };
    members.push(member);
    store.save();
    res.status(201).json(member);
  });

  router.delete('/:id', (req, res) => {
    const member = findById(store.data.members, req.params.id, 'Member');
    store.data.members.splice(store.data.members.indexOf(member), 1);

    // Tasks of a removed member stay, but become unassigned.
    for (const task of store.data.tasks) {
      if (task.assigneeId === member.id) task.assigneeId = null;
    }
    store.save();
    res.status(204).end();
  });

  return router;
}

module.exports = { membersRouter };
