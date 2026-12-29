import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeAll, test, expect } from 'vitest';
import { testEnv } from '../fixtures/env.fixture';
import { createDatabaseMock } from '../helpers/database.mock';

const marker = randomUUID();
const boundary = randomUUID();
type Scenario = {
  id: string; path: string; method?: string; body?: unknown; kind?: string;
  row?: unknown; message?: string; inject?: string[]; stream?: string;
  expected?: unknown; expectedLog?: ReturnType<typeof diagnostic>;
};
type Observation = {
  id: string; hits: number; logOk: boolean; status: number; content: string;
  bodyLeak: boolean; headerLeak: boolean; cookies: boolean; bodyOk: boolean;
  protectedHtml: boolean; secondWrite: boolean; cssHeaders: boolean;
  completed: boolean; keys: boolean; count: number;
};
const diagnostic = (event: string, status = 500, category = 'INTERNAL_SERVER_ERROR') =>
  ({ event, status, category });
const cases: Scenario[] = [];
const results = new Map<string, Observation>();
const stdout = new Map<string, string>();
const stderr = new Map<string, string>();

function register(input: Scenario) {
  if (cases.some(item => item.id === input.id)) throw new Error('duplicate scenario');
  cases.push({ method: 'get', ...input });
  return () => results.get(input.id)!;
}

// Refuse missing, truncated or misaligned captures. Never put captured text in a diff.
function frames(chunks: Buffer[], dest: Map<string, string>) {
  const parts = Buffer.concat(chunks).toString().split(boundary);
  if (parts.length !== cases.length + 2 || parts.at(-1) !== '') throw new Error('incomplete capture');
  dest.set('startup', parts[0]);
  cases.forEach(({ id }, index) => dest.set(id, parts[index + 1]));
}

beforeAll(async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'leafyy-sec2-'));
  const db = createDatabaseMock();
  const child = fork(resolve('tests/fixtures/sec2-child.cjs'), [], {
    silent: true, cwd, execArgv: [],
    env: { ...testEnv, DATABASE_URL: 'postgres://fixture.invalid/isolated',
      SystemRoot: process.env.SystemRoot, TEMP: cwd, TMP: cwd, TMPDIR: cwd },
  });
  const out: Buffer[] = [], err: Buffer[] = [];
  child.stdout!.on('data', chunk => out.push(chunk));
  child.stderr!.on('data', chunk => err.push(chunk));
  child.on('message', (event: Observation | { lookup: string }) => {
    if ('lookup' in event) {
      const item = cases.find(c => c.id === event.lookup);
      if (!item) return child.kill();
      db.query.users.findFirst.mockReturnValueOnce(item.row ?? null);
      child.send({ row: db.query.users.findFirst() });
    } else results.set(event.id, event);
  });
  const timer = setTimeout(() => child.kill(), 60000);
  try {
    const code = await new Promise<number | null>((done, reject) => {
      child.once('error', reject);
      child.once('close', done);
      child.send({ cases, boundary, marker });
    });
    expect(code).toBe(0);
    expect(results.size).toBe(cases.length);
    frames(out, stdout);
    frames(err, stderr);
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null) child.kill();
    rmSync(cwd, { recursive: true, force: true });
  }
}, 70000);

function checkResponse(id: string, status: number, hits = 1) {
  const result = results.get(id)!;
  expect(result.hits).toBe(hits);
  expect(result.status).toBe(status);
  if (id === 'range' || id === 'precondition') {
    expect(result.content).toBe('text/css');
    expect(result.cssHeaders).toBe(true);
  } else expect(result.content).toBe('application/json');
  expect(result.cookies || result.headerLeak || result.bodyLeak).toBe(false);
  expect(result.bodyOk).toBe(true);
}

function checkLog(id: string) {
  const item = cases.find(c => c.id === id)!;
  const output = stderr.get(id)!;
  expect(results.get(id)!.logOk).toBe(true);
  expect(stdout.get(id)!.length).toBe(0);
  expect(output.includes(marker)).toBe(false);
  if (item.expectedLog) {
    expect(output.includes(item.expectedLog.event) && output.includes(item.expectedLog.category)).toBe(true);
  } else expect(output.length).toBe(0);
}


