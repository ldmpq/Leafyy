// Child-only instrumentation. Persist observations synchronously even on process.exit.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const Module = require('node:module');
const { syncBuiltinESMExports } = Module;
const record = code => fs.appendFileSync('observations', code + '\n');
const fault = process.env.STARTUP_FAULT;
const fail = () => {
  record('guard-failure');
  process.exit(86);
};
const marked = () => new Error(process.env.JWT_ACCESS_SECRET, {
  cause: new Error(process.env.DATABASE_URL),
});

const root = path.resolve(__dirname, '../..');
const built = process.env.STARTUP_MODE === 'dist';
if (!built) {
  // tsx uses the Windows username for its cache directory. Keep it synthetic.
  const os = require('node:os');
  const original = os.userInfo;
  try {
    os.userInfo = () => ({ username: 'fixture' });
    require('tsx/cjs');
  } finally {
    os.userInfo = original;
  }
}
const file = name => path.join(root, built ? 'dist' : 'src', name + (built ? '.js' : '.ts'));
const entry = file('server');
if (process.argv[1] !== entry) fail();

let checking = true;
const block = () => {
  if (!checking) fail();
  throw new Error('blocked');
};
if (fault !== 'missing-guard') net.Socket.prototype.connect = block;
require('node:dgram').Socket.prototype.send = block;
const dns = require('node:dns');
const lookup = dns.lookup;
dns.lookup = (host, ...args) => host === '127.0.0.1' ? lookup(host, ...args) : block();
syncBuiltinESMExports();

const load = Module._load;
let imported = false;
const stub = {
  execute: async query => {
    if (query !== 'SELECT 1') fail();
    record('probe-' + process.env.PROBE_ID);
    if (fault === 'probe') throw marked();
  },
};
Module._load = function (request, parent, main) {
  if (request === 'postgres' || request.startsWith('postgres/')) return block();
  if (main && request === entry) {
    record(built ? 'dist' : 'src');
    if (fault === 'capture-stdout' || fault === 'capture-stderr') {
      // Only the test parent's private pipes may receive this disposable marker.
      if (!process.connected || !process.env.PROBE_ID) fail();
      const stream = fault === 'capture-stdout' ? process.stdout : process.stderr;
      const marker = process.env.PROBE_ID;
      stream.write(marker + '\n' + marker.slice(0, 7) + '\ncause: ' + marker.slice(0, 3));
      stream.write(marker.slice(3), () => process.exit(0));
      return;
    }
  }
  if (request.includes('database') || request.endsWith('/app') || request.endsWith('/app.js')) {
    const target = Module._resolveFilename(request, parent);
    if (target === file('config/database')) {
      if (!imported) record('database');
      imported = true;
      return { db: stub };
    }
    if (target === file('app')) {
      record('app');
      if (fault === 'import') throw marked();
    }
  }
  return load.apply(this, arguments);
};

// Deliberately omit a guard in the negative control. Never invoke an unguarded method.
if (net.Socket.prototype.connect !== block) fail();
for (const attempt of [() => require('postgres'), () => new net.Socket().connect()]) {
  try { attempt(); fail(); } catch (error) {
    if (error.message !== 'blocked') fail();
  }
}
checking = false;
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  record('listen');
  if (fault === 'sync-bind') throw marked();
  if (fault === 'bind') {
    process.nextTick(() => this.emit('error', marked()));
    return this;
  }
  this.once('listening', () => {
    record('bound');
    process.send(this.address().port);
  });
  return listen.call(this, 0, '127.0.0.1', args.at(-1));
};
record('guards');
if (fault === 'control') process.exit(0);
