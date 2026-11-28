'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomInt } = require('node:crypto');
const path = require('node:path');
const port = 40000 + randomInt(12000);
const token = 'test-mcp-secret';
const child = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', BLENDX_TOKEN: token },
  stdio: ['ignore', 'ignore', 'pipe']
});
let log = ''; child.stderr.on('data', x => { log += x.toString() });
const base = 'http://127.0.0.1:' + port;
async function ready() {
  for (let i = 0; i < 70; i++) {
    try { const r = await fetch(base + '/health'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 80));
  }
  throw Error('server failed to start: ' + log);
}
async function rpc(method, params) {
  const res = await fetch(base + '/mcp', {
    method: 'POST', headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + token },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: params || {} })
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  return res.json();
}
(async () => {
  await ready();
  const h = await (await fetch(base + '/health')).json();
  assert.equal(h.name, 'blendx3d-mcp');
  let r = await fetch(base + '/bridge/poll');
  assert.equal(r.status, 401);
  r = await fetch(base + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 401);
  const init = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.result.serverInfo.name, 'blendx3d');
  const listed = await rpc('tools/list');
  assert.ok(listed.result.tools.some(t => t.name === 'add_object'));
  assert.ok(listed.result.tools.some(t => t.name === 'get_scene'));
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 2500);
  const poll = fetch(base + '/bridge/poll', { headers: { 'x-token': token }, signal: controller.signal });
  await new Promise(r => setTimeout(r, 150));
  const call = rpc('tools/call', { name: 'get_scene', arguments: {} });
  const jobRes = await poll;
  assert.equal(jobRes.status, 200);
  const job = await jobRes.json();
  assert.equal(job.cmd, 'get_scene');
  r = await fetch(base + '/bridge/result', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-token': token },
    body: JSON.stringify({ id: job.id, ok: true, result: { objects: [], selected: null } })
  });
  assert.equal(r.status, 200);
  const done = await call;
  assert.equal(done.result.content[0].text.includes('"objects": []'), true);
  console.log('MCP handshake, token enforcement and Android bridge round-trip passed');
})().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => { child.kill('SIGTERM') });