for (const stream of ['stdout', 'stderr']) {
  const get = register({ id: stream, path: '/', kind: 'control', stream });
  test('control ' + stream, () => {
    expect(get().bodyLeak && get().headerLeak).toBe(true);
    const own = stream === 'stdout' ? stdout : stderr;
    const other = stream === 'stdout' ? stderr : stdout;
    expect(own.get(stream)!.includes(marker + 'split')).toBe(true);
    expect(own.get(stream)!.includes(marker + 'console')).toBe(true);
    expect(other.get(stream)!.length).toBe(0);
    expect(() => frames([], new Map())).toThrow('incomplete capture');
  });
}
register({ id: 'clean', path: '/health' });
test('control clean', () => {
  const result = results.get('clean')!;
  expect(result.status).toBe(200);
  expect(result.headerLeak || result.bodyLeak).toBe(false);
  checkLog('clean');
});

const password = 'Aa1!' + marker;
const login = { email: marker + '@example.invalid', password };
const change = { currentPassword: password, newPassword: password };
const vocabulary = { simplified: '字', pinyin: 'zì', hskLevel: 1, meanings: [{ meaning: 'test' }] };
const routes = {
  register: ['post', '/api/auth/register', login, 'AuthService', 'register'],
  login: ['post', '/api/auth/login', login, 'AuthService', 'login'],
  me: ['get', '/api/auth/me', undefined, 'AuthService', 'getMe'],
  password: ['put', '/api/auth/update-password', change, 'AuthService', 'updatePassword'],
  setup: ['put', '/api/auth/setup-profile', {}, 'AuthService', 'setupProfile'],
  detail: ['get', '/api/vocabularies/1', undefined, 'VocabularyService', 'getVocabularyById'],
  create: ['post', '/api/vocabularies', vocabulary, 'VocabularyService', 'createVocabulary'],
  end: ['post', '/api/srs/sessions/1/end', {}, 'SrsService', 'endStudySession'],
  toggle: ['post', '/api/favorites/toggle', { vocabularyId: 1 }, 'FavoriteService', 'toggleFavorite'],
  list: ['get', '/api/favorites/ids', undefined, 'FavoriteService', 'getFavoriteIds'],
  topics: ['get', '/api/topics', undefined, 'TopicService', 'getAllTopics'],
  translate: ['post', '/api/translate', { text: marker }],
  convert: ['post', '/api/translate/convert', { text: marker }],
  recommended: ['get', '/api/quizzes/recommended', undefined],
  questions: ['get', '/api/quizzes/1/questions', undefined],
} as const;
type Route = keyof typeof routes;
function route(key: Route, inject = false) {
  const [method, path, body, service, action] = routes[key];
  return { method, path, body, inject: inject && service && action ? [service, action] : undefined };
}

