// Private Vitest child. Only synthetic fixtures and loopback requests are allowed.
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const net = require('node:net');
const os = require('node:os');
const Module = require('node:module');

const stop = () => process.exit(86);
if (!process.connected) stop();
const originalUser = os.userInfo;
try {
  os.userInfo = () => ({ username: 'fixture' });
  require('tsx/cjs');
} finally {
  os.userInfo = originalUser;
}

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const target = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (target?.host !== '127.0.0.1') stop();
  return connect.apply(this, args);
};
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (port, ...args) {
  if (port !== 0) stop();
  return listen.call(this, 0, '127.0.0.1', ...args.filter(arg => typeof arg === 'function'));
};
require('node:dgram').Socket.prototype.send = stop;
const dns = require('node:dns');
const lookup = dns.lookup;
dns.lookup = (host, ...args) => host === '127.0.0.1' ? lookup(host, ...args) : stop();
Module.syncBuiltinESMExports();

const request = require('supertest');
const jwt = require('jsonwebtoken');
const express = require('express');
const originalLoad = Module._load;
const database = require.resolve('../../src/config/database');
const provider = require.resolve('../../src/modules/translate/translate.service');
let scenario;
let hits = 0;
function read() {
  hits++;
  if (scenario.fault) throw scenario.fault;
  return scenario.row;
}
const db = {
  query: {
    users: { findFirst: async () => {
      hits++;
      if (scenario.fault) throw scenario.fault;
      process.send({ lookup: scenario.id });
      return new Promise(resolve => process.once('message', reply => resolve(reply.row)));
    } },
    userStreaks: { findFirst: () => undefined },
    vocabularies: { findFirst: read },
    studySessions: { findFirst: read },
    decks: { findFirst: read },
  },
  select() {
    read();
    const chain = { from: () => chain, leftJoin: () => chain, groupBy: () => chain,
      limit: () => [], where: () => [] };
    return chain;
  },
  insert: stop, update: stop, delete: stop, transaction: stop,
};
Module._load = function (name, parent, main) {
  if (name === 'dotenv') return { config: () => ({}) };
  if (['postgres', 'google-translate-api-x'].includes(name)) stop();
  if (name.endsWith('/database') && Module._resolveFilename(name, parent) === database) return { db };
  if (name.endsWith('/translate.service') && Module._resolveFilename(name, parent) === provider) {
    return { translateService: { processTranslation: read, processConversion: read } };
  }
  return originalLoad.apply(this, arguments);
};

// Observe arguments without suppressing, copying or serializing unknown values.
const output = [];
for (const level of ['log', 'info', 'warn', 'debug', 'error']) {
  const original = console[level];
  console[level] = (...args) => {
    output.push({ level, args });
    original(...args);
  };
}

process.once('message', async ({ cases, marker, boundary }) => {
  try {
    const app = require('../../src/app').default;
    const { AuthError } = require('../../src/modules/auth/auth.error');
    const { AuthService } = require('../../src/modules/auth/auth.service');
    const { VocabularyService } = require('../../src/modules/vocabulary/vocabulary.service');
    const { TopicService } = require('../../src/modules/topic/topic.service');
    const { FavoriteService } = require('../../src/modules/favorite/favorite.service');
    const { SrsService } = require('../../src/modules/srs/srs.service');
    const { env } = require('../../src/config/env');
    const services = { AuthService, VocabularyService, TopicService, FavoriteService, SrsService };
    const payload = { userId: randomUUID(), email: marker + '@example.invalid' };
    const valid = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const expired = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: -10 });
    const control = express().get('/', (_req, res) => {
      res.set('X-Test', marker + 'header').send(marker + 'body');
    });
    const frame = () => {
      process.stdout.write(boundary);
      process.stderr.write(boundary);
      output.length = 0;
    };
    frame();
    for (scenario of cases) {
      hits = 0;
      const { id, method, path, body, inject, kind, expectedLog } = scenario;
      const privateText = marker + '\r\nforged';
      const Failure = kind === 'uri' ? URIError : Error;
      const error = new Failure(scenario.message || privateText, { cause: new Error(marker) });
      error.detail = { privateText, parent: error };
      error.toJSON = () => { throw new Error('unexpected serialization'); };
      if (kind === 'parser') Object.assign(error, {
        status: 413, statusCode: 413, type: 'entity.too.large', expose: true,
      });
      if (kind === 'uri') error.status = 400;
      if (['failure', 'parser', 'uri'].includes(kind)) scenario.fault = error;
      const target = inject && services[inject[0]];
      const saved = target && target[inject[1]];
      if (target) {
        if (typeof saved !== 'function') stop();
        target[inject[1]] = async () => {
          hits++;
          if (kind === 'success') return scenario.row;
          if (kind === 'unavailable') throw new AuthError('service_unavailable');
          if (kind === 'plain') throw { message: { privateText }, cause: error };
          throw error;
        };
      }
      if (kind === 'control') {
        const stream = process[scenario.stream];
        stream.write(marker.slice(0, 5));
        stream.write(marker.slice(5) + 'split\n');
        console[scenario.stream === 'stdout' ? 'log' : 'error'](marker + 'console');
      }
      let secondWrite = false;
      const sent = express().use((_req, res, next) => {
        res.end('done');
        res.json = () => { secondWrite = true; return res; };
        next(error);
      });
      // Route the error into the application's actual final error middleware.
      if (kind === 'sent') sent.use(app.router.stack.at(-1).handle);
      const api = request(kind === 'control' ? control : kind === 'sent' ? sent : app);
      const req = api[method](path);
      if (kind === 'range') req.set('Range', 'bytes=999999999-1000000000');
      if (kind === 'precondition') req.set('If-Match', '"missing"');
      if (kind === 'encoding') req.set('Content-Encoding', 'unknown');
      if (kind === 'large') scenario.body = { x: 'x'.repeat(102400) };
      if (kind !== 'missing') req.set('Authorization', 'Bearer ' +
        (kind === 'expired' ? expired : kind === 'invalid' ? marker : valid));
      if (typeof body === 'string') req.type('json');
      const response = await req.send(scenario.body);
      await new Promise(resolve => setImmediate(resolve));
      if (target) target[inject[1]] = saved;
      const text = response.text || '';
      const headers = JSON.stringify(response.headers);
      // Swagger keeps the asset MIME type, so Supertest leaves this JSON body as text.
      const css = kind === 'precondition' || kind === 'range';
      const logOk = isDeepStrictEqual(output, expectedLog
        ? [{ level: 'error', args: [expectedLog] }] : []);
      const result = {
        id, hits, logOk, status: response.status, secondWrite,
        completed: text === 'done',
        keys: Object.keys(response.body ?? {}).sort().join(',') === 'error,message,success',
        count: output.length,
        bodyLeak: text.includes(marker), headerLeak: headers.includes(marker),
        content: response.type, cookies: Boolean(response.headers['set-cookie']),
        bodyOk: isDeepStrictEqual(css ? JSON.parse(text) : response.body, scenario.expected),
        cssHeaders: css && response.headers['content-type'] === 'text/css; charset=utf-8' &&
          response.headers['accept-ranges'] === 'bytes' &&
          Number(response.headers['content-length']) === Buffer.byteLength(text) &&
          (kind === 'range' ? /^bytes \*\/\d+$/.test(response.headers['content-range']) :
            response.headers['content-range'] === undefined),
        protectedHtml: Boolean(response.headers['content-security-policy']) &&
          response.headers['x-content-type-options'] === 'nosniff',
      };
      process.send(result);
      frame();
    }
    process.disconnect();
  } catch {
    stop();
  }
});
