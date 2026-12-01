'use strict';

const path = require('node:path');
const express = require('express');
const { membersRouter } = require('./modules/members');
const { tasksRouter } = require('./modules/tasks');
const { dashboardRouter } = require('./modules/dashboard');

// Builds the web app. server.js starts it, and the tests use it directly.
function createApp({ store, info, log = console.log }) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    });
    const started = Date.now();
    // One log line per request. Azure shows these in the log stream.
    res.on('finish', () => {
      log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms`);
    });
    next();
  });

  // Used by Docker, the pipelines and monitoring to check that the app is alive.
  app.get('/health', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      version: info.version,
      builtBy: info.builtBy,
      environment: info.environment,
      storage: store.mode, // "file" = data is saved, "memory" = lost on restart
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use(express.json({ limit: '10kb' }));
  app.use('/api/members', membersRouter(store));
  app.use('/api/tasks', tasksRouter(store));
  app.use('/api/dashboard', dashboardRouter(store));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    if (status >= 500) log(`ERROR ${req.method} ${req.originalUrl}: ${error.stack}`);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message });
  });

  return app;
}

module.exports = { createApp };