const business = [
  ['B1', 'register', 400, 'EMAIL_EXISTS', 'Email này đã được đăng ký trong hệ thống!', {}],
  ['B2', 'login', 401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác!', null],
  ['B3', 'me', 404, 'USER_NOT_FOUND', 'Không tìm thấy thông tin người dùng.', null],
  ['B4', 'password', 400, 'INVALID_PASSWORD', 'Mật khẩu hiện tại không chính xác!', { passwordHash: 'synthetic' }],
  ['B5', 'setup', 404, 'USER_NOT_FOUND', 'Không tìm thấy thông tin người dùng.', null],
  ['B6', 'detail', 404, 'VOCAB_NOT_FOUND', 'Không tìm thấy từ vựng này trong hệ thống.', null],
  ['B7', 'create', 400, 'VOCAB_EXISTS', 'Từ vựng này đã tồn tại.', {}],
  ['B8', 'end', 404, 'SESSION_NOT_FOUND', 'Không tìm thấy phiên học này.', null],
  ['B9', 'end', 400, 'SESSION_ENDED', 'Phiên học này đã được kết thúc trước đó.', { endedAt: true }],
] as const;
const failure = (message: string, code?: string) =>
  code ? { success: false, message, code } : { success: false, message };
const internal = failure('Đã xảy ra lỗi hệ thống.', 'INTERNAL_SERVER_ERROR');
const rejected = 'Token không hợp lệ hoặc đã hết hạn';
const invalid = failure('Dữ liệu đầu vào không hợp lệ', 'VALIDATION_ERROR');

function baseline(input: Scenario, status: number, hits = 1) {
  register(input);
  test('baseline ' + input.id, () => {
    checkResponse(input.id, status, hits);
    if (input.id !== 'B5') checkLog(input.id);
  });
}
for (const [id, key, status, , message, row] of business) {
  baseline({ id, ...route(key), row, expected: failure(message),
    expectedLog: id === 'B5' ? diagnostic('auth_setup_profile', 404, 'USER_NOT_FOUND') : undefined }, status);
}
baseline({ id: 'missing user password', ...route('password'), expected: internal,
  expectedLog: diagnostic('request_error') }, 500);
for (const [kind, code, message] of [
  ['expired', undefined, rejected], ['invalid', 'TOKEN_INVALID', rejected],
  ['missing', 'TOKEN_MISSING', 'Truy cập bị từ chối: Thiếu Access Token'],
] as const) {
  baseline({ id: kind, ...route('me'), kind, expected: failure(message, code) }, 401, 0);
}
const refresh = { path: '/api/auth/refresh-token', method: 'post', body: { refreshToken: marker } };
baseline({ id: 'refresh', ...refresh, expected: failure('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 'REFRESH_TOKEN_INVALID') }, 401, 0);
baseline({ id: 'unavailable', ...refresh, kind: 'unavailable', inject: ['AuthService', 'refreshToken'],
  expected: failure('Dịch vụ xác thực tạm thời không khả dụng.', 'AUTH_SERVICE_UNAVAILABLE') }, 503);
baseline({ id: 'refresh parse', ...refresh, body: '{' + marker, expected: invalid }, 400, 0);
baseline({ id: 'parser', ...route('login'), body: '{' + marker, expected: invalid,
  expectedLog: diagnostic('request_error', 400, 'VALIDATION_ERROR') }, 400, 0);
baseline({ id: 'invalid path', path: '/api/vocabularies/%ZZ', expected: invalid,
  expectedLog: diagnostic('request_error', 400, 'VALIDATION_ERROR') }, 400, 0);
baseline({ id: 'field guidance', ...route('login'), body: { email: marker, password, [marker]: marker },
  expected: { success: false, message: invalid.message, errors: [{ field: 'email', message: 'Email không đúng định dạng' }] } }, 400, 0);
for (const isPublic of [true, false]) {
  baseline({ id: 'denied ' + isPublic, path: '/api/decks/1', method: 'delete',
    row: { ownerId: randomUUID(), isSystem: false, isPublic },
    expected: failure(isPublic ? 'Không có quyền chỉnh sửa bộ thẻ này.' : 'Bộ thẻ không tồn tại.') }, isPublic ? 403 : 404);
}

const successes: Record<Route, string | null> = {
  register: 'Đăng ký tài khoản thành công! 🎉', login: 'Đăng nhập thành công!',
  me: null, password: 'Cập nhật mật khẩu thành công!', setup: 'Thiết lập hành trình học tập thành công!',
  detail: null, create: 'Thêm từ vựng mới thành công! 🎉', end: null, toggle: null, list: null,
  topics: 'Lấy danh sách chủ đề thành công', translate: 'Dịch thuật thành công',
  convert: 'Chuyển đổi thành công', recommended: null, questions: null,
};
for (const key of Object.keys(successes) as Route[]) {
  const message = successes[key];
  const row = ['list', 'topics', 'recommended', 'questions'].includes(key) ? [] : { sample: true };
  const data = ['password', 'setup'].includes(key) ? {} :
    ['end', 'toggle'].includes(key) ? row : { data: row };
  baseline({ id: 'success ' + key, ...route(key, true), kind: 'success', row,
    expected: { success: true, ...(message ? { message } : {}), ...data } },
  key === 'register' || key === 'create' ? 201 : 200);
}

const detailError = 'Lỗi server khi lấy chi tiết từ vựng';
const setupError = 'Lỗi hệ thống khi lưu cài đặt';
const local = (message: string) => ({ ...failure(message), error: message });
const sites = [
  ['detail', 'R1', '', '', detailError],
  ['toggle', 'R2', 'L2', 'favorite_toggle', 'Lỗi server'],
  ['topics', 'R3', 'L4', 'topic_list', 'Lỗi server khi lấy danh sách chủ đề'],
  ['translate', 'R4', '', '', 'Lỗi dịch thuật'],
  ['convert', 'R5', '', '', 'Lỗi chuyển đổi'],
  ['setup', '', 'L1', 'auth_setup_profile', setupError],
  ['list', '', 'L3', 'favorite_list', 'Lỗi server'],
  ['recommended', '', 'L5', 'quiz_recommendations', 'Lỗi server khi tải danh sách Quiz'],
  ['questions', '', 'L6', 'quiz_questions', 'Lỗi server khi tải câu hỏi'],
] as const;
for (const [key, responseId, logId, event, message] of sites) {
  const id = 'failure ' + key;
  const get = register({
    id, ...route(key, true), kind: 'failure', expected: responseId ? local(message) : failure(message),
    expectedLog: event ? diagnostic(event) : undefined,
  });
  test('baseline failure shape ' + key, () => {
    expect(get().hits).toBe(1);
    expect(get().status).toBe(500);
    expect(get().keys).toBe(Boolean(responseId));
    expect(get().count).toBe(event ? 1 : 0);
    if (!responseId) checkResponse(id, 500);
  });
  if (responseId) test('response ' + responseId, () => checkResponse(id, 500));
  test('diagnostic ' + (logId || 'silent ' + key), () => {
    expect(get().hits).toBe(1);
    checkLog(id);
  });
}
test('diagnostic L1 recognized', () => checkLog('B5'));
test('diagnostic Swagger count without path', () => {
  expect(/^🔎 Swagger tìm thấy: \d+ endpoints!\s*$/u.test(stdout.get('startup')!)).toBe(true);
  expect(stderr.get('startup')!.length).toBe(0);
});

for (const [site, key, , prefix, text] of business) {
  for (const imitation of ['copy', 'prefix']) {
    const id = site + ' ' + imitation;
    const message = prefix + ': ' + (imitation === 'copy' ? text : marker);
    register({ id, ...route(key, true), kind: 'failure', message,
      expected: key === 'detail' ? local(detailError) : key === 'setup' ? failure(setupError) : internal,
      expectedLog: key === 'detail' ? undefined : diagnostic(key === 'setup' ? 'auth_setup_profile' : 'request_error'),
    });
    test('classification ' + id, () => checkResponse(id, 500));
    test('diagnostic imitation ' + id, () => checkLog(id));
  }
}
for (const kind of ['parser', 'uri']) {
  const id = 'forged ' + kind;
  register({ id, kind, ...route('login'), expected: internal, expectedLog: diagnostic('request_error') });
  test('classification ' + id, () => { checkResponse(id, 500); checkLog(id); });
}
register({ id: 'plain', kind: 'plain', ...route('topics', true),
  expected: local('Lỗi server khi lấy danh sách chủ đề'), expectedLog: diagnostic('topic_list') });
test('response nested non-Error', () => checkResponse('plain', 500));
test('diagnostic nested non-Error', () => checkLog('plain'));

for (const [kind, status, code, text] of [
  ['large', 413, 'PAYLOAD_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.'],
  ['encoding', 415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng dữ liệu không được hỗ trợ.'],
  ['range', 416, undefined, 'Phạm vi yêu cầu không hợp lệ.'],
  ['precondition', 412, undefined, 'Điều kiện yêu cầu không được đáp ứng.'],
] as const) {
  baseline({ id: kind, kind, ...(code ? route('login') : { path: '/api-docs/swagger-ui.css' }),
    expected: failure(text, code), expectedLog: diagnostic('request_error', status, code ?? 'STATIC_REQUEST_ERROR') },
  status, 0);
}
const unmatched = register({ id: 'unmatched', path: '/api/unknown/' + marker });
test('baseline unmatched', () => {
  expect(unmatched().status).toBe(404);
  expect(unmatched().content).toBe('text/html');
  expect(unmatched().protectedHtml).toBe(true);
  checkLog('unmatched');
});
test('response unmatched path', () => expect(unmatched().bodyLeak || unmatched().headerLeak).toBe(false));
const options = register({ id: 'options', path: '/api/topics', method: 'options' });
test('baseline OPTIONS', () => expect(options().status).toBe(204));
const sent = register({ id: 'sent', path: '/', kind: 'sent', expectedLog: diagnostic('request_error') });
test('diagnostic sent headers', () => {
  expect(sent().completed && !sent().secondWrite && !sent().bodyLeak).toBe(true);
  checkLog('sent');
});
