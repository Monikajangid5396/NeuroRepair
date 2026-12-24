import type { Conversation } from '../types/domain';
import type { UploadLimitsContract, WorkspacePanelKind } from '../lib/api/contracts';

export interface GroupedConversations {
  labelKey: 'group.today' | 'group.yesterday' | 'group.last7' | 'group.older';
  items: Conversation[];
}

export function groupConversationsByDate(conversations: Conversation[], now: Date = new Date()): GroupedConversations[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDayMs = 86_400_000;
  const startOfYesterday = startOfToday - oneDayMs;
  const startOfLast7 = startOfToday - 7 * oneDayMs;

  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const last7: Conversation[] = [];
  const older: Conversation[] = [];

  const sorted = [...conversations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  for (const conv of sorted) {
    const ts = new Date(conv.updatedAt).getTime();
    if (ts >= startOfToday) {
      today.push(conv);
    } else if (ts >= startOfYesterday) {
      yesterday.push(conv);
    } else if (ts >= startOfLast7) {
      last7.push(conv);
    } else {
      older.push(conv);
    }
  }

  const groups: GroupedConversations[] = [];
  if (today.length) groups.push({ labelKey: 'group.today', items: today });
  if (yesterday.length) groups.push({ labelKey: 'group.yesterday', items: yesterday });
  if (last7.length) groups.push({ labelKey: 'group.last7', items: last7 });
  if (older.length) groups.push({ labelKey: 'group.older', items: older });
  return groups;
}

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0 || dot === fileName.length - 1) return '';
  return fileName.slice(dot + 1).toLowerCase();
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface AttachmentValidationResult {
  valid: boolean;
  reason?: string;
  suggestedWorkspace?: WorkspacePanelKind;
  category: 'document' | 'archive' | 'dataset' | 'code' | 'image' | 'video' | 'audio' | 'other';
}

export function classifyFileCategory(fileName: string): AttachmentValidationResult['category'] {
  const ext = getFileExtension(fileName);
  if (['pdf', 'doc', 'docx', 'txt', 'md', 'ppt', 'pptx', 'rtf'].includes(ext)) return 'document';
  if (['zip', 'tar', 'gz'].includes(ext)) return 'archive';
  if (['csv', 'xlsx', 'xls', 'parquet', 'jsonl', 'xml'].includes(ext)) return 'dataset';
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'heic', 'heif', 'bmp'].includes(ext)) return 'image';
  if (['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'ogg'].includes(ext)) return 'audio';
  if (['ts', 'tsx', 'js', 'jsx', 'py', 'java', 'go', 'rs', 'c', 'cpp', 'h', 'sql', 'json', 'yml', 'yaml', 'html', 'css'].includes(ext)) {
    return 'code';
  }
  return 'other';
}

export function validateAttachmentFile(
  file: { name: string; size: number },
  limits: UploadLimitsContract,
): AttachmentValidationResult {
  const ext = getFileExtension(file.name);
  const category = classifyFileCategory(file.name);
  const allowed = limits.allowedExtensions.includes(ext);

  if (!allowed) {
    return {
      valid: false,
      category,
      reason: `Unsupported file type (.${ext || 'unknown'}). Allowed formats are configured by the workspace.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      category,
      reason: `${file.name} appears to be empty (0 bytes) and cannot be analyzed.`,
    };
  }

  const maxBytes =
    category === 'archive'
      ? limits.maxZipSizeBytes
      : category === 'video'
        ? (limits.maxVideoSizeBytes ?? limits.maxFileSizeBytes)
        : limits.maxFileSizeBytes;
  if (file.size > maxBytes) {
    return {
      valid: false,
      category,
      reason: `${file.name} (${formatBytes(file.size)}) exceeds the current upload limit of ${formatBytes(maxBytes)}.`,
    };
  }

  const suggestedWorkspace: WorkspacePanelKind | undefined =
    category === 'archive'
      ? 'zip-repair'
      : category === 'document'
        ? 'document'
        : category === 'dataset'
          ? 'ml-workspace'
          : category === 'code'
            ? 'repository'
            : undefined;

  return { valid: true, category, suggestedWorkspace };
}

export function sanitizeFilename(name: string): string {
  const cleaned = (name || 'file')
    .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .trim();
  return cleaned.slice(0, 120) || 'file';
}

export function isDuplicateAttachment(
  existing: Array<{ name: string; sizeBytes: number }>,
  candidate: { name: string; size: number },
): boolean {
  const normalizedName = candidate.name.trim().toLowerCase();
  return existing.some(
    (item) => item.name.trim().toLowerCase() === normalizedName && item.sizeBytes === candidate.size,
  );
}

export function formatConversationMarkdown(conversation: {
  title: string;
  updatedAt?: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string; createdAt: string; attachments?: Array<{ name: string }> }>;
}): string {
  const lines: string[] = [
    `# ${conversation.title || 'NeuroRepair Conversation'}`,
    '',
    `Exported: ${new Date().toISOString()}`,
    `Mode: Frontend mock preview export`,
    '',
    '---',
    '',
  ];
  for (const msg of conversation.messages) {
    const speaker = msg.role === 'user' ? 'User' : 'NeuroRepair';
    lines.push(`### ${speaker} (${msg.createdAt})`);
    lines.push('');
    lines.push(msg.content);
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push('');
      lines.push(`*Attachments:* ${msg.attachments.map((a) => a.name).join(', ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function isApprovalVersionCurrent(approvedVersion: string | undefined, currentVersion: string): boolean {
  if (!approvedVersion) return false;
  return approvedVersion === currentVersion;
}
