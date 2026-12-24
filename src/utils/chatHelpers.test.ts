import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFileCategory,
  formatBytes,
  formatConversationMarkdown,
  formatDuration,
  groupConversationsByDate,
  isApprovalVersionCurrent,
  isDuplicateAttachment,
  sanitizeFilename,
  validateAttachmentFile,
} from './chatHelpers';
import {
  isSafeExternalUrl,
  maskSecretValue,
  redactSensitiveText,
  scanSensitiveText,
} from '../lib/security/sensitiveData';
import { normalizeApiError } from '../lib/api/client';
import { MOCK_UPLOAD_LIMITS } from '../mocks/mockAdapter';
import type { Conversation } from '../types/domain';

test('groupConversationsByDate buckets conversations into Today, Yesterday, Last 7 days, and Older', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const convs: Conversation[] = [
    { id: 'c1', title: 'Today chat', archived: false, updatedAt: '2026-12-23T09:00:00Z', category: 'General', messages: [] },
    { id: 'c2', title: 'Yesterday chat', archived: false, updatedAt: '2026-12-22T15:00:00Z', category: 'General', messages: [] },
    { id: 'c3', title: 'Last week chat', archived: false, updatedAt: '2026-12-19T12:00:00Z', category: 'General', messages: [] },
    { id: 'c4', title: 'Older chat', archived: false, updatedAt: '2026-11-01T12:00:00Z', category: 'General', messages: [] },
  ];

  const grouped = groupConversationsByDate(convs, now);
  assert.deepEqual(
    grouped.map((g) => [g.labelKey, g.items[0].id]),
    [
      ['group.today', 'c1'],
      ['group.yesterday', 'c2'],
      ['group.last7', 'c3'],
      ['group.older', 'c4'],
    ],
  );
});

test('validateAttachmentFile enforces allowed extensions, size limits, and maps contextual workspaces', () => {
  const pdfResult = validateAttachmentFile({ name: 'report.pdf', size: 1024 * 500 }, MOCK_UPLOAD_LIMITS);
  assert.equal(pdfResult.valid, true);
  assert.equal(pdfResult.suggestedWorkspace, 'document');

  const zipResult = validateAttachmentFile({ name: 'my-app.zip', size: 1024 * 1024 * 10 }, MOCK_UPLOAD_LIMITS);
  assert.equal(zipResult.valid, true);
  assert.equal(zipResult.suggestedWorkspace, 'zip-repair');

  const csvResult = validateAttachmentFile({ name: 'housing.csv', size: 4200 }, MOCK_UPLOAD_LIMITS);
  assert.equal(csvResult.valid, true);
  assert.equal(csvResult.suggestedWorkspace, 'ml-workspace');

  const exeResult = validateAttachmentFile({ name: 'malware.exe', size: 2048 }, MOCK_UPLOAD_LIMITS);
  assert.equal(exeResult.valid, false);

  const oversized = validateAttachmentFile({ name: 'huge.pdf', size: MOCK_UPLOAD_LIMITS.maxFileSizeBytes + 1 }, MOCK_UPLOAD_LIMITS);
  assert.equal(oversized.valid, false);

  const emptyFile = validateAttachmentFile({ name: 'blank.pdf', size: 0 }, MOCK_UPLOAD_LIMITS);
  assert.equal(emptyFile.valid, false);
  assert.match(emptyFile.reason || '', /empty/i);

  assert.equal(classifyFileCategory('voice.mp3'), 'audio');
  assert.equal(classifyFileCategory('recording.m4a'), 'audio');
  assert.equal(classifyFileCategory('deck.ppt'), 'document');
  assert.equal(classifyFileCategory('feed.xml'), 'dataset');

  const audioResult = validateAttachmentFile({ name: 'voice.wav', size: 4096 }, MOCK_UPLOAD_LIMITS);
  assert.equal(audioResult.valid, true);
  assert.equal(audioResult.category, 'audio');

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1024 * 1024 * 3.5), '3.5 MB');

  const imgResult = validateAttachmentFile({ name: 'live-photo-2026.jpg', size: 800_000 }, MOCK_UPLOAD_LIMITS);
  assert.equal(imgResult.valid, true);
  assert.equal(imgResult.category, 'image');

  const gifResult = validateAttachmentFile({ name: 'demo.gif', size: 500_000 }, MOCK_UPLOAD_LIMITS);
  assert.equal(gifResult.valid, true);
  assert.equal(gifResult.category, 'image');

  const videoResult = validateAttachmentFile({ name: 'screen-recording.mp4', size: 30 * 1024 * 1024 }, MOCK_UPLOAD_LIMITS);
  assert.equal(videoResult.valid, true);
  assert.equal(videoResult.category, 'video');

  const oversizedVideo = validateAttachmentFile(
    { name: 'huge.mov', size: (MOCK_UPLOAD_LIMITS.maxVideoSizeBytes ?? MOCK_UPLOAD_LIMITS.maxFileSizeBytes) + 1 },
    MOCK_UPLOAD_LIMITS,
  );
  assert.equal(oversizedVideo.valid, false);
  assert.equal(oversizedVideo.category, 'video');

  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(12.4), '0:12');
  assert.equal(formatDuration(75), '1:15');
  assert.equal(formatDuration(Number.NaN), '0:00');
});

