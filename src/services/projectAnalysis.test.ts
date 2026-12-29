import assert from 'node:assert/strict';
import { test } from 'node:test';

import { requestRepositoryChat } from './repositoryChat';
import { selectProjectFolder, registerFolder } from './projectApi';

const id = 'a'.repeat(32);

function sourceFile(path: string, content = 'x = 1\n') {
  const file = new File([content], path.split('/').at(-1)!);

  Object.defineProperty(file, 'webkitRelativePath', {
    value: path,
  });

  return file;
}

test('folder selection excludes sensitive and non-Python files', () => {

  const selected = selectProjectFolder([
    sourceFile('Demo/src/app.py'),
    sourceFile('Demo/.env'),
    sourceFile('Demo/secrets.py'),
    sourceFile('Demo/.git/sample.py'),
    sourceFile('Demo/README.md'),
  ]);

  assert.equal(selected.name, 'Demo');
  assert.equal(selected.skipped, 4);

  assert.deepEqual(
    selected.files.map(file => file.relativePath),
    ['src/app.py'],
  );
});

test('folder traversal rejected', () => {
  assert.throws(() =>
    selectProjectFolder([
      sourceFile('Demo/../outside.py'),
    ])
  );
});

test('case-insensitive duplicate paths rejected', () => {
  assert.throws(() =>
    selectProjectFolder([
      sourceFile('Demo/A.py'),
      sourceFile('Demo/a.py'),
    ])
  );
});

test('folder upload preserves exact source bytes', async t => {

  const content = 'def calculate(a, b):\n    return a + b\n';

  const selection = selectProjectFolder([
    sourceFile('Demo/shared.py', content),
  ]);

  t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, options?: RequestInit) => {

    assert.equal(
      url,
      '/neurorepair-local-api/api/projects/register',
    );

    const body = JSON.parse(String(options?.body));

    assert.equal(body.files[0].relative_path, 'shared.py');

    assert.equal(
      Buffer.from(
        body.files[0].content_base64,
        'base64',
      ).toString('utf8'),
      content,
    );

    const headers = new Headers(options?.headers);

    assert.equal(headers.get('X-NeuroRepair-Project'), '1');
    assert.equal(headers.has('X-NeuroRepair-Lab-Token'), false);

    return Response.json({
      repository_id: id,
      name: 'Demo',
      file_count: 1,
      source_bytes: Buffer.byteLength(content),
      mode: 'analysis-only',
      execution_enabled: false,
    });
  });

  const project = await registerFolder(selection);

  assert.equal(project.repository_id, id);
});

test('repository chat uses exact registered project endpoint', async t => {

  t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, options?: RequestInit) => {

    assert.equal(
      url,
      `/neurorepair-local-api/api/projects/${id}/analyze`,
    );

    const headers = new Headers(options?.headers);

    assert.equal(headers.get('X-NeuroRepair-Project'), '1');

    return Response.json({
      answer: 'Addition uses a + b. [E1]',
      evidence: [{
        evidence_id: 'E1',
        relative_path: 'shared.py',
        start_line: 1,
        end_line: 2,
        reason: 'symbol',
      }],
      cited_evidence_ids: ['E1'],
      context_bytes: 100,
      selected_context_budget: 1600,
      metrics: null,
    });
  });

  const answer = await requestRepositoryChat(
    'Explain calculate',
    new AbortController().signal,
    id,
  );

  assert.ok(answer.includes('shared\\.py'));
  assert.ok(answer.includes('lines 1–2 (cited)'));
});

test('missing project never falls back to another endpoint', async t => {

  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {

    calls++;

    return Response.json(
      { detail: 'Repository not found.' },
      { status: 404 },
    );
  });

  await assert.rejects(
    requestRepositoryChat(
      'Explain calculate',
      new AbortController().signal,
      id,
    )
  );

  assert.equal(calls, 1);
});

test('invalid repository ID never reaches fetch', async t => {

  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => {
      throw new Error('Unexpected network request');
    }
  );

  await assert.rejects(
    requestRepositoryChat(
      'Explain calculate',
      new AbortController().signal,
      '../invalid',
    ),
    /Invalid registered repository ID/,
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});
