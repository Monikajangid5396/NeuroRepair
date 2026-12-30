import { NumericClaimChecksPanel } from '../../components/shared/NumericClaimChecksPanel';
import { getProjectStorage } from '../../services/projectApi';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Send,
  Square,
  Paperclip,
  X,
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  FileText,
  FolderArchive,
  GitBranch,
  EyeOff,
  ShieldAlert,
  Pencil,
  Upload,
  Image as ImageIcon,
  Video,
  Camera,
  Download,
  Mic,
  ArrowDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { MarkdownContent } from '../../components/chat/MarkdownContent';
import { Button } from '../../components/ui/Primitives';
import { LiveCameraModal } from '../../components/shared/LiveCameraModal';
import { VoiceInputModal } from '../../components/shared/VoiceInputModal';
import { ContextualWorkspacePanel } from '../workspaces/ContextualWorkspacePanel';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { t } from '../../lib/i18n';
import { streamAssistantChat } from '../../services/api';
import { buildChatRepairDraft } from '../../services/chatRepairDraft';
import {
  requestRepositoryChatResult,
  generalChatHistory,
  MAX_REPOSITORY_QUESTION_LENGTH,
} from '../../services/repositoryChat';
import {
  listProjects,
  selectChatSourceFiles,
  selectProjectArchive,
  registerArchive,
  registerFolder,
  DuplicateProjectError,
  projectDisplayName,
  mergeRegisteredProjects,
} from '../../services/projectApi';

import type {
  FolderSelection,
  ArchiveSelection,
} from '../../services/projectApi';
import type { RegisteredProject } from '../../services/projectApi';
import type { AssistantProvider } from '../../services/api';
import { detectMessageLanguage } from '../../lib/languageDetect';
import {
  formatBytes,
  formatConversationMarkdown,
  formatDuration,
  isDuplicateAttachment,
  sanitizeFilename,
  validateAttachmentFile,
} from '../../utils/chatHelpers';
import { redactSensitiveText, scanSensitiveText } from '../../lib/security/sensitiveData';
import { MOCK_UPLOAD_LIMITS } from '../../mocks/mockAdapter';
import type { ChatAttachment, ChatMessage, ChatMode } from '../../types/domain';

function readVideoDuration(objectUrl: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(undefined);
    }, 2500);
    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(video.duration) ? video.duration : undefined;
      cleanup();
      resolve(dur);
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(undefined);
    };
    video.src = objectUrl;
  });
}

