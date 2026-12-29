import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const candidate = '7508b7af94b7ac7eaf5bf87391954902ee2c07f6';
const baseline = '03f915c5d10a680592f52642489e3af4970c8dc2d965cd196d6fef91deb84e34';
const roots = ['backend', 'frontend'];
const generated = new Set(['backend/node_modules', 'frontend/node_modules', 'backend/dist']);
const sha256 = () => createHash('sha256');
const git = (...args) => execFileSync('git', args, {
  encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
});

function check(ok) {
  if (!ok) throw new Error('Verification failed');
}

function snapshot(after) {
  const tree = ref => git('ls-tree', '-rz', ref, '--', ...roots);
  const approved = tree(candidate);
  check(tree('HEAD') === approved);
  const blobs = new Map(approved.split('\0').filter(Boolean).map(row => {
    const [, oid, path] = /^100644 blob ([0-9a-f]{40})\t(.+)$/.exec(row);
    return [path, oid];
  }));
  check(blobs.size === 9801);

  // Include ignored files too. Only these build and install directories may appear.
  const paths = [];
  function walk(dir) {
    check(lstatSync(dir).isDirectory());
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = dir + '/' + entry.name;
      if (entry.isDirectory()) {
        if (!after || !generated.has(path)) walk(path);
      } else {
        check(entry.isFile() && blobs.has(path));
        paths.push(path);
      }
    }
  }
  roots.forEach(walk);
  check(paths.length === blobs.size);

  const files = {};
  const aggregate = sha256();
  for (const path of paths.sort()) {
    const bytes = readFileSync(path);
    // Git SHA-1 blob identity checks raw checkout bytes, including line endings.
    const oid = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    check(oid === blobs.get(path));
    aggregate.update(path).update(bytes);
    files[path] = sha256().update(bytes).digest('hex');
  }
  check(aggregate.digest('hex') === baseline);
  return JSON.stringify(files) + '\n';
}

function startup(report) {
  check(report.success === true && report.numTotalTests === 47 && report.numPassedTests === 47);
  check(report.numFailedTests === 0 && report.numPendingTests === 0 && report.numTodoTests === 0);
  check(!Object.hasOwn(report, 'numSkippedTests') || report.numSkippedTests === 0);
  check(report.numTotalTestSuites === 1 && report.numPassedTestSuites === 1);
  check(report.numFailedTestSuites === 0 && report.numPendingTestSuites === 0);
  check(Array.isArray(report.testResults) && report.testResults.length === 1);
  const [suite] = report.testResults;
  check(suite.name === resolve('backend/tests/infrastructure/startup.test.ts'));
  check(suite.status === 'passed' && suite.message === '');
  const cases = suite.assertionResults;
  check(Array.isArray(cases) && cases.length === 47);
  const names = new Set();
  for (const test of cases) {
    check(test.status === 'passed' && typeof test.title === 'string' && test.title.trim());
    check(Array.isArray(test.failureMessages) && test.failureMessages.length === 0);
    names.add(test.title);
  }
  check(names.size === 47 && names.has('controls detect leaks and reject missing isolation before entry'));
  for (const stream of ['stdout', 'stderr']) check(names.has('controls detect real child ' + stream));
  return { passed: names.size, failed: 0, skipped: 0, pending: 0 };
}

function verify() {
  const phase = process.argv[2];
  const temp = process.env.RUNNER_TEMP;
  const dir = join(temp, 'candidate-evidence');
  const before = join(dir, 'before.json');
  const write = (name, data) => writeFileSync(join(dir, name), data, { flag: 'wx' });
  if (phase === 'before') {
    mkdirSync(dir);
    write('before.json', snapshot(false));
    return;
  }
  check(phase === 'after' && lstatSync(dir).isDirectory() && lstatSync(before).isFile());
  const tests = startup(JSON.parse(readFileSync(join(temp, 'startup.json'), 'utf8')));
  const manifest = snapshot(true);
  check(readFileSync(before, 'utf8') === manifest);
  const head = process.env.CI_HEAD;
  const checkout = git('rev-parse', 'HEAD').trim();
  check(/^[0-9a-f]{40}$/.test(head) && checkout === process.env.GITHUB_SHA);
  check(git('ls-tree', '-rz', head, '--', ...roots) === git('ls-tree', '-rz', candidate, '--', ...roots));
  const npm = process.argv[3];
  check(/^\d+\.\d+\.\d+$/.test(npm));
  write('after.json', manifest);
  write('summary.json', JSON.stringify({
    candidate, head, checkout, baseline, inputs: 9801, node: process.version, npm, tests,
  }, null, 2) + '\n');
}

try {
  verify();
} catch {
  // Never print raw test output, fixture values, paths or child diagnostics.
  console.error('Candidate integrity or compiled startup evidence failed verification.');
  process.exitCode = 1;
}
