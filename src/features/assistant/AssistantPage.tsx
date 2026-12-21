import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Send,
  Square,
  Paperclip,
  Trash2,
  Archive,
  Pencil,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  X,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Primitives';
import { MarkdownContent } from '../../components/chat/MarkdownContent';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { streamAssistantChat } from '../../services/api';
import type { ChatAttachment, ChatMessage } from '../../types/domain';

const SUGGESTED_PROMPTS = [
  'Explain how to design a clean React + Zustand + TanStack Query architecture for a CS student.',
  'Review this concurrency pattern: what causes a JWT refresh token race condition across browser tabs?',
  'Outline the steps from fault localization to human approval in an automated bug repair pipeline.',
  'Compare unit tests, integration tests, and regression tests when verifying a minimal code patch.',
];

export function AssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const conversations = useWorkspaceStore((s) => s.conversations);
  const createConversation = useWorkspaceStore((s) => s.createConversation);
  const renameConversation = useWorkspaceStore((s) => s.renameConversation);
  const deleteConversation = useWorkspaceStore((s) => s.deleteConversation);
  const toggleArchiveConversation = useWorkspaceStore((s) => s.toggleArchiveConversation);
  const appendMessage = useWorkspaceStore((s) => s.appendMessage);
  const updateMessage = useWorkspaceStore((s) => s.updateMessage);

  const [activeId, setActiveId] = useState<string>(conversations[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showContextPanel, setShowContextPanel] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const id = createConversation('New conversation', 'Engineering');
      setActiveId(id);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, createConversation, setSearchParams]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (c.archived !== showArchived) return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
    });
  }, [conversations, searchQuery, showArchived]);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? filteredConversations[0] ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isStreaming]);

  const handleNewChat = () => {
    const id = createConversation('New conversation', 'Engineering');
    setActiveId(id);
    setShowArchived(false);
  };

  const handleAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const next: ChatAttachment[] = [];
    for (const file of files.slice(0, 3)) {
      if (file.size > 512_000) {
        toast.error(`${file.name} exceeds the 500 KB preview limit.`);
        continue;
      }
      const text = await file.text().catch(() => '');
      next.push({
        name: file.name,
        sizeBytes: file.size,
        contentPreview: text.slice(0, 8000),
      });
    }
    setAttachments((prev) => [...prev, ...next]);
    e.target.value = '';
  };

  const sendMessage = async (promptText: string, targetConvId?: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    let convId = targetConvId || activeConversation?.id;
    if (!convId) {
      convId = createConversation('New conversation', 'Engineering');
      setActiveId(convId);
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      attachments: attachments.length ? attachments : undefined,
    };

    const assistantMsgId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      model: 'gemini-helium',
    };

    const existingMessages =
      useWorkspaceStore.getState().conversations.find((c) => c.id === convId)?.messages ?? [];

    const contextText = attachments.length
      ? attachments.map((a) => `File: ${a.name}\n${a.contentPreview}`).join('\n\n')
      : undefined;

    appendMessage(convId, userMsg);
    appendMessage(convId, placeholderMsg);
    setDraft('');
    setAttachments([]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';

    try {
      await streamAssistantChat({
        messages: [
          ...existingMessages.filter((m) => m.content.trim().length > 0 && !m.error).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          { role: 'user', content: trimmed },
        ],
        contextText,
        signal: controller.signal,
        onDelta: (chunk) => {
          accumulated += chunk;
          updateMessage(convId!, assistantMsgId, { content: accumulated });
        },
      });
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') {
        updateMessage(convId, assistantMsgId, {
          content: accumulated || 'Generation stopped by user.',
        });
      } else {
        const message = error instanceof Error ? error.message : 'Unable to reach AI assistant.';
        updateMessage(convId, assistantMsgId, {
          content: accumulated,
          error: message,
        });
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleCopy = async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      toast.error('Clipboard copy unavailable.');
    }
  };

  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const lastUser = [...activeConversation.messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      void sendMessage(lastUser.content, activeConversation.id);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Conversation Sidebar */}
      <aside className="hidden md:flex w-[272px] shrink-0 flex-col border-r border-[var(--nr-border)] bg-[var(--nr-surface)]">
        <div className="p-3 border-b border-[var(--nr-border)] space-y-2.5">
          <Button variant="primary" size="sm" className="w-full" onClick={handleNewChat}>
            <Plus className="w-4 h-4" />
            New conversation
          </Button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="w-full rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)]"
            />
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--nr-bg-subtle)]">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`flex-1 py-1 text-xs font-medium rounded-md cursor-pointer ${
                !showArchived ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]' : 'text-[var(--nr-fg-muted)]'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`flex-1 py-1 text-xs font-medium rounded-md cursor-pointer ${
                showArchived ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]' : 'text-[var(--nr-fg-muted)]'
              }`}
            >
              Archived
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {filteredConversations.length === 0 ? (
            <p className="text-xs text-[var(--nr-fg-muted)] text-center py-8 px-3">
              No {showArchived ? 'archived' : 'active'} conversations match.
            </p>
          ) : (
            filteredConversations.map((conv) => {
              const active = activeConversation?.id === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group rounded-lg px-2.5 py-2 transition-colors ${
                    active ? 'bg-[var(--nr-accent-subtle)]' : 'hover:bg-[var(--nr-surface-hover)]'
                  }`}
                >
                  {renamingId === conv.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameValue.trim()) renameConversation(conv.id, renameValue.trim());
                        setRenamingId(null);
                      }}
                    >
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => setRenamingId(null)}
                        className="w-full rounded border border-[var(--nr-accent)] bg-[var(--nr-bg)] px-2 py-1 text-xs text-[var(--nr-fg)]"
                      />
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveId(conv.id)}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div
                          className={`text-xs font-medium truncate ${
                            active ? 'text-[var(--nr-accent)]' : 'text-[var(--nr-fg)]'
                          }`}
                        >
                          {conv.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--nr-fg-muted)]">
                          {conv.category} · {conv.messages.length} msgs
                        </div>
                      </button>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          aria-label={`Rename ${conv.title}`}
                          onClick={() => {
                            setRenamingId(conv.id);
                            setRenameValue(conv.title);
                          }}
                          className="p-1 rounded text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={conv.archived ? `Unarchive ${conv.title}` : `Archive ${conv.title}`}
                          onClick={() => toggleArchiveConversation(conv.id)}
                          className="p-1 rounded text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${conv.title}`}
                          onClick={() => {
                            deleteConversation(conv.id);
                            if (activeId === conv.id) setActiveId('');
                          }}
                          className="p-1 rounded text-[var(--nr-fg-muted)] hover:text-[var(--nr-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col min-w-0 bg-[var(--nr-bg)]">
        {/* Sub-toolbar */}
        <div className="h-12 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[var(--nr-border)] bg-[var(--nr-surface)]">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-[var(--nr-fg)] truncate">
              {activeConversation?.title || 'AI Engineering Assistant'}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-[var(--nr-fg-muted)]">
              Model: gemini-helium (server proxy)
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowContextPanel((v) => !v)}
            >
              {showContextPanel ? 'Hide notes' : 'Context'}
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="py-10 space-y-6">
                <div className="text-center max-w-lg mx-auto">
                  <div className="w-11 h-11 rounded-xl bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)] flex items-center justify-center mx-auto mb-3">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-semibold text-[var(--nr-fg)]">NeuroRepair AI Assistant</h2>
                  <p className="mt-1.5 text-sm text-[var(--nr-fg-muted)]">
                    Ask technical questions, analyze code snippets, attach text logs, or explore system architecture.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left p-4 rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] hover:border-[var(--nr-border-strong)] hover:bg-[var(--nr-surface-hover)] text-xs text-[var(--nr-fg-secondary)] leading-relaxed transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className="mb-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
                    {msg.role === 'user' ? 'You' : 'NeuroRepair Assistant'}
                    {msg.model === 'sample-note' ? ' · Sample thread' : msg.model ? ` · ${msg.model}` : ''}
                  </div>
                  <div
                    className={`rounded-xl px-4 py-3 max-w-[92%] sm:max-w-[85%] ${
                      msg.role === 'user'
                        ? 'bg-[var(--nr-accent)] text-white text-sm leading-relaxed'
                        : 'bg-[var(--nr-surface)] border border-[var(--nr-border)] text-[var(--nr-fg)] w-full sm:w-auto'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-white/20 text-[11px] opacity-90">
                            Attached: {msg.attachments.map((a) => a.name).join(', ')}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {msg.content ? (
                          <MarkdownContent content={msg.content} />
                        ) : !msg.error ? (
                          <div className="text-xs text-[var(--nr-fg-muted)]">Streaming response...</div>
                        ) : null}

                        {msg.error && (
                          <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-500/30 bg-[var(--nr-danger-subtle)] p-2.5 text-xs text-[var(--nr-danger)]">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p>{msg.error}</p>
                              <button
                                type="button"
                                onClick={handleRegenerate}
                                className="underline font-medium cursor-pointer"
                              >
                                Retry request
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {msg.role === 'assistant' && msg.content && !isStreaming && (
                    <div className="mt-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        aria-label="Copy response"
                        className="p-1 rounded text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                      >
                        {copiedMsgId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        aria-label="Regenerate response"
                        className="p-1 rounded text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMessage(activeConversation.id, msg.id, { feedback: 'up' })}
                        aria-label="Helpful response"
                        className={`p-1 rounded cursor-pointer ${
                          msg.feedback === 'up' ? 'text-[var(--nr-success)]' : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMessage(activeConversation.id, msg.id, { feedback: 'down' })}
                        aria-label="Unhelpful response"
                        className={`p-1 rounded cursor-pointer ${
                          msg.feedback === 'down' ? 'text-[var(--nr-danger)]' : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-[var(--nr-border)] bg-[var(--nr-surface)] px-4 sm:px-6 py-3">
          <div className="max-w-3xl mx-auto">
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <span
                    key={att.name}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-xs text-[var(--nr-fg-secondary)]"
                  >
                    <Paperclip className="w-3 h-3" />
                    {att.name}
                    <button
                      type="button"
                      aria-label={`Remove ${att.name}`}
                      onClick={() => setAttachments((p) => p.filter((x) => x.name !== att.name))}
                      className="text-[var(--nr-fg-muted)] hover:text-[var(--nr-danger)] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className="rounded-xl border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] p-2 focus-within:border-[var(--nr-accent)]"
            >
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(draft);
                  }
                }}
                rows={2}
                placeholder="Ask a technical question, paste a stack trace, or attach code files..."
                aria-label="Message prompt"
                className="w-full resize-none bg-transparent px-2 py-1 text-sm text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)] focus:outline-none"
              />
              <div className="flex items-center justify-between pt-1 px-1">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".ts,.tsx,.js,.jsx,.py,.json,.md,.txt,.log,.sql,.yml,.yaml"
                    onChange={handleAttachFiles}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Attach context file"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Attach file</span>
                  </button>
                  <span className="hidden sm:inline text-[11px] text-[var(--nr-fg-muted)] tabular-nums">
                    Enter to send · Shift+Enter newline · {draft.length} chars
                  </span>
                </div>

                {isStreaming ? (
                  <Button variant="danger" size="sm" onClick={handleStop}>
                    <Square className="w-3.5 h-3.5" />
                    Stop
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" size="sm" disabled={!draft.trim()}>
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Optional Contextual Side Panel */}
      {showContextPanel && (
        <aside className="hidden xl:flex w-72 shrink-0 flex-col border-l border-[var(--nr-border)] bg-[var(--nr-surface)] p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[var(--nr-fg)]">Assistant Context</h2>
          <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
            Responses stream in real time via Server-Sent Events from the Express backend (`/api/assistant/chat`) using the
            stateless Gemini Interactions API (`store: false`).
          </p>
          <div className="pt-3 border-t border-[var(--nr-border)] text-xs text-[var(--nr-fg-muted)] space-y-1.5">
            <div className="font-medium text-[var(--nr-fg-secondary)]">Supported attachments</div>
            <p>Source code, stack trace logs, Markdown, JSON, and YAML files up to 500 KB each.</p>
          </div>
        </aside>
      )}
    </div>
  );
}