export function ChatHomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeConvIdParam = searchParams.get('c') || '';

  const locale = useUiStore((s) => s.locale);
  const languageMode = useUiStore((s) => s.languageMode);
  const setAutoLocale = useUiStore((s) => s.setAutoLocale);
  const responseLanguage = useUiStore((s) => s.responseLanguage);
  const workspacePanel = useUiStore((s) => s.workspacePanel);
  const setWorkspacePanel = useUiStore((s) => s.setWorkspacePanel);
  const temporaryChat = useUiStore((s) => s.temporaryChat);
  const setTemporaryChat = useUiStore((s) => s.setTemporaryChat);

  const conversations = useWorkspaceStore((s) => s.conversations);
  const createConversation = useWorkspaceStore((s) => s.createConversation);
  const appendMessage = useWorkspaceStore((s) => s.appendMessage);
  const updateMessage = useWorkspaceStore((s) => s.updateMessage);

  const [tempMessages, setTempMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [chatMode, setChatMode] = useState<ChatMode>(
    searchParams.has('repository') ? 'repository' : 'general'
  );

  const [repositoryId, setRepositoryId] = useState(
    searchParams.get('repository') || ''
  );

  const [registeredProjects, setRegisteredProjects] =
    useState<RegisteredProject[]>([]);

  const [duplicateProjects, setDuplicateProjects] =
    useState<RegisteredProject[]>([]);

  const [projectListError, setProjectListError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (chatMode !== 'repository') return;

    setProjectListError('');

    listProjects(controller.signal)
      .then(setRegisteredProjects)
      .catch(error => {
        if (!controller.signal.aborted) {
          setProjectListError(
            error instanceof Error
              ? error.message
              : 'Unable to load registered projects.'
          );
        }
      });

    return () => controller.abort();
  }, [chatMode]);
  const [provider, setProvider] =
    useState<AssistantProvider>('local');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);

  const [sourceSelection, setSourceSelection] =
    useState<FolderSelection | null>(null);

  const [archiveSelection, setArchiveSelection] =
    useState<ArchiveSelection | null>(null);

  const zipFileInputRef = useRef<HTMLInputElement>(null);

  const [sourceImportBusy, setSourceImportBusy] = useState(false);
  const sourceImportRef = useRef(false);
  const pythonFileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<ChatAttachment | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const memorySessions = useRef<Map<string, string>>(new Map());
  const temporarySessionKey = useMemo(
    () => crypto.randomUUID(),
    [temporaryChat],
  );
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  const activeConversation = useMemo(
    () => (activeConvIdParam ? conversations.find((c) => c.id === activeConvIdParam) ?? null : null),
    [activeConvIdParam, conversations],
  );

  const messages = temporaryChat ? tempMessages : activeConversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  const workspaceScope = temporaryChat
    ? temporarySessionKey
    : activeConvIdParam;

  const [workspaceSeed, setWorkspaceSeed] = useState<{
    scope: string;
    kind: 'repository' | 'zip-repair';
    prompt: string;
    id: string;
    repositoryId?: string;
    repositoryName?: string;
  } | null>(null);

  const activeWorkspaceSeed =
    workspaceSeed?.scope === workspaceScope &&
    workspaceSeed?.kind === workspacePanel
      ? workspaceSeed
      : null;

  useEffect(() => {
    setWorkspaceSeed(null);
    setDuplicateProjects([]);
  }, [workspaceScope]);

  useEffect(() => {
    if (workspacePanel === 'none') {
      setWorkspaceSeed(null);
    }
  }, [workspacePanel]);

  const openConfiguredWorkspace = (
    kind: 'repository' | 'zip-repair'
  ) => {

    if (
      sourceSelection ||
      archiveSelection ||
      duplicateProjects.length > 0 ||
      sourceImportRef.current
    ) {
      toast.error('Complete the source import first.');
      return;
    }

    const selectedProject =
      chatMode === 'repository' && repositoryId
        ? registeredProjects.find(
            project => project.repository_id === repositoryId
          )
        : undefined;

    if (chatMode === 'repository' && repositoryId) {

      if (!selectedProject) {
        toast.error('Selected project is unavailable. Import it again.');
        return;
      }

      if (kind === 'repository') {
        toast.error('Ask repository analysis questions directly in chat.');
        return;
      }
    }

    if (attachments.length > 0) {
      toast.error(
        'Remove attachments first. File import is not connected.'
      );
      return;
    }

    const latestUser = [...messages].reverse()
      .find((message) =>
        message.role === 'user' &&
        (!selectedProject ||
          message.repositoryId === selectedProject.repository_id)
      );

    const prompt = draft.trim() ||
      (latestUser && !latestUser.attachments?.length
        ? latestUser.content.trim()
        : '');

    const limit = kind === 'repository' ? 1000 : 6000;

    if (prompt.length > limit) {
      toast.error(
        `Shorten the request to ${limit} characters first.`
      );
      return;
    }

    setWorkspaceSeed({
      scope: workspaceScope,
      kind,
      prompt,
      id: crypto.randomUUID(),
      repositoryId: selectedProject?.repository_id,
      repositoryName: selectedProject?.name,
    });

    setWorkspacePanel(kind);
  };


  const openMessageRepair = (assistantId: string) => {

    if (
      isStreaming ||
      sourceSelection ||
      archiveSelection ||
      duplicateProjects.length > 0 ||
      sourceImportRef.current ||
      attachments.length > 0
    ) {
      toast.error(
        'Finish the current operation or remove pending attachments.'
      );
      return;
    }

    const repair = buildChatRepairDraft(
      messages,
      assistantId,
    );

    if (!repair) {
      toast.error('No valid project repair context is available.');
      return;
    }

    const currentProject = registeredProjects.find(
      project => project.repository_id === repair.repositoryId
    );

    setWorkspaceSeed({
      scope: workspaceScope,
      kind: 'zip-repair',
      prompt: repair.prompt,
      id: crypto.randomUUID(),
      repositoryId: repair.repositoryId,
      repositoryName:
        currentProject?.name || repair.repositoryName,
    });

    setChatMode('repository');
    setProvider('local');
    setRepositoryId(repair.repositoryId);
    setWorkspacePanel('zip-repair');
  };

  const sensitiveFindings = useMemo(() => scanSensitiveText(draft), [draft]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [draft]);

  useEffect(() => {
    const el = messagesScrollRef.current;
    if (el && shouldAutoScrollRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isStreaming]);

  const handleThreadScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    shouldAutoScrollRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
  };

  const scrollToBottom = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = true;
    setShowScrollBottom(false);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const handleExportConversation = () => {
    if (!messages.length) return;
    const title = activeConversation?.title || 'NeuroRepair Conversation';
    const md = formatConversationMarkdown({ title, messages });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(title.toLowerCase().replace(/\s+/g, '-'))}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported conversation as Markdown.');
  };

  const handleFiles = async (files: File[], options?: { isLivePhoto?: boolean }) => {
    if (!files.length) return;

    if (duplicateProjects.length > 0) {

      toast.error(
        'Select or dismiss the existing project first.'
      );

      return;
    }

    if (isStreaming || sourceImportRef.current) {
      toast.error('Wait for the current operation to finish.');
      return;
    }

    if (files.some(file =>
      file.name.toLowerCase().endsWith('.zip')
    )) {

      if (files.length !== 1 ||
          attachments.length > 0 ||
          sourceSelection ||
          archiveSelection) {
        toast.error(
          'Select one ZIP without other pending attachments.'
        );
        return;
      }

      try {
        setArchiveSelection(selectProjectArchive(files[0]));
        setAttachMenuOpen(false);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Invalid ZIP.'
        );
      }

      return;
    }

    if (archiveSelection) {
      toast.error('Finish or cancel the pending ZIP import.');
      return;
    }

    if (files.some(file =>
      file.name.toLowerCase().endsWith('.py')
    )) {

      if (attachments.length > 0) {
        toast.error(
          'Remove preview attachments before importing Python source.'
        );
        return;
      }

      try {
        const selection = selectChatSourceFiles(files);
        setSourceSelection(selection);
        setAttachMenuOpen(false);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Invalid Python source selection.'
        );
      }

      return;
    }

    if (sourceSelection) {
      toast.error(
        'Finish or cancel the pending Python source import first.'
      );
      return;
    }

    if (attachments.length + files.length > MOCK_UPLOAD_LIMITS.maxAttachmentsPerMessage) {
      toast.error(`Maximum ${MOCK_UPLOAD_LIMITS.maxAttachmentsPerMessage} files per message in preview mode.`);
      return;
    }

    const accepted: ChatAttachment[] = [];
    for (const file of files) {
      if (isDuplicateAttachment([...attachments, ...accepted], { name: file.name, size: file.size })) {
        toast.info(`${file.name} is already attached.`);
        continue;
      }
      const check = validateAttachmentFile({ name: file.name, size: file.size }, MOCK_UPLOAD_LIMITS);
      if (!check.valid) {
        toast.error(check.reason || `Unsupported file: ${file.name}`);
        continue;
      }
      const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
      const resolvedCategory = file.type.startsWith('audio/') ? 'audio' : check.category;
      const needsPreviewUrl =
        resolvedCategory === 'image' || resolvedCategory === 'video' || resolvedCategory === 'audio' || isPdf;
      const previewUrl = needsPreviewUrl ? URL.createObjectURL(file) : undefined;
      const durationSec = resolvedCategory === 'video' && previewUrl ? await readVideoDuration(previewUrl) : undefined;
      const preview =
        !isPdf && (resolvedCategory === 'code' || resolvedCategory === 'document')
          ? await file.text().catch(() => '').then((tx) => tx.slice(0, 600))
          : '';
      accepted.push({
        name: file.name,
        sizeBytes: file.size,
        contentPreview: preview,
        category: resolvedCategory,
        mimeType: file.type || undefined,
        previewUrl,
        isLivePhoto: options?.isLivePhoto || file.name.toLowerCase().startsWith('live-photo-'),
        durationSec,
      });
    }
    if (accepted.length) {
      setAttachments((prev) => [...prev, ...accepted]);
      toast.success(
        accepted.length === 1
          ? `Attached ${accepted[0].name} (client-side preview only)`
          : `Attached ${accepted.length} files (client-side preview only)`,
      );
    }
  };

  const useImportedProject = (
    project: RegisteredProject,
    reused: boolean,
  ) => {

    setRegisteredProjects(previous =>
      mergeRegisteredProjects(previous, [project])
    );

    setRepositoryId(project.repository_id);
    setChatMode('repository');
    setProvider('local');
    setWorkspacePanel('none');

    setSourceSelection(null);
    setArchiveSelection(null);
    setDuplicateProjects([]);

    toast.success(
      reused
        ? 'Existing project selected.'
        : 'Project imported. Ask a question in Repository Chat.'
    );
  };

  const importChatSources = async () => {

    if ((!sourceSelection && !archiveSelection) || isStreaming ||
        sourceImportRef.current || attachments.length > 0) {
      return;
    }

    sourceImportRef.current = true;
    setSourceImportBusy(true);

    try {

      const storageMode = await getProjectStorage();

      if (
        storageMode === 'persistent' &&
        !window.confirm(
          'Persistent project storage is enabled. ' +
          'Imported Python source will remain on local disk ' +
          'after server restart and is not encrypted. ' +
          'Continue importing these files?'
        )
      ) {
        return;
      }

      const project = archiveSelection
        ? await registerArchive(archiveSelection)
        : await registerFolder(sourceSelection!);

      useImportedProject(project, false);

    } catch (error) {

      if (error instanceof DuplicateProjectError) {

        setDuplicateProjects(error.projects);
        setSourceSelection(null);
        setArchiveSelection(null);

      } else {

        toast.error(
          error instanceof Error
            ? error.message
            : 'Local source import failed.'
        );
      }

    } finally {

      sourceImportRef.current = false;
      setSourceImportBusy(false);
    }
  };

  const removeAttachment = (att: ChatAttachment) => {
    if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
    setAttachments((prev) => prev.filter((x) => !(x.name === att.name && x.previewUrl === att.previewUrl)));
  };

  const handleSend = async (
    overrideText?: string,
    overrideMode?: ChatMode,
    overrideRepositoryId?: string,
  ) => {
    if (
      sourceSelection ||
      archiveSelection ||
      duplicateProjects.length > 0 ||
      sourceImportRef.current
    ) {
      toast.error(
        'Confirm or cancel the Python source import first.'
      );
      return;
    }

    const text = (overrideText ?? draft).trim();
    if ((!text && attachments.length === 0) || isStreaming) return;

    const requestMode = overrideMode ?? chatMode;

    const requestRepositoryId = requestMode === 'repository'
      ? (overrideMode !== undefined
          ? overrideRepositoryId || ''
          : repositoryId)
      : '';

    const requestRepositoryName = requestRepositoryId
      ? registeredProjects.find(
          project => project.repository_id === requestRepositoryId
        )?.name || requestRepositoryId
      : undefined;

    if (requestRepositoryId &&
        !/^[0-9a-f]{32}$/.test(requestRepositoryId)) {
      toast.error('Invalid registered project. Select it again.');
      return;
    }
    const requestProvider = requestMode === 'repository' ? 'local' : provider;

    if (requestMode === 'repository') {
      if (!text || text.length > MAX_REPOSITORY_QUESTION_LENGTH) {
        toast.error('Repository questions must contain 1–1000 characters.');
        return;
      }
    }

    if (requestProvider === 'cloud') {

      if (attachments.length > 0) {
        toast.error('Remove attachments before using cloud AI.');
        return;
      }

      if (!text) {
        toast.error('Please enter a text prompt.');
        return;
      }

      if (scanSensitiveText(text).length > 0) {
        toast.error('Remove sensitive information before using cloud AI.');
        return;
      }

      if (!window.confirm(
        'Send this current prompt to the external Groq AI service? ' +
        'Previous conversation history and attachments will not be sent.'
      )) {
        return;
      }
    }

    if (attachments.length > 0) {
      toast.error(
        'Attachments are preview-only. Remove them or paste the relevant code as text.'
      );
      return;
    }

    setChatMode(requestMode);

    if (requestMode === 'repository') {
      setRepositoryId(requestRepositoryId);
      if (requestRepositoryId) setWorkspacePanel('none');
    }

    if (requestMode === 'repository') {
      setProvider('local');
    }

    const promptToSend = text;
    const sentAttachments = [...attachments];

    const userMsg: ChatMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: 'user',
      chatMode: requestMode,
      repositoryId: requestRepositoryId || undefined,
      repositoryName: requestRepositoryName,
      content: promptToSend,
      createdAt: new Date().toISOString(),
      attachments: sentAttachments.length ? sentAttachments : undefined,
    };

    const assistantId = `a-${crypto.randomUUID()}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      replyToMessageId: userMsg.id,
      chatMode: requestMode,
      repositoryId: requestRepositoryId || undefined,
      repositoryName: requestRepositoryName,
      content: '',
      createdAt: new Date().toISOString(),
      model: requestMode === 'repository'
        ? 'Local repository analysis'
        : requestProvider === 'cloud'
        ? 'Groq Cloud AI'
        : 'qwen2.5:7b-instruct-q4_K_M',
    };

    let targetConvId = activeConversation?.id ?? '';
    if (temporaryChat) {
      setTempMessages((prev) => [...prev, userMsg, placeholderMsg]);
    } else {
      if (!targetConvId) {
        targetConvId = createConversation(
          promptToSend.slice(0, 48) + (promptToSend.length > 48 ? '...' : ''),
          requestMode === 'repository' ? 'Engineering' : 'General',
        );
        navigate(`/?c=${encodeURIComponent(targetConvId)}`, { replace: true });
      }
      appendMessage(targetConvId, userMsg);
      appendMessage(targetConvId, placeholderMsg);
    }

    setDraft('');
    setAttachments([]);
    setIsStreaming(true);
    setStreamStatus(
      requestMode === 'repository'
        ? (requestRepositoryId
          ? 'Analyzing selected project...'
          : 'Analyzing configured repository...')
        : 'Connecting...'
    );

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';

    const detectedLang =
      responseLanguage === 'auto'
        ? detectMessageLanguage(promptToSend, locale)
        : responseLanguage;
    if (languageMode === 'auto' && detectedLang !== locale) {
      setAutoLocale(detectedLang);
    }

const sessionKey = temporaryChat
  ? temporarySessionKey
  : targetConvId;

try {
  const appendChunk = (chunk: string) => {
    accumulated += chunk;

    if (temporaryChat) {
      setTempMessages(prev =>
        prev.map(m =>
          m.id === assistantId ? { ...m, content: accumulated } : m
        )
      );
    } else {
      updateMessage(targetConvId, assistantId, {
        content: accumulated,
      });
    }
  };

  if (requestMode === 'repository') {

    const answer = await requestRepositoryChatResult(
      promptToSend,
      controller.signal,
      requestRepositoryId || undefined,
    );

    controller.signal.throwIfAborted();

    accumulated = answer.content;

    const completedMessage = {
      content: accumulated,
      repositoryEvidenceCited: answer.hasCitedEvidence,
      numericClaimChecks: answer.numericClaimChecks,
    };

    if (temporaryChat) {

      setTempMessages(previous =>
        previous.map(message =>
          message.id === assistantId
            ? { ...message, ...completedMessage }
            : message
        )
      );

    } else {

      updateMessage(
        targetConvId,
        assistantId,
        completedMessage,
      );
    }

  } else {

    const previousMessages = generalChatHistory(
      messages.filter(m => m.id !== assistantId)
    );

    await streamAssistantChat({
      provider: requestProvider,
      cloudConsent: requestProvider === 'cloud',
      messages: [
        ...previousMessages,
        { role: 'user', content: promptToSend },
      ],
      contextText: '',
      conversationId: requestProvider === 'local'
        ? memorySessions.current.get(sessionKey)
        : undefined,
      temporary: temporaryChat,
      onSession: requestProvider === 'local'
        ? id => memorySessions.current.set(sessionKey, id)
        : undefined,
      signal: controller.signal,
      onDelta: appendChunk,
    });
  }
    } catch (err) {
      if (
        (err as { code?: string })?.code
          === 'CONVERSATION_EXPIRED'
      ) {
        memorySessions.current.delete(sessionKey);
        toast.error('Conversation expired. Please retry.');
      }

      const cancelled = (err as { name?: string })?.name === 'AbortError';
      const nextContent = cancelled
        ? accumulated || (locale === 'hi' ? 'प्रतिक्रिया रोक दी गई।' : 'Generation stopped.')
        : accumulated;
      const errMsg = cancelled
        ? undefined
        : (
            requestMode === 'repository' ||
            requestProvider === 'cloud'
          ) && err instanceof Error
          ? err.message
          : t(locale, 'error.generic');
      if (temporaryChat) {
        setTempMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: nextContent, error: errMsg } : m)),
        );
      } else {
        updateMessage(targetConvId, assistantId, { content: nextContent, error: errMsg });
      }
    } finally {
      setIsStreaming(false);
      setStreamStatus('');
      abortRef.current = null;
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRegenerate = (assistantId: string) => {
    if (isStreaming) return;
    const index = messages.findIndex(m => m.id === assistantId);
    if (index < 0) return;

    const lastUser = messages.slice(0, index)
      .reverse().find(m => m.role === 'user');

    if (lastUser) {
      void handleSend(
        lastUser.content,
        lastUser.chatMode ?? 'general',
        lastUser.repositoryId
      );
    }
  };

  const suggestions = [
    { key: 'ask', label: t(locale, 'home.suggestion.ask'), prompt: t(locale, 'home.suggestion.askPrompt') },
    { key: 'analyze', label: t(locale, 'home.suggestion.analyze'), prompt: t(locale, 'home.suggestion.analyzePrompt') },
    { key: 'fix', label: t(locale, 'home.suggestion.fix'), prompt: t(locale, 'home.suggestion.fixPrompt') },
    { key: 'build', label: t(locale, 'home.suggestion.build'), prompt: t(locale, 'home.suggestion.buildPrompt') },
  ];

  const composer = (
    <div className="w-full max-w-[760px] mx-auto space-y-2.5">
      {/* Sensitive Information Warning */}
      {sensitiveFindings.length > 0 && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--nr-warning)]/40 bg-[var(--nr-warning-subtle)] px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-start gap-2 text-[var(--nr-fg)]">
            <ShieldAlert className="w-4 h-4 text-[var(--nr-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-medium">{t(locale, 'privacy.sensitiveTitle')}</div>
              <div className="text-[var(--nr-fg-secondary)]">
                {sensitiveFindings.map((f) => `${f.label} (${f.maskedSample})`).join(' · ')}
              </div>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDraft((d) => redactSensitiveText(d));
              toast.success('Sensitive values masked.');
            }}
          >
            {t(locale, 'privacy.redact')}
          </Button>
        </div>
      )}

      {duplicateProjects.length > 0 && (
        <section
          aria-label="Select an identical project"
          className="rounded-xl border border-amber-500/50 p-4 space-y-3"
        >
          <p className="text-sm font-semibold">
            Identical project already registered
          </p>
          <p className="text-xs text-[var(--nr-fg-muted)]">
            Choose the exact existing snapshot. No duplicate was created.
          </p>

          {duplicateProjects.map(project => (
            <div
              key={project.repository_id}
              className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2"
            >
              <p className="text-sm">{project.name}</p>

              <p className="text-xs font-mono break-all">
                {project.repository_id}
              </p>

              <button
                type="button"
                disabled={isStreaming || sourceImportBusy}
                onClick={() => useImportedProject(project, true)}
                className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white disabled:opacity-50"
              >
                Use existing project
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setDuplicateProjects([])}
            className="text-xs underline"
          >
            Cancel
          </button>
        </section>
      )}

      {archiveSelection && (
        <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-3">

          <p className="font-medium text-sm">
            ZIP project: {archiveSelection.file.name}
          </p>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            {archiveSelection.file.size} compressed bytes.
            Confirm upload of the entire archive to the local server.
            Only eligible Python files are registered.
            Review for secrets first. No cloud transfer or execution.
          </p>

          <div className="flex gap-2">

            <button
              type="button"
              disabled={sourceImportBusy || isStreaming}
              onClick={() => void importChatSources()}
              className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white disabled:opacity-50"
            >
              {sourceImportBusy
                ? 'Importing...'
                : 'Import ZIP and use in chat'}
            </button>

            <button
              type="button"
              disabled={sourceImportBusy}
              onClick={() => setArchiveSelection(null)}
              className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
            >
              Cancel
            </button>
          </div>

        </section>
      )}

      {sourceSelection && (
        <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-3">

          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4"/>
            <p className="font-medium text-sm">
              Python source attachments
            </p>
          </div>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            {sourceSelection.files.length} files ·
            {' '}{sourceSelection.sourceBytes} bytes
          </p>

          <ul className="space-y-1 text-xs font-mono max-h-40 overflow-auto">
            {sourceSelection.files.map(item => (
              <li key={item.relativePath}>
                {item.relativePath}
              </li>
            ))}
          </ul>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            Files will be imported in full into an isolated local
            project snapshot. No cloud transfer or source execution.
            Review files for embedded secrets before confirming.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sourceImportBusy || isStreaming}
              onClick={() => void importChatSources()}
              className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white disabled:opacity-50"
            >
              {sourceImportBusy
                ? 'Importing...'
                : 'Import and use in chat'}
            </button>

            <button
              type="button"
              disabled={sourceImportBusy}
              onClick={() => setSourceSelection(null)}
              className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
            >
              Cancel
            </button>
          </div>

        </section>
      )}

      {/* Attachments preview strip */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att, idx) => {
            const isImage = att.category === 'image';
            const isVideo = att.category === 'video';
            const isPdf = att.name.toLowerCase().endsWith('.pdf') || att.mimeType === 'application/pdf';
            const canPreview = Boolean(att.previewUrl && (isImage || isVideo || isPdf));

            if (isImage && att.previewUrl) {
              return (
                <div
                  key={`${att.name}-${idx}`}
                  className="relative group rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] overflow-hidden w-20 h-20 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(att)}
                    aria-label={`${t(locale, 'attach.preview')} ${att.name}`}
                    className="w-full h-full block cursor-pointer"
                  >
                    <img src={att.previewUrl} alt={att.name} className="w-full h-full object-cover" />
                  </button>
                  {att.isLivePhoto && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-medium text-white uppercase tracking-wide">
                      {t(locale, 'attach.liveBadge')}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() => removeAttachment(att)}
                    className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-[var(--nr-danger)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            }

            if (isVideo && att.previewUrl) {
              return (
                <div
                  key={`${att.name}-${idx}`}
                  className="relative group rounded-xl border border-[var(--nr-border)] bg-black overflow-hidden w-28 h-20 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(att)}
                    aria-label={`${t(locale, 'attach.preview')} ${att.name}`}
                    className="w-full h-full block cursor-pointer"
                  >
                    <video src={att.previewUrl} muted playsInline className="w-full h-full object-cover opacity-85" />
                    <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white tabular-nums">
                      <Video className="w-2.5 h-2.5" />
                      {att.durationSec ? formatDuration(att.durationSec) : 'Video'}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() => removeAttachment(att)}
                    className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-[var(--nr-danger)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={`${att.name}-${idx}`}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] px-3 py-1.5 text-xs text-[var(--nr-fg-secondary)]"
              >
                {isPdf ? (
                  <FileText className="w-3.5 h-3.5 text-[var(--nr-accent)] shrink-0" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] shrink-0" />
                )}
                {canPreview ? (
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(att)}
                    className="truncate max-w-[160px] hover:text-[var(--nr-fg)] underline decoration-dotted cursor-pointer"
                  >
                    {att.name}
                  </button>
                ) : (
                  <span className="truncate max-w-[160px]">{att.name}</span>
                )}
                <span className="text-[11px] text-[var(--nr-fg-muted)] tabular-nums">{formatBytes(att.sizeBytes)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() => removeAttachment(att)}
                  className="text-[var(--nr-fg-muted)] hover:text-[var(--nr-danger)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 px-1">
        <label
          htmlFor="nr-ai-provider"
          className="text-xs font-medium text-[var(--nr-fg-secondary)]"
        >
          Chat mode / AI provider
        </label>

        <select
          id="nr-ai-provider"
          value={chatMode === 'repository' ? 'repository' : provider}
          disabled={isStreaming}
          onChange={(event) => {
            const value = event.target.value;
            setWorkspacePanel('none');
            setChatMode(value === 'repository' ? 'repository' : 'general');
            setProvider(value === 'cloud' ? 'cloud' : 'local');
          }}
          className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] px-3 py-2 text-xs text-[var(--nr-fg)]"
        >
          <option value="local">
            Local AI - Qwen
          </option>
          <option value="cloud">
            Cloud AI - Groq
          </option>
          <option value="repository">
            Repository Chat - Local
          </option>
        </select>

        <span className="text-xs text-[var(--nr-fg-muted)]">
          {chatMode === 'repository'
            ? 'Local repository analysis. Each question is independent. Local chat history may be saved.'
            : provider === 'local'
            ? 'Local model with conversation memory'
            : 'Current prompt only - external service, consent required'}
        </span>
      </div>

      {chatMode === 'repository' && (
        <div className="space-y-2 px-1">
          <label className="block text-xs font-medium">
            Source repository
          </label>

          <select
            aria-label="Source repository"
            value={repositoryId}
            disabled={isStreaming}
            onChange={event => {
              setRepositoryId(event.target.value);
              setWorkspacePanel('none');
            }}
            className="w-full rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] px-3 py-2 text-sm"
          >
            <option value="">
              Server-configured repository
            </option>

            {repositoryId &&
             !registeredProjects.some(
               project => project.repository_id === repositoryId
             ) && (
              <option value={repositoryId}>
                Selected project — session may have expired
              </option>
            )}

            {registeredProjects.map(project => (
              <option
                key={project.repository_id}
                value={project.repository_id}
              >
                {projectDisplayName(project, registeredProjects)} — {project.file_count} Python files
              </option>
            ))}
          </select>

          {projectListError && (
            <p role="alert" className="text-xs text-red-500">
              {projectListError}
            </p>
          )}

          {repositoryId && (
            <p className="text-xs text-[var(--nr-fg-muted)]">
              Imported project: local analysis and static repair proposals.
              No automatic fallback or source execution.
            </p>
          )}

          <button
            type="button"
            disabled={isStreaming}
            onClick={() => navigate('/repositories')}
            className="text-xs text-blue-500"
          >
            Import another project
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 px-1">
        <button
          type="button"
          disabled={isStreaming || (chatMode === 'repository' && Boolean(repositoryId))}
          onClick={() => openConfiguredWorkspace('repository')}
          className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs disabled:opacity-50"
        >
          Analyze repository
        </button>

        <button
          type="button"
          disabled={isStreaming}
          onClick={() => openConfiguredWorkspace('zip-repair')}
          className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs disabled:opacity-50"
        >
          Repair bug
        </button>

        <p className="w-full text-[11px] text-[var(--nr-fg-muted)]">
          {chatMode === 'repository' && repositoryId
            ? 'Repair uses the selected imported project and your draft. Review before submitting.'
            : 'Opens the configured repository using your draft or latest text message. Review before submitting.'}
        </p>
      </div>

      {/* Main Composer Surface */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="rounded-2xl border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] p-2.5 focus-within:border-[var(--nr-accent)] transition-colors shadow-[0_4px_24px_-12px_rgba(0,0,0,0.12)] dark:shadow-none"
      >
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          rows={hasMessages ? 1 : 2}
          placeholder={
            chatMode === 'repository'
              ? 'Ask about the selected Python repository...'
              : t(locale, 'home.placeholder')
          }
          aria-label="Message input"
          className="w-full resize-none bg-transparent px-2.5 py-1.5 text-[15px] leading-relaxed text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)] focus:outline-none max-h-[180px]"
        />

        <div className="flex items-center justify-between gap-2 pt-1.5 px-1">
          <div ref={attachMenuRef} className="relative flex items-center gap-1.5">
            <input
              ref={zipFileInputRef}
              type="file"
              accept=".zip"
              disabled={sourceImportBusy || isStreaming}
              className="hidden"
              onChange={event => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                void handleFiles(files);
              }}
            />

            <input
              ref={pythonFileInputRef}
              type="file"
              accept=".py"
              multiple
              disabled={sourceImportBusy || isStreaming}
              className="hidden"
              onChange={event => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                void handleFiles(files);
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                void handleFiles(list);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                void handleFiles(list);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                void handleFiles(list);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                void handleFiles(list);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setAttachMenuOpen((v) => !v)}
              aria-label={t(locale, 'home.attach')}
              aria-expanded={attachMenuOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer min-h-[34px]"
            >
              <Paperclip className="w-4 h-4" />
              <span className="hidden sm:inline">{t(locale, 'home.attachLabel')}</span>
            </button>
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              aria-label="Voice input"
              title="Voice input"
              className="inline-flex items-center justify-center p-2 rounded-lg text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer min-h-[34px] min-w-[34px]"
            >
              <Mic className="w-4 h-4" />
            </button>

            {temporaryChat && (
              <button
                type="button"
                onClick={() => setTemporaryChat(false)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[var(--nr-warning)] bg-[var(--nr-warning-subtle)] cursor-pointer"
                title={t(locale, 'home.tempChatHint')}
              >
                <EyeOff className="w-3 h-3" />
                <span>{t(locale, 'home.tempChat')}</span>
              </button>
            )}

            {attachMenuOpen && (
              <div
                className={`absolute left-0 w-72 rounded-xl nr-panel-elevated py-1.5 text-xs z-40 ${
                  hasMessages ? 'bottom-11' : 'top-11'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    imageInputRef.current?.click();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[var(--nr-accent)]" />
                    <span>{t(locale, 'attach.image')}</span>
                  </span>
                  <span className="text-[10px] text-[var(--nr-fg-muted)]">{t(locale, 'attach.imageHint')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    videoInputRef.current?.click();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Video className="w-3.5 h-3.5 text-[var(--nr-accent)]" />
                    <span>{t(locale, 'attach.video')}</span>
                  </span>
                  <span className="text-[10px] text-[var(--nr-fg-muted)]">{t(locale, 'attach.videoHint')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    pdfInputRef.current?.click();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="w-3.5 h-3.5 text-[var(--nr-accent)]" />
                    <span>{t(locale, 'attach.pdf')}</span>
                  </span>
                  <span className="text-[10px] text-[var(--nr-fg-muted)]">{t(locale, 'attach.pdfHint')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    setCameraOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Camera className="w-3.5 h-3.5 text-[var(--nr-accent)]" />
                    <span>{t(locale, 'attach.livePhoto')}</span>
                  </span>
                  <span className="text-[10px] text-[var(--nr-fg-muted)]">{t(locale, 'attach.livePhotoHint')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t(locale, 'attach.otherFile')}</span>
                </button>
                <button
                  type="button"
                  disabled={sourceImportBusy || isStreaming}
                  onClick={() => {
                    setAttachMenuOpen(false);
                    pythonFileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[var(--nr-surface-hover)]"
                >
                  <FileText className="w-4 h-4"/>
                  Python source files (local analysis)
                </button>
                <button
                  type="button"
                  disabled={sourceImportBusy || isStreaming}
                  onClick={() => {
                    setAttachMenuOpen(false);
                    zipFileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[var(--nr-surface-hover)]"
                >
                  <FolderArchive className="w-4 h-4"/>
                  ZIP project (local analysis)
                </button>
                <div className="my-1 border-t border-[var(--nr-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    openConfiguredWorkspace('zip-repair');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                  <span>{locale === 'hi' ? 'स्थानीय रिपेयर खोलें' : 'Open local project repair'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    setWorkspacePanel('document');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{locale === 'hi' ? 'नमूना PDF दस्तावेज़ खोलें' : 'Try sample PDF document'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    openConfiguredWorkspace('repository');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>{locale === 'hi' ? 'रिपॉज़िटरी एक्सप्लोरर खोलें' : 'Analyze configured repository'}</span>
                </button>
                <div className="my-1 border-t border-[var(--nr-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setTemporaryChat(!temporaryChat);
                    setTempMessages([]);
                    setAttachMenuOpen(false);
                    toast.info(!temporaryChat ? t(locale, 'home.tempChatHint') : 'Temporary chat disabled.');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>{t(locale, 'home.tempChat')}</span>
                  </span>
                  <span className="text-[11px] text-[var(--nr-fg-muted)]">{temporaryChat ? 'On' : 'Off'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isStreaming ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => abortRef.current?.abort()}
                aria-label={t(locale, 'home.stop')}
              >
                <Square className="w-3.5 h-3.5" />
                <span>{t(locale, 'home.stop')}</span>
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={
                  sourceImportBusy ||
                  Boolean(sourceSelection) || Boolean(archiveSelection) ||
                  (!draft.trim() && attachments.length === 0)
                }
                aria-label={t(locale, 'home.send')}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t(locale, 'home.send')}</span>
              </Button>
            )}
          </div>
        </div>
      </form>

      <p className="text-center text-[11px] text-[var(--nr-fg-muted)] px-2">
        {t(locale, 'home.mockNotice')}
      </p>
    </div>
  );

  return (
    <div
      className="flex-1 min-h-0 flex h-[calc(100vh-3.5rem)] relative overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFiles(Array.from(e.dataTransfer.files));
      }}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-[var(--nr-bg)]/80 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-2xl border-2 border-dashed border-[var(--nr-accent)] bg-[var(--nr-surface)] px-10 py-8 text-center space-y-2">
            <Upload className="w-7 h-7 text-[var(--nr-accent)] mx-auto" />
            <div className="text-sm font-semibold text-[var(--nr-fg)]">Drop files to analyze</div>
            <div className="text-xs text-[var(--nr-fg-muted)]">Image, Video, PDF, CSV, code, or project ZIP</div>
          </div>
        </div>
      )}

      {/* Main Conversational Pane */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {!hasMessages ? (
          /* Minimal Level 1 Home */
          <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8">
            <div className="w-full max-w-[760px] space-y-6">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-center text-[var(--nr-fg)] font-display [text-wrap:balance]">
                {t(locale, 'home.heading')}
              </h2>

              {composer}

              {/* At most 4 optional suggestion prompts */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {suggestions.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => void handleSend(s.prompt)}
                    className="px-4 py-2 rounded-full border border-[var(--nr-border)] bg-[var(--nr-surface)] hover:border-[var(--nr-border-strong)] hover:bg-[var(--nr-surface-hover)] text-[13px] text-[var(--nr-fg-secondary)] hover:text-[var(--nr-fg)] transition-colors cursor-pointer min-h-[38px]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Conversation Thread */
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              ref={messagesScrollRef}
              onScroll={handleThreadScroll}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
            >
              <div className="max-w-[760px] mx-auto mb-4 flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleExportConversation}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{t(locale, 'action.export')} .md</span>
                </button>
              </div>
              <div className="max-w-[760px] mx-auto space-y-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`group flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {msg.role === 'user' ? (
                      editingMsgId === msg.id ? (
                        <form
                          className="w-full max-w-[85%] space-y-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const trimmed = editingText.trim();
                            setEditingMsgId(null);
                            if (trimmed) void handleSend(
                              trimmed,
                              msg.chatMode ?? 'general',
                              msg.repositoryId
                            );
                          }}
                        >
                          <textarea
                            autoFocus
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={2}
                            className="w-full rounded-xl border border-[var(--nr-accent)] bg-[var(--nr-surface)] px-3.5 py-2.5 text-sm text-[var(--nr-fg)]"
                          />
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setEditingMsgId(null)}>
                              {t(locale, 'action.cancel')}
                            </Button>
                            <Button type="submit" variant="primary" size="sm">
                              {t(locale, 'home.send')}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="rounded-2xl px-4 py-2.5 max-w-[88%] sm:max-w-[80%] bg-[var(--nr-surface-hover)] text-[15px] leading-relaxed text-[var(--nr-fg)] border border-[var(--nr-border)]">
                            <p dir="auto" className="whitespace-pre-wrap break-words">{msg.content}</p>
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-2.5 pt-2.5 border-t border-[var(--nr-border)] space-y-2">
                                {msg.attachments.map((att, idx) => {
                                  const isImage = att.category === 'image';
                                  const isVideo = att.category === 'video';
                                  const isPdf = att.name.toLowerCase().endsWith('.pdf') || att.mimeType === 'application/pdf';

                                  if (isImage && att.previewUrl) {
                                    return (
                                      <div key={`${att.name}-${idx}`} className="relative inline-block">
                                        <button
                                          type="button"
                                          onClick={() => setPreviewAttachment(att)}
                                          className="block rounded-xl overflow-hidden border border-[var(--nr-border)] cursor-pointer"
                                        >
                                          <img
                                            src={att.previewUrl}
                                            alt={att.name}
                                            className="max-h-52 max-w-[260px] object-cover"
                                          />
                                        </button>
                                        {att.isLivePhoto && (
                                          <span className="absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                            {t(locale, 'attach.liveBadge')}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  }

                                  if (isVideo && att.previewUrl) {
                                    return (
                                      <div
                                        key={`${att.name}-${idx}`}
                                        className="rounded-xl overflow-hidden border border-[var(--nr-border)] bg-black max-w-[300px]"
                                      >
                                        <video
                                          src={att.previewUrl}
                                          controls
                                          playsInline
                                          className="w-full max-h-52"
                                        />
                                        <div className="px-2.5 py-1 bg-[var(--nr-surface)] text-[11px] text-[var(--nr-fg-muted)] flex items-center justify-between gap-2">
                                          <span className="truncate">{att.name}</span>
                                          <span className="tabular-nums shrink-0">
                                            {att.durationSec ? formatDuration(att.durationSec) : formatBytes(att.sizeBytes)}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  }

                                  if (att.category === 'audio' && att.previewUrl) {
                                    return (
                                      <div
                                        key={`${att.name}-${idx}`}
                                        className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-2 max-w-[300px] space-y-1.5"
                                      >
                                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--nr-fg-secondary)]">
                                          <span className="inline-flex items-center gap-1.5 min-w-0">
                                            <Mic className="w-3 h-3 text-[var(--nr-accent)] shrink-0" />
                                            <span className="truncate">{att.name}</span>
                                          </span>
                                          <span className="text-[10px] text-[var(--nr-fg-muted)] tabular-nums shrink-0">
                                            {formatBytes(att.sizeBytes)}
                                          </span>
                                        </div>
                                        <audio src={att.previewUrl} controls className="w-full h-8" aria-label={`Play ${att.name}`} />
                                      </div>
                                    );
                                  }

                                  return (
                                    <div
                                      key={`${att.name}-${idx}`}
                                      className="inline-flex items-center gap-2 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] px-2.5 py-1 text-xs text-[var(--nr-fg-secondary)] mr-1.5"
                                    >
                                      {isPdf ? (
                                        <FileText className="w-3.5 h-3.5 text-[var(--nr-accent)] shrink-0" />
                                      ) : isVideo ? (
                                        <Video className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] shrink-0" />
                                      ) : isImage ? (
                                        <ImageIcon className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] shrink-0" />
                                      ) : (
                                        <Paperclip className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] shrink-0" />
                                      )}
                                      {isPdf && att.previewUrl ? (
                                        <button
                                          type="button"
                                          onClick={() => setPreviewAttachment(att)}
                                          className="truncate max-w-[180px] underline decoration-dotted hover:text-[var(--nr-fg)] cursor-pointer"
                                        >
                                          {att.name}
                                        </button>
                                      ) : (
                                        <span className="truncate max-w-[180px]">{att.name}</span>
                                      )}
                                      <span className="text-[10px] text-[var(--nr-fg-muted)] tabular-nums">
                                        {formatBytes(att.sizeBytes)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              aria-label={t(locale, 'action.copy')}
                              onClick={() => void handleCopy(msg.id, msg.content)}
                              className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              aria-label={t(locale, 'action.edit')}
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )
                    ) : (
                      <div className="w-full space-y-1.5">
                        {msg.chatMode === 'repository' && (
                          <div className="text-xs text-[var(--nr-fg-muted)]">
                            Repository Chat · Local analysis
                            {msg.repositoryName
                              ? ` · ${msg.repositoryName}`
                              : ' · Configured repository'}
                          </div>
                        )}
                        {msg.content ? (
                          <div dir="auto">
                            <MarkdownContent content={msg.content} />
                          </div>
                        ) : !msg.error ? (
                          <div className="text-xs text-[var(--nr-fg-muted)]">
                            {streamStatus || 'Preparing response...'}
                          </div>
                        ) : null}

                        {msg.chatMode === 'repository' &&
                         !msg.error && (
                          <NumericClaimChecksPanel
                            checks={msg.numericClaimChecks}
                          />
                        )}

                        {msg.error && (
                          <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-[var(--nr-danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--nr-danger)]">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p>{msg.error}</p>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg.id)}
                                className="underline font-medium cursor-pointer"
                              >
                                {t(locale, 'action.retry')}
                              </button>
                            </div>
                          </div>
                        )}

                        {!isStreaming &&
                         buildChatRepairDraft(messages, msg.id) && (
                          <div className="space-y-1 py-2">
                            <button
                              type="button"
                              onClick={() => openMessageRepair(msg.id)}
                              className="rounded-lg border border-blue-500/40 px-3 py-2 text-xs font-medium text-blue-500 hover:bg-blue-500/10"
                            >
                              Investigate and repair
                            </button>
                            <p className="text-[11px] text-[var(--nr-fg-muted)]">
                              Uses this answer's original project and question.
                              Review the report before localization.
                            </p>
                          </div>
                        )}

                        {msg.content && !isStreaming && (
                          <div className="flex items-center gap-1 pt-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.content)}
                              aria-label={t(locale, 'action.copy')}
                              className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-[var(--nr-success)]" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(msg.id)}
                              aria-label={t(locale, 'action.regenerate')}
                              className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (activeConversation) {
                                  updateMessage(activeConversation.id, msg.id, { feedback: 'up' });
                                }
                              }}
                              aria-label={t(locale, 'action.helpful')}
                              className={`p-1.5 rounded-md cursor-pointer ${
                                msg.feedback === 'up' ? 'text-[var(--nr-success)]' : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (activeConversation) {
                                  updateMessage(activeConversation.id, msg.id, { feedback: 'down' });
                                }
                              }}
                              aria-label={t(locale, 'action.notHelpful')}
                              className={`p-1.5 rounded-md cursor-pointer ${
                                msg.feedback === 'down' ? 'text-[var(--nr-danger)]' : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                              }`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {showScrollBottom && (
              <button
                type="button"
                onClick={scrollToBottom}
                aria-label="Scroll to latest message"
                className="absolute bottom-36 right-6 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--nr-border-strong)] bg-[var(--nr-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--nr-fg)] shadow-md hover:bg-[var(--nr-surface-hover)] cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Latest</span>
              </button>
            )}

            <div className="px-4 sm:px-6 pb-4 pt-2 border-t border-[var(--nr-border)]/60 bg-[var(--nr-bg)] shrink-0">
              {composer}
            </div>
          </div>
        )}
      </div>

      {/* Optional Contextual Right-Side Panel (hidden unless needed!) */}
      {workspacePanel !== 'none' &&
       (
         (
           !(chatMode === 'repository' && repositoryId) &&
           !activeWorkspaceSeed?.repositoryId
         ) ||
         (
           workspacePanel === 'zip-repair' &&
           chatMode === 'repository' &&
           Boolean(repositoryId) &&
           activeWorkspaceSeed?.repositoryId === repositoryId
         )
       ) && (
        <ContextualWorkspacePanel
          key={`${workspaceScope}:${workspacePanel}:${activeWorkspaceSeed?.id ?? 'blank'}`}
          kind={workspacePanel}
          initialPrompt={activeWorkspaceSeed?.prompt ?? ''}
          repositoryId={activeWorkspaceSeed?.repositoryId}
          repositoryName={activeWorkspaceSeed?.repositoryName}
          onClose={() => setWorkspacePanel('none')}
        />
      )}

      {/* Live Camera Capture Modal */}
      <LiveCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => void handleFiles([file], { isLivePhoto: true })}
      />

      {/* Voice / Microphone Input Modal */}
      <VoiceInputModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onUseRecording={({ durationSec, file }) => {
          if (file) {
            void handleFiles([file]);
            toast.info(`Voice note attached (${formatDuration(durationSec)}). Transcription requires backend setup.`);
          }
        }}
      />

      {/* Media Preview Lightbox (Image / Video / PDF) */}
      {previewAttachment && previewAttachment.previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={previewAttachment.name}
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] rounded-2xl border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--nr-border)] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--nr-fg)] truncate">{previewAttachment.name}</span>
                {previewAttachment.isLivePhoto && (
                  <span className="rounded bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)] px-1.5 py-0.5 text-[10px] font-medium">
                    {t(locale, 'attach.liveBadge')}
                  </span>
                )}
                <span className="text-xs text-[var(--nr-fg-muted)] tabular-nums shrink-0">
                  {formatBytes(previewAttachment.sizeBytes)}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={previewAttachment.previewUrl}
                  download={sanitizeFilename(previewAttachment.name)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{locale === 'hi' ? 'डाउनलोड' : 'Download'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  aria-label={t(locale, 'action.close')}
                  className="p-1.5 rounded-lg text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[var(--nr-bg)] flex items-center justify-center p-4 min-h-[260px]">
              {previewAttachment.category === 'image' ? (
                <img
                  src={previewAttachment.previewUrl}
                  alt={previewAttachment.name}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              ) : previewAttachment.category === 'video' ? (
                <video
                  src={previewAttachment.previewUrl}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[70vh] w-full rounded-lg bg-black"
                />
              ) : (
                <iframe
                  src={previewAttachment.previewUrl}
                  title={previewAttachment.name}
                  className="w-full h-[68vh] rounded-lg border border-[var(--nr-border)] bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
