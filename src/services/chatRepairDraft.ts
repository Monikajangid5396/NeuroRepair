import type { ChatMessage } from '../types/domain';

export interface ChatRepairDraft {
  repositoryId: string;
  repositoryName: string;
  prompt: string;
}

export function buildChatRepairDraft(
  messages: ChatMessage[],
  assistantId: string,
): ChatRepairDraft | null {

  const matching = messages.filter(
    message => message.id === assistantId
  );

  if (matching.length !== 1) return null;

  const assistant = matching[0];

  if (
    assistant.role !== 'assistant' ||
    assistant.chatMode !== 'repository' ||
    assistant.model !== 'Local repository analysis' ||
    assistant.repositoryEvidenceCited !== true ||
    assistant.error ||
    !assistant.content.trim() ||
    !assistant.repositoryId ||
    !/^[0-9a-f]{32}$/.test(assistant.repositoryId) ||
    !assistant.replyToMessageId
  ) {
    return null;
  }

  const users = messages.filter(
    message => message.id === assistant.replyToMessageId
  );

  if (users.length !== 1) return null;

  const user = users[0];

  if (
    user.role !== 'user' ||
    user.chatMode !== 'repository' ||
    user.repositoryId !== assistant.repositoryId ||
    user.attachments?.length ||
    messages.indexOf(user) >= messages.indexOf(assistant)
  ) {
    return null;
  }

  const prompt = user.content.trim();

  if (!prompt || prompt.length > 1000) {
    return null;
  }

  return {
    repositoryId: assistant.repositoryId,
    repositoryName:
      assistant.repositoryName || assistant.repositoryId,
    prompt,
  };
}
