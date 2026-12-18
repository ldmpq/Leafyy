import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { expect, test } from 'vitest';

// REG-QS-01: characterize the installed parser only. No production bootstrap.
const app = express();
app.use(express.urlencoded({ extended: true }));
app.post('/form', (req, res) => res.json(req.body));
const parserError: ErrorRequestHandler = (error, _req, res, _next) => {
  res.status(error.status ?? 500).json({ type: error.type });
};
app.use(parserError);

function submit(body: string) {
  return request(app).post('/form').type('form').send(body);
}

test.each([
  ['ordinary fields', 'name=Leaf+Study&count=2', { name: 'Leaf Study', count: '2' }],
  ['nested objects', 'user[name]=Lan', { user: { name: 'Lan' } }],
  ['arrays', 'tags[]=a&tags[]=b', { tags: ['a', 'b'] }],
  ['duplicate keys', 'tag=a&tag=b', { tag: ['a', 'b'] }],
  ['Unicode', new URLSearchParams({ vi: 'Học tiếng Trung', zh: '中文' }).toString(),
    { vi: 'Học tiếng Trung', zh: '中文' }],
  ['invalid percent escape', 'value=%ZZ', { value: '%ZZ' }],
] as const)('parses %s', async (_, body, expected) => {
  const response = await submit(body);
  expect(response.status).toBe(200);
  expect(response.body).toEqual(expected);
});

test.each([
  ['1001 parameters', Array(1001).fill('a=b').join('&'), 413, 'parameters.too.many'],
  ['33 nested levels', 'a' + '[b]'.repeat(33) + '=1', 400, 'querystring.parse.rangeError'],
  ['over 100 KiB', 'a=' + 'x'.repeat(102399), 413, 'entity.too.large'],
] as const)('rejects %s', async (_, body, status, type) => {
  const response = await submit(body);
  expect(response.status).toBe(status);
  expect(response.body).toEqual({ type });
});
