
export interface ServerHealthResponse {
  status: string;
  geminiConfigured: boolean;
  model: string;
  timestamp: string;
}

export interface BugRepairAnalyzePayload {
  repository: string;
  branch: string;
  title: string;
  description: string;
  errorMessage: string;
  stackTrace?: string;
  relatedFile?: string;
  expectedBehavior: string;
  actualBehavior: string;
  reproductionSteps: string;
  failingTest?: string;
}

export interface BugRepairAnalyzeResult {
  summary: string;
  faultLocations: Array<{
    filePath: string;
    functionName: string;
    lineRange: string;
    rank: number;
    evidence: string;
    relatedSymbol: string;
  }>;
  rootCause: {
    detectedIssue: string;
    hypothesis: string;
    confirmedFacts: string[];
    affectedComponents: string[];
    potentialSideEffects: string[];
    limitations: string[];
  };
  repairPlan: string[];
  patch: {
    filePath: string;
    language: string;
    explanation: string;
    originalCode: string;
    modifiedCode: string;
    optimizationNote: string;
    removedUnnecessaryChanges: string;
  };
  recommendedChecks: Array<{
    category: string;
    description: string;
    command: string;
  }>;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const API_BASE_URL = 'http://127.0.0.1:8000';

export async function fetchServerHealth(
  signal?: AbortSignal,
): Promise<ServerHealthResponse> {
  const res = await fetch(`/neurorepair-local-api/health`, { signal });

  if (!res.ok) {
    throw new ApiError(
      'Unable to reach NeuroRepair backend health endpoint.',
      res.status,
    );
  }

  return (await res.json()) as ServerHealthResponse;
}

export type AssistantProvider = 'local' | 'cloud';

export async function streamAssistantChat(params: {
  provider?: AssistantProvider;
  cloudConsent?: boolean;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  contextText?: string;
  conversationId?: string;
  temporary?: boolean;
  onSession?: (id: string) => void;
  signal: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<void> {
  console.log('[NeuroRepair] Chat API function entered');

  const cloud = params.provider === 'cloud';

  if (cloud && params.cloudConsent !== true) {
    throw new ApiError(
      'Explicit cloud consent is required.',
      403,
      'CLOUD_CONSENT_REQUIRED',
    );
  }

  const latest = params.messages.at(-1);

  if (cloud && (
    latest?.role !== 'user' ||
    !latest.content.trim()
  )) {
    throw new ApiError(
      'Please provide a user message.',
      422,
      'INVALID_MESSAGE',
    );
  }

  const endpoint = cloud
    ? '/neurorepair-local-api/api/cloud/assistant/chat'
    : '/neurorepair-local-api/api/assistant/chat';

  const payload = cloud
    ? { messages: [latest] }
    : {
        messages: params.messages,
        contextText: params.contextText ?? '',
        useMemory: Boolean(params.onSession),
        conversationId: params.conversationId,
        temporary: params.temporary ?? false,
      };

  let res: Response;

  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(cloud ? { 'X-NeuroRepair-Cloud': '1' } : {}),
      },
      body: JSON.stringify(payload),
      signal: params.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw error;
    }

    console.error('[NeuroRepair] Network error:', error);

    throw new ApiError(
      'Cannot connect to backend. Check that FastAPI is running on port 8000 and CORS is enabled.',
      0,
      'NETWORK_ERROR',
    );
  }

  console.log('[NeuroRepair] Backend HTTP status:', res.status);

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message?: string;
      error?: string;
      detail?: string | { message?: string; code?: string };
    };

    const detail = typeof body.detail === 'string'
      ? body.detail
      : body.detail?.message;

    const code = typeof body.detail === 'object'
      ? body.detail?.code
      : undefined;

    throw new ApiError(
      body.message || detail || 'Assistant request failed.',
      res.status,
      body.error || code || 'ASSISTANT_ERROR',
    );
  }

  if (!res.body) {
    throw new ApiError(
      'Backend returned no streaming response.',
      500,
      'STREAM_MISSING',
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();

  let buffer = '';
  let receivedResponse = false;
  let receivedCompletion = false;

  const processEvent = (chunk: string) => {
    const trimmed = chunk.trim();

    if (!trimmed || trimmed.startsWith(':')) return;

    const dataLines = trimmed
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());

    if (dataLines.length === 0) return;

    const jsonStr = dataLines.join('\n');

    if (!jsonStr || jsonStr === '[DONE]') return;

    let event: {
      type?: string;
      conversationId?: string;
      text?: string;
      message?: string;
      code?: string;
    };

    try {
      event = JSON.parse(jsonStr);
    } catch {
      throw new ApiError(
        'Invalid streaming data received from backend.',
        500,
        'INVALID_STREAM',
      );
    }

    if (!cloud && event.type === 'session' && event.conversationId) {
      params.onSession?.(event.conversationId);
    } else if (event.type === (cloud ? 'done' : 'completed')) {
      receivedCompletion = true;
    } else if (event.type === 'delta' && event.text) {
      receivedResponse = true;
      params.onDelta(event.text);
    } else if (event.type === 'error') {
      throw new ApiError(
        event.message || 'AI streaming failed.',
        500,
        event.code || 'STREAM_ERROR',
      );
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        buffer += decoder.decode();

        if (buffer.trim()) {
          processEvent(buffer);
        }

        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split(/\r?\n\r?\n/);
      buffer = chunks.pop() ?? '';

      for (const chunk of chunks) {
        processEvent(chunk);
      }
    }
  } catch (error) {
    console.error('[NeuroRepair] Stream reading error:', error);
    throw error;
  } finally {
    reader.releaseLock();
  }

  if ((cloud || params.onSession) && !receivedCompletion) {
    throw new ApiError(
      'AI response did not complete.',
      502,
      'INCOMPLETE_STREAM',
    );
  }

  if (!receivedResponse) {
    throw new ApiError(
      'Backend connected, but no assistant response was received.',
      500,
      'EMPTY_RESPONSE',
    );
  }

  console.log('[NeuroRepair] Assistant response completed');
}

export async function analyzeBugRepairWithAI(
  payload: BugRepairAnalyzePayload,
  signal?: AbortSignal,
): Promise<{
  analysis: BugRepairAnalyzeResult;
  source: string;
  analyzedAt: string;
}> {
  const res = await fetch(`${API_BASE_URL}/api/bug-repair/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await res.json().catch(() => ({}))) as {
    analysis?: BugRepairAnalyzeResult;
    source?: string;
    analyzedAt?: string;
    message?: string;
    error?: string;
  };

  if (!res.ok || !data.analysis) {
    throw new ApiError(
      data.message || 'Failed to analyze bug report with Gemini AI.',
      res.status,
      data.error || 'ANALYZE_ERROR',
    );
  }

  return {
    analysis: data.analysis,
    source: data.source || 'gemini-helium',
    analyzedAt: data.analyzedAt || new Date().toISOString(),
  };
}

export async function explainCodeWithAI(params: {
  filePath: string;
  language: string;
  code: string;
  question?: string;
}): Promise<{ explanation: string; source: string }> {
  const res = await fetch(`${API_BASE_URL}/api/engineering/explain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as {
    explanation?: string;
    source?: string;
    message?: string;
    error?: string;
  };

  if (!res.ok || !data.explanation) {
    throw new ApiError(
      data.message || 'Code explanation failed.',
      res.status,
      data.error || 'EXPLAIN_ERROR',
    );
  }

  return {
    explanation: data.explanation,
    source: data.source || 'gemini-helium',
  };
}
