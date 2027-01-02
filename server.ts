import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client using the Interactions API pattern.
// API key is read strictly on the server from process.env.GEMINI_API_KEY.
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractApiError(error: unknown): { status: number; message: string; code: string } {
  const err = error as { status?: number; message?: string; code?: string };
  const rawMessage = err?.message || 'Unexpected AI service error.';
  const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'The Gemini API key could not be verified. Please check your key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Rate limit or quota reached for the Gemini API. Please retry shortly or check Settings > Secrets.',
    };
  }
  return { status, code: 'AI_REQUEST_FAILED', message: rawMessage };
}

interface ChatMessagePayload {
  role: 'user' | 'assistant';
  content: string;
}

const BUG_REPAIR_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'Concise summary of the diagnosed defect.' },
    faultLocations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          filePath: { type: 'string' },
          functionName: { type: 'string' },
          lineRange: { type: 'string' },
          rank: { type: 'integer' },
          evidence: { type: 'string' },
          relatedSymbol: { type: 'string' },
        },
        required: ['filePath', 'functionName', 'lineRange', 'rank', 'evidence', 'relatedSymbol'],
      },
    },
    rootCause: {
      type: 'object',
      properties: {
        detectedIssue: { type: 'string' },
        hypothesis: { type: 'string' },
        confirmedFacts: { type: 'array', items: { type: 'string' } },
        affectedComponents: { type: 'array', items: { type: 'string' } },
        potentialSideEffects: { type: 'array', items: { type: 'string' } },
        limitations: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'detectedIssue',
        'hypothesis',
        'confirmedFacts',
        'affectedComponents',
        'potentialSideEffects',
        'limitations',
      ],
    },
    repairPlan: {
      type: 'array',
      items: { type: 'string' },
    },
    patch: {
      type: 'object',
      properties: {
        filePath: { type: 'string' },
        language: { type: 'string' },
        explanation: { type: 'string' },
        originalCode: { type: 'string' },
        modifiedCode: { type: 'string' },
        optimizationNote: { type: 'string' },
        removedUnnecessaryChanges: { type: 'string' },
      },
      required: [
        'filePath',
        'language',
        'explanation',
        'originalCode',
        'modifiedCode',
        'optimizationNote',
        'removedUnnecessaryChanges',
      ],
    },
    recommendedChecks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          description: { type: 'string' },
          command: { type: 'string' },
        },
        required: ['category', 'description', 'command'],
      },
    },
  },
  required: ['summary', 'faultLocations', 'rootCause', 'repairPlan', 'patch', 'recommendedChecks'],
} as const;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // NEUROREPAIR_LOCAL_PROXY
  async function forwardLocalRequest(
    req: Request,
    res: Response,
    endpoint: string
  ) {
    const allowedHosts = [
      `localhost:${PORT}`,
      `127.0.0.1:${PORT}`,
    ];

    const allowedOrigins = allowedHosts.map(
      (host) => `http://${host}`
    );

    const origin = req.get('origin');

    if (
      !allowedHosts.includes(req.get('host') || '') ||
      (origin && !allowedOrigins.includes(origin))
    ) {
      res.status(403).json({
        message: 'Local access only.',
      });
      return;
    }

    if (req.method === 'POST' && !req.is('application/json')) {
      res.status(415).json({
        message: 'JSON request required.',
      });
      return;
    }

    const controller = new AbortController();

    const timeoutMs =
      /^\/api\/projects\/[0-9a-f]{32}\/adaptive-repair$/
        .test(endpoint)
        ? 330000
        : 180000;

    const timer = setTimeout(
      () => controller.abort(),
      timeoutMs
    );

    res.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const upstream = await fetch(
        `http://127.0.0.1:8000${endpoint}`,
        {
          method: req.method,
          headers: {
            'Content-Type': 'application/json',
            Accept: req.get('accept') || 'application/json',
            ...(
              endpoint === '/api/projects' ||
              endpoint.startsWith('/api/projects/') ||
              endpoint === '/api/repository' ||
              endpoint.startsWith('/api/repository/')
                ? {
                    'X-NeuroRepair-Lab-Token':
                      process.env.NEUROREPAIR_LAB_TOKEN || '',
                  }
                : {}
            ),
            ...(endpoint === '/api/cloud/assistant/chat'
              ? { 'X-NeuroRepair-Cloud': '1' }
              : {}),
          },
          body: req.method === 'POST'
            ? JSON.stringify(req.body)
            : undefined,
          signal: controller.signal,
          redirect: 'error',
        }
      );

      res.status(upstream.status);

      const requestId = upstream.headers.get(
        'X-NeuroRepair-Request-Id'
      );

      if (requestId && /^[0-9a-f]{32}$/.test(requestId)) {
        res.setHeader(
          'X-NeuroRepair-Request-Id',
          requestId
        );
      }


      res.setHeader(
        'Content-Type',
        upstream.headers.get('content-type')
          || 'application/json'
      );

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Accel-Buffering', 'no');

      if (!upstream.body) {
        res.end();
        return;
      }

      const { Readable } = await import('node:stream');
      const { pipeline } = await import('node:stream/promises');

      res.flushHeaders();

      await pipeline(
        Readable.fromWeb(
          upstream.body as Parameters<typeof Readable.fromWeb>[0]
        ),
        res
      );

    } catch {
      if (!res.headersSent && !res.destroyed) {
        res.status(502).json({
          message: 'Unable to connect to local AI backend.',
          error: 'LOCAL_BACKEND_ERROR',
        });
      } else if (!res.destroyed) {
        res.destroy();
      }
    } finally {
      clearTimeout(timer);
    }
  }

  app.get('/neurorepair-local-api/capabilities', (req, res) => {

    const allowedHosts = [
      `localhost:${PORT}`,
      `127.0.0.1:${PORT}`,
    ];

    const allowedOrigins = allowedHosts.map(
      host => `http://${host}`
    );

    const origin = req.get('origin');

    res.setHeader('Cache-Control', 'no-store');

    if (
      !allowedHosts.includes(req.get('host') || '') ||
      (origin && !allowedOrigins.includes(origin))
    ) {
      res.status(403).json({
        message: 'Local access only.',
      });
      return;
    }

    res.json({
      executionEnabled:
        process.env.NEUROREPAIR_ENABLE_EXECUTION === '1',
    });

  });

  app.post(
    '/neurorepair-local-api/api/projects/register',
    (req, res) => {
      if (
        !req.get('origin') ||
        req.get('X-NeuroRepair-Project') !== '1'
      ) {
        res.status(403).json({
          detail: 'Explicit local project import required.',
        });
        return;
      }

      return forwardLocalRequest(
        req, res, '/api/projects/register'
      );
    }
  );

  app.post(
    '/neurorepair-local-api/api/projects/register-zip',
    (req, res) => {

      if (!req.get('origin') ||
          req.get('X-NeuroRepair-Project') !== '1') {
        res.status(403).json({
          detail: 'Explicit local ZIP import required.',
        });
        return;
      }

      return forwardLocalRequest(
        req, res, '/api/projects/register-zip'
      );
    }
  );

  for (const action of ['rename', 'delete'] as const) {

    app.post(
      `/neurorepair-local-api/api/projects/:repositoryId/${action}`,
      (req, res) => {

        const id = req.params.repositoryId;

        if (
          !req.get('origin') ||
          req.get('X-NeuroRepair-Project') !== '1'
        ) {

          res.status(403).json({
            detail: 'Explicit local project action required.',
          });

          return;
        }

        if (
          typeof id !== 'string' ||
          !/^[0-9a-f]{32}$/.test(id)
        ) {

          res.status(404).json({
            detail: 'Repository not found.',
          });

          return;
        }

        return forwardLocalRequest(
          req,
          res,
          `/api/projects/${id}/${action}`
        );
      }
    );
  }

  app.get(
    '/neurorepair-local-api/api/projects/storage',
    (req, res) =>
      forwardLocalRequest(
        req, res, '/api/projects/storage'
      )
  );

  app.get(
    '/neurorepair-local-api/api/projects',
    (req, res) =>
      forwardLocalRequest(req, res, '/api/projects')
  );

  app.get(
    '/neurorepair-local-api/api/projects/:repositoryId/activity',
    (req, res) => {

      const id = req.params.repositoryId;

      if (typeof id !== 'string' ||
          !/^[0-9a-f]{32}$/.test(id)) {
        res.status(404).json({
          detail: 'Repository not found.',
        });
        return;
      }

      const limit = req.query.limit ?? '20';

      if (typeof limit !== 'string' ||
          !/^[1-9][0-9]{0,2}$/.test(limit) ||
          Number(limit) > 100) {
        res.status(422).json({
          detail: 'Invalid activity limit.',
        });
        return;
      }

      return forwardLocalRequest(
        req, res,
        `/api/projects/${id}/activity?limit=${limit}`
      );
    }
  );

  app.get(
    '/neurorepair-local-api/api/projects/:repositoryId/files',
    (req, res) => {

      const id = req.params.repositoryId;

      if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) {
        res.status(404).json({ detail: 'Repository not found.' });
        return;
      }

      return forwardLocalRequest(
        req, res, `/api/projects/${id}/files`
      );
    }
  );

  app.post(
    '/neurorepair-local-api/api/projects/:repositoryId/analyze',
    (req, res) => {

      const id = req.params.repositoryId;

      if (!req.get('origin') ||
          req.get('X-NeuroRepair-Project') !== '1') {
        res.status(403).json({
          detail: 'Explicit local project analysis required.',
        });
        return;
      }

      if (typeof id !== 'string' ||
          !/^[0-9a-f]{32}$/.test(id)) {
        res.status(404).json({
          detail: 'Repository not found.',
        });
        return;
      }

      return forwardLocalRequest(
        req, res, `/api/projects/${id}/analyze`
      );
    }
  );

  for (const action of [
    'localize',
    'propose-patch',
    'verify-behavior',
    'adaptive-repair',
  ] as const) {

    app.post(
      `/neurorepair-local-api/api/projects/:repositoryId/${action}`,
      (req, res) => {

        const id = req.params.repositoryId;

        if (!req.get('origin') ||
            req.get('X-NeuroRepair-Project') !== '1') {
          res.status(403).json({
            detail: 'Explicit local project repair request required.',
          });
          return;
        }

        if (typeof id !== 'string' ||
            !/^[0-9a-f]{32}$/.test(id)) {
          res.status(404).json({
            detail: 'Repository not found.',
          });
          return;
        }

        return forwardLocalRequest(
          req,
          res,
          `/api/projects/${id}/${action}`
        );
      }
    );

  }

  app.get('/neurorepair-local-api/health', (req, res) =>
    forwardLocalRequest(req, res, '/health')
  );

  app.post('/neurorepair-local-api/api/assistant/chat', (req, res) =>
    forwardLocalRequest(req, res, '/api/assistant/chat')
  );

  app.post('/neurorepair-local-api/api/cloud/assistant/chat', (req, res) => {

    if (process.env.NEUROREPAIR_ENABLE_CLOUD !== '1') {
      res.status(503).json({
        error: 'CLOUD_DISABLED',
        message: 'Cloud AI is disabled in local configuration.',
      });
      return;
    }

    if (
      !req.get('origin') ||
      req.get('X-NeuroRepair-Cloud') !== '1'
    ) {
      res.status(403).json({
        error: 'CLOUD_CONSENT_REQUIRED',
        message: 'Explicit cloud consent is required.',
      });
      return;
    }

    return forwardLocalRequest(
      req,
      res,
      '/api/cloud/assistant/chat'
    );

  });

  app.post('/neurorepair-local-api/api/repository/repair', (req, res) => {

    if (process.env.NEUROREPAIR_ENABLE_EXECUTION !== '1') {
      res.status(503).json({
        detail: 'Local execution verification is disabled.',
      });
      return;
    }

    if (
      !req.get('origin') ||
      req.get('X-NeuroRepair-Verify') !== '1'
    ) {
      res.status(403).json({
        detail: 'Explicit local verification request required.',
      });
      return;
    }

    return forwardLocalRequest(req, res, '/api/repository/repair');

  });

  app.post('/neurorepair-local-api/api/repository/propose-patch', (req, res) =>
    forwardLocalRequest(req, res, '/api/repository/propose-patch')
  );

  app.post('/neurorepair-local-api/api/repository/localize', (req, res) =>
    forwardLocalRequest(req, res, '/api/repository/localize')
  );

  app.post('/neurorepair-local-api/api/repository/analyze', (req, res) =>
    forwardLocalRequest(req, res, '/api/repository/analyze')
  );


  app.get('/api/health', (_req: Request, res: Response) => {
    const ai = getGeminiClient();
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(ai),
      model: 'gemini-helium',
      timestamp: new Date().toISOString(),
    });
  });

  // SSE streaming endpoint for the NeuroRepair AI Assistant.
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Server-side Gemini API key is not configured. Configure GEMINI_API_KEY in Settings > Secrets to enable live AI responses.',
      });
      return;
    }

    const body = req.body as {
      messages?: ChatMessagePayload[];
      contextText?: string;
      systemPrompt?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || !lastMessage.content?.trim()) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Please provide a non-empty prompt message.' });
      return;
    }

    // Build stateless turn replay for ai.interactions.create
    const inputTurns = messages.slice(-16).map((msg, idx) => {
      const isLast = idx === Math.min(messages.length, 16) - 1;
      const contentText =
        isLast && body.contextText
          ? `${msg.content}\n\n---\nAttached Context:\n${body.contextText.slice(0, 24000)}`
          : msg.content;
      if (msg.role === 'user') {
        return {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text: contentText }],
        };
      }
      return {
        type: 'model_output' as const,
        content: [{ type: 'text' as const, text: contentText }],
      };
    });

    const systemInstruction =
      body.systemPrompt?.trim() ||
      [
        'You are the NeuroRepair AI Software Engineering Assistant.',
        'Core philosophy: Understand before modifying. Change as little as necessary. Verify before accepting.',
        'Respond clearly with structured Markdown, clean code blocks with language tags, and beginner-friendly architectural explanations when helpful.',
        'Distinguish confirmed facts from hypotheses. Never fabricate benchmark numbers or claim tests ran when they were not executed.',
      ].join(' ');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputTurns,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
        }
      }

      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      }
      res.end();
    } catch (error) {
      const parsed = extractApiError(error);
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ type: 'error', code: parsed.code, message: parsed.message })}\n\n`);
      }
      res.end();
    }
  });

  // Structured AI analysis endpoint for the Bug Repair workflow.
  app.post('/api/bug-repair/analyze', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live AI fault localization and patch generation.',
      });
      return;
    }

    const body = req.body as {
      repository?: string;
      branch?: string;
      title?: string;
      description?: string;
      errorMessage?: string;
      stackTrace?: string;
      relatedFile?: string;
      expectedBehavior?: string;
      actualBehavior?: string;
      reproductionSteps?: string;
      failingTest?: string;
    };

    if (!body.title?.trim() || !body.description?.trim()) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Bug title and description are required.' });
      return;
    }

    const prompt = [
      'Analyze the following software bug report and produce a structured, minimal, verifiable repair analysis.',
      `Repository: ${body.repository || 'Unknown'} (branch: ${body.branch || 'main'})`,
      `Title: ${body.title}`,
      `Description: ${body.description}`,
      body.errorMessage ? `Error Message: ${body.errorMessage}` : '',
      body.stackTrace ? `Stack Trace:\n${body.stackTrace}` : '',
      body.relatedFile ? `Related File/Function: ${body.relatedFile}` : '',
      body.expectedBehavior ? `Expected Behavior: ${body.expectedBehavior}` : '',
      body.actualBehavior ? `Actual Behavior: ${body.actualBehavior}` : '',
      body.reproductionSteps ? `Reproduction Steps: ${body.reproductionSteps}` : '',
      body.failingTest ? `Failing Test Info: ${body.failingTest}` : '',
      '',
      'Rules:',
      '1. Clearly separate confirmedFacts (directly stated in the report) from hypothesis (AI root-cause hypothesis).',
      '2. Propose realistic, minimal TypeScript/JavaScript/Python originalCode and modifiedCode snippets in patch.',
      '3. Do NOT invent numerical confidence percentages. Use rank integers (1, 2, 3) and clear textual evidence.',
      '4. Explicitly list limitations because no live repository checkout or sandbox execution occurred on the backend.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a Principal Software Reliability Engineer at NeuroRepair. Follow: Understand before modifying, change as little as necessary, verify before accepting.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BUG_REPAIR_SCHEMA,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'EMPTY_RESPONSE', message: 'Gemini returned an empty analysis payload.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({ analysis: parsed, source: 'gemini-helium', analyzedAt: new Date().toISOString() });
    } catch (error) {
      const parsed = extractApiError(error);
      res.status(parsed.status).json({ error: parsed.code, message: parsed.message });
    }
  });

  // Contextual explanation endpoint for the Engineering Workspace right panel.
  app.post('/api/engineering/explain', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable code explanation.',
      });
      return;
    }

    const { filePath, language, code, question } = req.body as {
      filePath?: string;
      language?: string;
      code?: string;
      question?: string;
    };

    if (!code?.trim()) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'No code content was provided to explain.' });
      return;
    }

    const prompt = [
      `File: ${filePath || 'untitled'} (${language || 'text'})`,
      question ? `User Question: ${question}` : 'Provide a clear summary, key responsibilities, potential edge cases, and dependency notes for this file.',
      '',
      '```' + (language || ''),
      code.slice(0, 18000),
      '```',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a senior software architect explaining code clearly to engineers and CS students. Use concise Markdown sections: Summary, Key Flow, Potential Risks, and Suggested Next Checks.',
        store: false,
      });

      res.json({
        explanation: interaction.output_text || 'No explanation generated.',
        source: 'gemini-helium',
      });
    } catch (error) {
      const parsed = extractApiError(error);
      res.status(parsed.status).json({ error: parsed.code, message: parsed.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const srcAssetsPath = path.resolve(__dirname, 'src/assets');
    if (fs.existsSync(srcAssetsPath)) {
      app.use('/src/assets', express.static(srcAssetsPath));
    }
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`NeuroRepair server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NeuroRepair server:', err);
  process.exit(1);
});
