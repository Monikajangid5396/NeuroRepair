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
    this.status = status;
    this.code = code;
  }
}

export async function fetchServerHealth(signal?: AbortSignal): Promise<ServerHealthResponse> {
  const res = await fetch('/api/health', { signal });
  if (!res.ok) {
    throw new ApiError('Unable to reach NeuroRepair server health endpoint.', res.status);
  }
  return (await res.json()) as ServerHealthResponse;
}

export async function streamAssistantChat(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  contextText?: string;
  signal: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<void> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: params.messages,
      contextText: params.contextText,
    }),
    signal: params.signal,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new ApiError(
      body.message || 'Assistant request failed.',
      res.status,
      body.error || 'ASSISTANT_ERROR',
    );
  }

  if (!res.body) {
    throw new ApiError('Streaming response body unavailable.', 500, 'STREAM_MISSING');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n\n');
    buffer = lines.pop() ?? '';

    for (const chunk of lines) {
      const trimmed = chunk.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;
      const event = JSON.parse(jsonStr) as { type: string; text?: string; message?: string; code?: string };
      if (event.type === 'delta' && event.text) {
        params.onDelta(event.text);
      } else if (event.type === 'error') {
        throw new ApiError(event.message || 'AI streaming failed.', 500, event.code || 'STREAM_ERROR');
      }
    }
  }
}

export async function analyzeBugRepairWithAI(
  payload: BugRepairAnalyzePayload,
  signal?: AbortSignal,
): Promise<{ analysis: BugRepairAnalyzeResult; source: string; analyzedAt: string }> {
  const res = await fetch('/api/bug-repair/analyze', {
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
  const res = await fetch('/api/engineering/explain', {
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

  return { explanation: data.explanation, source: data.source || 'gemini-helium' };
}
