'use strict';

const fs = require('node:fs');
const path = require('node:path');

const emptyData = () => ({ nextId: 1, members: [], tasks: [] });

// Keeps all data in one JSON file.
// Without a file path the data stays in memory only (used by the tests).
// If the file cannot be written, the app warns and keeps working in memory.
function createStore(filePath, log = console.warn) {
  let data = emptyData();
  let mode = filePath ? 'file' : 'memory';

  if (filePath && fs.existsSync(filePath)) {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  function save() {
    if (mode !== 'file') return;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    // Write to a temporary file first, so a crash cannot leave half a file.
    const temporary = `${filePath}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(data, null, 2));
    fs.renameSync(temporary, filePath);
  }

  // Check at start-up, so a permission problem shows in the logs and not as failed requests.
  try {
    save();
  } catch (error) {
    mode = 'memory';
    log(`WARNING: cannot write ${filePath} (${error.code}). Data will be lost on restart.`);
  }

  return {
    get data() {
      return data;
    },
    get mode() {
      return mode;
    },
    newId() {
      return data.nextId++;
    },
    save,
  };
}

module.exports = { createStore };