test('sanitizeFilename, isDuplicateAttachment, and formatConversationMarkdown behave safely', () => {
  const cleaned = sanitizeFilename('../../etc/passwd:test?.md');
  assert.equal(cleaned.includes('/'), false);
  assert.equal(cleaned.includes('..'), false);
  assert.equal(cleaned.includes(':'), false);
  assert.equal(cleaned.includes('?'), false);
  assert.equal(sanitizeFilename('..\\secret*name|1?.pdf').includes('/'), false);
  assert.equal(sanitizeFilename('..\\secret*name|1?.pdf').includes('\\'), false);
  assert.equal(sanitizeFilename('..\\secret*name|1?.pdf').includes('*'), false);
  assert.equal(sanitizeFilename('   '), 'file');

  const existing = [{ name: 'Report.pdf', sizeBytes: 1200 }];
  assert.equal(isDuplicateAttachment(existing, { name: 'report.pdf', size: 1200 }), true);
  assert.equal(isDuplicateAttachment(existing, { name: 'report.pdf', size: 1201 }), false);
  assert.equal(isDuplicateAttachment(existing, { name: 'other.pdf', size: 1200 }), false);

  const md = formatConversationMarkdown({
    title: 'Sample Chat',
    messages: [
      {
        role: 'user',
        content: 'Analyze this report',
        createdAt: '2026-12-23T10:00:00Z',
        attachments: [{ name: 'report.pdf' }],
      },
      {
        role: 'assistant',
        content: 'Here is a summary.',
        createdAt: '2026-12-23T10:00:05Z',
      },
    ],
  });
  assert.match(md, /^# Sample Chat/);
  assert.match(md, /Mock preview export/i);
  assert.match(md, /\*Attachments:\* report\.pdf/);
  assert.match(md, /### NeuroRepair/);
});

test('sensitive data scanner flags secrets, masks values, and redacts cleanly', () => {
  const sample = 'Here is my key sk-abc123def456ghi789 and otp: 482910';
  const findings = scanSensitiveText(sample);
  assert.equal(findings.some((f) => f.kind === 'api_key'), true);
  assert.equal(findings.some((f) => f.kind === 'otp_pin'), true);

  assert.equal(maskSecretValue('123456'), '••••••');
  assert.equal(maskSecretValue('sk-abcdef123456'), 'sk-••••456');

  const redacted = redactSensitiveText(sample);
  assert.equal(redacted.includes('sk-abc123'), false);
  assert.equal(redacted.includes('[REDACTED]'), true);
});

test('isSafeExternalUrl blocks javascript and data URIs', () => {
  assert.equal(isSafeExternalUrl('https://example.com/docs'), true);
  assert.equal(isSafeExternalUrl('http://localhost:3000'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('approval version check and API error normalization produce plain-language output', () => {
  assert.equal(isApprovalVersionCurrent('pv-1234abcd', 'pv-1234abcd'), true);
  assert.equal(isApprovalVersionCurrent('pv-1234abcd', 'pv-9999ffff'), false);
  assert.equal(isApprovalVersionCurrent(undefined, 'pv-1234abcd'), false);

  const err503 = normalizeApiError(503, 'inference worker down');
  assert.equal(err503.userMessage, 'The AI service is temporarily unavailable. Please try again.');
  assert.equal(err503.retryable, true);

  const err401 = normalizeApiError(401);
  assert.equal(err401.retryable, false);
});
