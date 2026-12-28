import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { testEnv } from '../fixtures/env.fixture';

const built = process.env.OPS1_TEST_BUILT === '1';
const mode = built ? 'dist' : 'src';
const entry = resolve(built ? 'dist/server.js' : 'src/server.ts');
const preload = resolve('tests/fixtures/startup-preload.cjs');
const access = testEnv.JWT_ACCESS_SECRET.slice(0, 10);
const refresh = testEnv.JWT_REFRESH_SECRET.slice(0, 10);
const credential = randomUUID();
const settings = {
  DATABASE_URL: 'postgres://fixture:' + credential + '@fixture.invalid/isolated',
  JWT_ACCESS_SECRET: access,
  JWT_REFRESH_SECRET: refresh,
};
type Inputs = Record<string, string | undefined>;
const markers = [credential, access, refresh].flatMap(value => [value, value.slice(0, 7)]);
function scan(chunks: string[], patterns = markers) {
  const output = chunks.join('');
  return patterns.some(marker => output.includes(marker))
    || /postgres(?:ql)?:\/\/|\n\s+at |\bDEBUG\b/i.test(output);
}

async function launch(overrides: Inputs = {}, fault = '', file: Inputs = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'leafyy-startup-'));
  const id = randomUUID();
  const env: Inputs = {
    SystemRoot: process.env.SystemRoot, TEMP: cwd, TMP: cwd, TMPDIR: cwd,
    STARTUP_MODE: mode, STARTUP_FAULT: fault, PROBE_ID: id,
    NODE_ENV: 'staging', ...settings, ...overrides,
  };
  for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key];
  const stdout: string[] = [];
  const stderr: string[] = [];
  try {
    writeFileSync(join(cwd, '.env'), Object.entries(file).map(([k, v]) => k + '=' + v).join('\n'));
    const child = fork(entry, [], {
      cwd, env, silent: true,
      execArgv: ['-r', preload],
    });
    child.stdout!.on('data', chunk => stdout.push(String(chunk)));
    child.stderr!.on('data', chunk => stderr.push(String(chunk)));
    let healthy = false;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, 60000);
    child.once('message', async port => {
      try {
        if (typeof port !== 'number') return;
        const response = await fetch('http://127.0.0.1:' + port + '/health', { redirect: 'error' });
        const body: unknown = await response.json();
        healthy = response.status === 200 && typeof body === 'object' && body !== null
          && 'status' in body && body.status === 'OK';
      } catch { healthy = false; }
      finally { child.kill(); }
    });
    const status = await new Promise<number | null>((done, reject) => {
      child.on('error', reject);
      child.on('close', code => { clearTimeout(timer); done(code); });
    });
    expect(timedOut).toBe(false);
    const events = readFileSync(join(cwd, 'observations'), 'utf8').trim().split('\n')
      .map(event => event === 'probe-' + id ? 'probe' : event);
    const diagnostics = stderr.join('').trim().split(/\r?\n/);
    const ready = stdout.join('').split('startup ready').length - 1;
    if (!['control', 'missing-guard'].includes(fault)) {
      expect(events.slice(0, 2)).toEqual(['guards', mode]);
      expect(events.includes('guard-failure')).toBe(false);
    }
    const patterns = [...markers, id, id.slice(0, 7)];
    for (const [stream, chunks] of Object.entries({ stdout, stderr })) {
      const control = fault === 'capture-' + stream;
      expect(scan(chunks, patterns)).toBe(control);
      if (control) {
        const samples = chunks.join('').split('\n');
        expect(samples.length).toBe(3);
        for (const sample of samples) expect(scan([sample], patterns)).toBe(true);
      }
    }
    return { status, healthy, events, ready, diagnostic: (expected: string) =>
      diagnostics.length === 1 && diagnostics[0] === expected };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('controls detect leaks and reject missing isolation before entry', async () => {
  for (const marker of markers) {
    const nested = ['cause: ' + marker.slice(0, 3), marker.slice(3)];
    expect(scan([marker])).toBe(true);
    expect(scan(nested)).toBe(true);
  }
  expect(scan(['safe'])).toBe(false);
  const negative = await launch({}, 'missing-guard');
  expect(negative.events).toEqual(['guard-failure']);
  expect(negative.status).toBe(86);
  const positive = await launch({}, 'control');
  expect(positive.status).toBe(0);
  expect(positive.events).toEqual(['guards']);
}, 30000);

