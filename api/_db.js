const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || '';

const DEFAULT_STATE = {
  teachers: [], students: [], fees: [], notices: [],
  attendance: {}, media: [], leaves: [], results: [], attempts: {}
};

// In-memory fallback (demo mode, resets when server restarts)
let memory = JSON.parse(JSON.stringify(DEFAULT_STATE));

function hasDb() { return Boolean(SUPABASE_URL && SUPABASE_KEY); }

async function sb(path, options = {}) {
  const res = await fetch(SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) throw new Error('Supabase error ' + res.status + ': ' + text);
  return data;
}

async function getState() {
  if (!hasDb()) return memory;
  const rows = await sb('mc_state?id=eq.1&select=data');
  if (rows && rows[0] && rows[0].data) return { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...rows[0].data };
  await sb('mc_state', { method: 'POST', body: JSON.stringify({ id: 1, data: DEFAULT_STATE }) });
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

async function saveState(state) {
  if (!hasDb()) { memory = state; return state; }
  await sb('mc_state?id=eq.1', { method: 'PATCH', body: JSON.stringify({ data: state }) });
  return state;
}

function hash(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function superToken() { return SUPER_ADMIN_PASSWORD ? hash('mc-super:' + SUPER_ADMIN_PASSWORD) : ''; }
function teacherToken(t) { return hash('mc-teacher:' + t.id + ':' + t.passHash); }
function studentToken(s) { return hash('mc-student:' + s.id + ':' + s.pinHash); }

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try { return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; }
}

module.exports = { getState, saveState, hash, uid, superToken, teacherToken, studentToken, send, readBody, SUPER_ADMIN_PASSWORD };
