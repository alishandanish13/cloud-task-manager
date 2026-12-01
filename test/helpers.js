'use strict';

const { createApp } = require('../src/app');
const { createStore } = require('../src/store');

// Starts the app on a free port with empty in-memory data.
async function startTestApp(store = createStore()) {
  const info = { version: 'test123', builtBy: 'test', environment: 'test' };
  const app = createApp({ store, info, log: () => {} });
  const server = await new Promise((resolve) => {
    const started = app.listen(0, '127.0.0.1', () => resolve(started));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, path, body) {
    const response = await fetch(base + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: typeof body === 'string' ? body : body && JSON.stringify(body),
    });
    const text = await response.text();
    const isJson = response.headers.get('content-type')?.includes('application/json');
    return {
      status: response.status,
      headers: response.headers,
      body: isJson ? JSON.parse(text) : text,
    };
  }

  function stop() {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  }

  return { request, stop, store };
}

module.exports = { startTestApp };