const timeout = 70000;
for (const stream of ['stdout', 'stderr']) {
  test('controls detect real child ' + stream, async () => {
    const result = await launch({}, 'capture-' + stream);
    expect(result.events).toEqual(['guards', mode]);
    expect(result.status).toBe(0);
    expect(result.ready).toBe(0);
  }, timeout);
}
for (const name of ['development', 'test', 'production', 'default', 'unknown']) {
  test('compatibility ' + name, async () => {
    const result = name === 'default'
      ? await launch({ NODE_ENV: undefined, DATABASE_URL: undefined }, '', settings)
      : await launch({ NODE_ENV: name });
    expect(result.healthy).toBe(name !== 'unknown');
    if (name === 'unknown') expect(result.status).toBe(1);
    else expect(result.events.slice(-3)).toEqual(['probe', 'listen', 'bound']);
  }, timeout);
  if (name !== 'unknown' && name !== 'default') {
    test('compatibility missing ' + name, async () => {
      const result = await launch({ NODE_ENV: name, JWT_ACCESS_SECRET: undefined });
      expect(result.status).toBe(1);
      expect(result.healthy).toBe(false);
    }, timeout);
  }
}

async function refused(input: Inputs, field: string, reason = 'invalid', file: Inputs = {}) {
  const result = await launch(input, '', file);
  expect(result.status).toBe(1);
  expect(result.events).toEqual(['guards', mode]);
  expect(result.ready).toBe(0);
  expect(result.healthy).toBe(false);
  expect(result.diagnostic('startup configuration ' + field + ' ' + reason)).toBe(true);
}

for (const key of Object.keys(settings)) {
  [undefined, '', '          '].forEach((value, index) => {
    test('refusal ' + key + ' absence ' + index, () =>
      refused({ [key]: value }, key, 'missing'), timeout);
  });
}
for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
  test('refusal short ' + key, () =>
    refused({ [key]: settings[key].slice(0, 9) }, key), timeout);
}
test('refusal no host', () => refused({ DATABASE_URL: 'postgres:///db' }, 'DATABASE_URL'), timeout);
test('refusal scheme', () => refused({ DATABASE_URL: 'https://fixture.invalid' }, 'DATABASE_URL'), timeout);
test('refusal combined with local defaults', () => refused({
  DATABASE_URL: undefined, JWT_ACCESS_SECRET: undefined,
}, 'DATABASE_URL', 'missing', settings), timeout);
test('refusal padded address', () =>
  refused({ DATABASE_URL: ' ' + settings.DATABASE_URL }, 'DATABASE_URL'), timeout);
for (const [label, character] of Object.entries({
  newline: '\n', carriageReturn: '\r', tab: '\t', unitSeparator: '\u001f',
  delete: '\u007f', nextLine: '\u0085',
})) {
  test('raw control refusal ' + label, () => refused({
    DATABASE_URL: settings.DATABASE_URL + character + 'suffix',
  }, 'DATABASE_URL'), timeout);
}
test('refusal file-only staging', () =>
  refused({ NODE_ENV: undefined }, 'NODE_ENV', 'invalid', { NODE_ENV: 'staging' }), timeout);

for (const NODE_ENV of ['production', 'staging']) {
  test('refusal parity missing ' + NODE_ENV, () =>
    refused({ NODE_ENV, JWT_REFRESH_SECRET: undefined }, 'JWT_REFRESH_SECRET', 'missing'), timeout);
  test('refusal parity malformed ' + NODE_ENV, () =>
    refused({ NODE_ENV, DATABASE_URL: 'malformed-' + credential }, 'DATABASE_URL'), timeout);
  for (const fault of ['import', 'probe', 'sync-bind', 'bind']) {
    test(fault + ' failure ' + NODE_ENV, async () => {
      const result = await launch({ NODE_ENV }, fault);
      const events = ['guards', mode, 'database', 'app'];
      if (fault !== 'import') events.push('probe');
      if (fault.endsWith('bind')) events.push('listen');
      expect(result.events).toEqual(events);
      expect(result.status).toBe(1);
      expect(result.healthy).toBe(false);
      expect(result.ready).toBe(0);
      const category = fault.endsWith('bind') ? 'bind' : fault;
      expect(result.diagnostic('startup failure ' + category)).toBe(true);
    }, timeout);
  }
}
for (const corrected of [false, true]) {
  test('recovery ' + (corrected ? 'corrected' : 'fresh'), async () => {
    if (corrected) await refused({ DATABASE_URL: undefined }, 'DATABASE_URL', 'missing');
    const result = await launch(corrected
      ? { DATABASE_URL: settings.DATABASE_URL.replace('postgres:', 'postgresql:') } : {});
    expect(result.events).toEqual(['guards', mode, 'database', 'app', 'probe', 'listen', 'bound']);
    expect(result.healthy).toBe(true);
    expect(result.ready).toBe(1);
  }, timeout * 2);
}
