import { parseNumericClaimChecks } from './reasoningAudit';
import type { NumericClaimCheck } from '../types/reasoning';
import { analyzeRepository } from './repositoryApi';
import type { ChatMessage } from '../types/domain';

export const MAX_REPOSITORY_QUESTION_LENGTH = 1000;

export function generalChatHistory(messages: ChatMessage[]) {
  return messages
    .filter(message => message.chatMode !== 'repository')
    .map(message => ({
      role: message.role,
      content: message.content,
    }));
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\`*_[\]{}()<>#+.!|~-]/g, '\\$&');
}

export async function requestRepositoryChat(
  question: string,
  signal: AbortSignal,
  repositoryId?: string,
): Promise<string> {

  const result = await requestRepositoryChatResult(
    question,
    signal,
    repositoryId,
  );

  return result.content;
}

export async function requestRepositoryChatResult(
  question: string,
  signal: AbortSignal,
  repositoryId?: string,
): Promise<{
  content: string;
  hasCitedEvidence: boolean;
  numericClaimChecks?: NumericClaimCheck[];
}> {
  const text = question.trim();

  if (!text || text.length > MAX_REPOSITORY_QUESTION_LENGTH) {
    throw new Error('Repository questions must contain 1–1000 characters.');
  }

  signal.throwIfAborted();

  const result = await analyzeRepository(text, signal, repositoryId);

  signal.throwIfAborted();

  if (
    !result.answer.trim() ||
    !Array.isArray(result.cited_evidence_ids)
  ) {
    throw new Error('Invalid repository analysis response.');
  }

  const ids = new Set<string>();

  for (const item of result.evidence) {
    if (
      !item ||
      typeof item.evidence_id !== 'string' ||
      !/^E[0-9]+$/.test(item.evidence_id) ||
      ids.has(item.evidence_id) ||
      typeof item.relative_path !== 'string' ||
      !item.relative_path ||
      /[\x00-\x1f\x7f]/.test(item.relative_path) ||
      !Number.isInteger(item.start_line) ||
      !Number.isInteger(item.end_line) ||
      item.start_line < 1 ||
      item.end_line < item.start_line
    ) {
      throw new Error('Invalid repository evidence.');
    }

    ids.add(item.evidence_id);
  }

  if (result.cited_evidence_ids.some(id => !ids.has(id))) {
    throw new Error('Repository answer contains unknown evidence references.');
  }

  const cited = new Set(result.cited_evidence_ids);

  const evidence = result.evidence.map(item =>
    `- **${item.evidence_id}** — ${escapeMarkdown(item.relative_path)}, ` +
    `lines ${item.start_line}–${item.end_line}` +
    (cited.has(item.evidence_id) ? ' (cited)' : ' (retrieved, not cited)')
  );

  return {
    content: [
      result.answer.trim(),
      '### Retrieved source evidence',
      evidence.join('\n') || 'No source evidence was returned.',
    ].join('\n\n'),
    hasCitedEvidence: cited.size > 0,
    numericClaimChecks: parseNumericClaimChecks(
      result.numeric_claim_checks,
      cited,
    ),
  };
}
