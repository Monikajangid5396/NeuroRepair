import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  registerFolder,
  registerArchive,
  selectProjectArchive,
  DuplicateProjectError,
  projectDisplayName,
  mergeRegisteredProjects,
} from './projectApi';

import type {
  RegisteredProject,
  FolderSelection,
} from './projectApi';

const PROJECT: RegisteredProject = {
  repository_id: 'a'.repeat(32),
  name: 'Example',
  file_count: 1,
  source_bytes: 30,
  mode: 'analysis-only',
  execution_enabled: false,
};

const OTHER: RegisteredProject = {
  ...PROJECT,
  repository_id: 'b'.repeat(32),
};

const source = new File(
  ['def add(a,b): return a+b\n'],
  'main.py'
);

const selection: FolderSelection = {
  name: 'Example',
  files: [{
    relativePath: 'main.py',
    file: source,
  }],
  sourceBytes: source.size,
  skipped: 0,
};

function duplicateResponse(projects: unknown[]) {

  return new Response(JSON.stringify({
    detail: {
      code: 'DUPLICATE_PROJECT',
      existing_projects: projects,
    },
  }), {
    status: 409,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

test('folder duplicate preserves existing project ID', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([PROJECT])
  );

  await assert.rejects(
    () => registerFolder(selection),
    error => {

      assert.ok(error instanceof DuplicateProjectError);

      assert.deepEqual(error.projects, [PROJECT]);

      return true;
    }
  );
});

test('ZIP duplicate preserves existing project ID', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([PROJECT])
  );

  const archive = selectProjectArchive(
    new File(['archive fixture'], 'Example.zip')
  );

  await assert.rejects(
    () => registerArchive(archive),
    error => {

      assert.ok(error instanceof DuplicateProjectError);

      assert.equal(
        error.projects[0].repository_id,
        PROJECT.repository_id,
      );

      return true;
    }
  );
});

test('multiple legacy duplicates remain separate choices', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([PROJECT, OTHER])
  );

  await assert.rejects(
    () => registerFolder(selection),
    error => {

      assert.ok(error instanceof DuplicateProjectError);

      assert.deepEqual(
        error.projects,
        [PROJECT, OTHER],
      );

      return true;
    }
  );
});

test('invalid duplicate identifier rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([
      {
        ...PROJECT,
        repository_id: '../invalid',
      },
    ])
  );

  await assert.rejects(
    () => registerFolder(selection),
    /Invalid registered project response/
  );
});

test('mismatched duplicate project name rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([
      {
        ...PROJECT,
        name: 'Unrelated project',
      },
    ])
  );

  await assert.rejects(
    () => registerFolder(selection),
    /Invalid duplicate-project response/
  );
});

test('repeated candidate identifier rejected', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    duplicateResponse([PROJECT, PROJECT])
  );

  await assert.rejects(
    () => registerFolder(selection),
    /Invalid duplicate-project response/
  );
});

test('capacity error does not enable project reuse', async t => {

  t.mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({
      detail: 'Project registry is full.',
    }), {
      status: 409,
    })
  );

  await assert.rejects(
    () => registerFolder(selection),
    error => {

      assert.ok(error instanceof Error);

      assert.ok(!(error instanceof DuplicateProjectError));

      assert.match(error.message, /registry is full/);

      return true;
    }
  );
});

test('project merge removes duplicate IDs not distinct snapshots', () => {

  const projects = mergeRegisteredProjects(
    [PROJECT],
    [PROJECT, OTHER],
  );

  assert.equal(projects.length, 2);

  assert.deepEqual(projects, [PROJECT, OTHER]);
});

test('same-name projects receive distinguishable labels', () => {

  assert.equal(
    projectDisplayName(PROJECT, [PROJECT]),
    PROJECT.name,
  );

  const first = projectDisplayName(
    PROJECT,
    [PROJECT, OTHER],
  );

  const second = projectDisplayName(
    OTHER,
    [PROJECT, OTHER],
  );

  assert.notEqual(first, second);

  assert.ok(first.includes(PROJECT.repository_id));

  assert.ok(second.includes(OTHER.repository_id));
});
