'use strict';

const path = require('node:path');
const { createApp } = require('./app');
const { createStore } = require('./store');

// All settings come from environment variables.
const port = Number(process.env.PORT) || 3000;
const dataFile = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'tasks.json');
const info = {
  version: process.env.APP_VERSION || 'dev',
  builtBy: process.env.BUILT_BY || 'local',
  environment: process.env.APP_ENV || 'development',
};

const store = createStore(dataFile);
const app = createApp({ store, info });

const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Task Manager is running on port ${port}`);
  console.log(`version=${info.version} builtBy=${info.builtBy} environment=${info.environment}`);
  console.log(`data file: ${dataFile} (storage: ${store.mode})`);
});

// Stop cleanly when Docker or Azure asks the app to stop.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
