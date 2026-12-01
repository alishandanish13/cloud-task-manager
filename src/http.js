'use strict';

// Small helpers shared by the three modules.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Reads a text field from the request body and checks it.
function readText(body, field, { required = false, max = 200 } = {}) {
  const value = body?.[field];
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} is required`);
    return '';
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new HttpError(400, `${field} is required`);
  if (trimmed.length > max) throw new HttpError(400, `${field} must be ${max} characters or fewer`);
  return trimmed;
}

function findById(list, rawId, label) {
  const item = list.find((entry) => entry.id === Number(rawId));
  if (!item) throw new HttpError(404, `${label} not found`);
  return item;
}

module.exports = { HttpError, readText, findById };
