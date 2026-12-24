import type {
  ActiveSessionContract,
  ApprovalRequestContract,
  ArtifactContract,
  BackgroundJob,
  StreamEventContract,
  UploadLimitsContract,
  WorkspacePanelKind,
} from '../lib/api/contracts';
import { detectMessageLanguage } from '../lib/languageDetect';

/**
 * Clearly separated mock development adapter.
 * All data here is fictional and non-sensitive. It must NEVER be presented
 * as real production backend analysis, verified test execution, or model training.
 */

export const MOCK_UPLOAD_LIMITS: UploadLimitsContract = {
  maxFileSizeBytes: 25 * 1024 * 1024, // 25 MB mock limit (configurable by backend)
  maxZipSizeBytes: 100 * 1024 * 1024, // 100 MB mock ZIP limit
  maxVideoSizeBytes: 50 * 1024 * 1024, // 50 MB mock video limit
  maxAttachmentsPerMessage: 5,
  allowedExtensions: [
    'pdf', 'doc', 'docx', 'txt', 'md', 'ppt', 'pptx', 'rtf',
    'csv', 'xlsx', 'xls', 'json', 'jsonl', 'parquet', 'xml',
    'png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif', 'bmp', 'svg',
    'mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi',
    'mp3', 'wav', 'm4a', 'ogg',
    'zip', 'ts', 'tsx', 'js', 'jsx', 'py', 'java', 'go', 'rs', 'sql', 'yml', 'yaml', 'html', 'css', 'log',
  ],
  source: 'mock_config',
};

export const MOCK_DOCUMENT_SAMPLE = {
  id: 'doc-sample-1',
  fileName: 'Q3-Architecture-Review.pdf',
  pages: 14,
  sizeLabel: '1.8 MB',
  uploadedAt: 'Sample document (mock)',
  summary:
    'This sample document outlines how to split a monolithic web app into smaller modules, reduce page load time, and introduce automated regression checks before production releases.',
  uncertaintyNote:
    'Mock preview: Connect the backend document extraction service to parse real PDF page coordinates and scanned tables.',
  pageContents: [
    {
      page: 1,
      heading: 'Executive Summary',
      text: 'Teams migrating legacy frontends benefit most from progressive disclosure: show essential actions first, and lazy-load specialized engineering views only when requested.',
      citations: ['Section 1.1 · p.1'],
    },
    {
      page: 4,
      heading: 'Performance Findings',
      text: 'Splitting large editors and charting bundles lowered median initial script size from 1.4 MB to 310 KB across test profiles.',
      citations: ['Figure 2 · p.4'],
    },
    {
      page: 9,
      heading: 'Privacy & Data Retention',
      text: 'Uploaded files should remain scoped per user account and require explicit confirmation before external AI processing.',
      citations: ['Section 4.2 · p.9'],
    },
  ],
};

export const MOCK_APP_BUILDER_SAMPLE = {
  id: 'app-sample-1',
  requirement: 'Create a simple personal expense tracker with monthly totals and CSV export.',
  summary:
    'A responsive personal finance web app with quick expense entry, category summaries, monthly filtering, and local CSV export.',
  proposedStack: {
    frontend: 'React + TypeScript + Tailwind CSS',
    backend: 'FastAPI (planned backend)',
    database: 'PostgreSQL (planned)',
    note: 'Proposed automatically — you can change any component before exporting.',
  },
  plan: [
    'Design a clean single-screen entry form and monthly summary.',
    'Add category filtering and inline editing.',
    'Generate client-side CSV export.',
    'Prepare isolated preview sandbox.',
  ],
  buildStatus: 'Sample preview ready (mock mode)',
  files: [
    {
      path: 'src/App.tsx',
      language: 'tsx',
      code: `export function ExpenseSummary({ total, count }: { total: number; count: number }) {\n  return (\n    <section className="p-6 rounded-xl border">\n      <h2>Monthly Spending</h2>\n      <p className="text-3xl font-semibold">\${total.toFixed(2)}</p>\n      <p className="text-sm text-gray-500">{count} expenses recorded</p>\n    </section>\n  );\n}`,
    },
    {
      path: 'src/utils/exportCsv.ts',
      language: 'typescript',
      code: `export function toCsv(rows: Array<{ date: string; category: string; amount: number }>) {\n  const header = 'date,category,amount';\n  const body = rows.map((r) => \`\${r.date},\${r.category},\${r.amount.toFixed(2)}\`);\n  return [header, ...body].join('\\n');\n}`,
    },
  ],
  previewHtml: `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:24px;background:#f8fafc;color:#0f172a;margin:0"><div style="max-width:420px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px"><h3 style="margin:0 0 4px;font-size:16px">Monthly Expenses</h3><p style="margin:0 0 16px;color:#64748b;font-size:12px">Isolated sandbox preview (mock sample)</p><div style="font-size:28px;font-weight:700;margin-bottom:16px">$842.50</div><div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid #e2e8f0;font-size:13px"><span>Groceries</span><span>$318.20</span></div><div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid #e2e8f0;font-size:13px"><span>Transport</span><span>$124.30</span></div><div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid #e2e8f0;font-size:13px"><span>Utilities</span><span>$400.00</span></div></div></body></html>`,
};

export const MOCK_ARTIFACTS: ArtifactContract[] = [
  {
    id: 'art-zip-1',
    name: 'acme-auth-gateway-repaired.zip',
    type: 'repaired_zip',
    version: 'pv-7a91c20f',
    status: 'ready',
    createdAt: '2026-12-21T04:12:00Z',
    sizeLabel: '4.2 MB',
    projectId: 'proj-auth',
    isMock: true,
  },
  {
    id: 'art-report-1',
    name: 'NR-1042-repair-report.md',
    type: 'report',
    version: 'v1',
    status: 'ready',
    createdAt: '2026-12-21T04:12:00Z',
    sizeLabel: '18 KB',
    projectId: 'proj-auth',
    isMock: true,
  },
  {
    id: 'art-patch-1',
    name: 'NR-1042-tokenService.patch',
    type: 'code_patch',
    version: 'pv-7a91c20f',
    status: 'ready',
    createdAt: '2026-12-21T04:10:00Z',
    sizeLabel: '2.1 KB',
    projectId: 'proj-auth',
    isMock: true,
  },
  {
    id: 'art-app-1',
    name: 'expense-tracker-starter.zip',
    type: 'generated_app_zip',
    version: 'draft-1',
    status: 'ready',
    createdAt: '2026-12-20T18:30:00Z',
    sizeLabel: '1.1 MB',
    isMock: true,
  },
  {
    id: 'art-model-1',
    name: 'house-price-baseline.pkl (sample)',
    type: 'trained_model',
    version: 'exp-101',
    status: 'ready',
    createdAt: '2026-12-19T14:25:00Z',
    sizeLabel: '12.6 MB',
    projectId: 'proj-eval',
    isMock: true,
  },
];

export const MOCK_JOBS: BackgroundJob[] = [
  {
    id: 'job-1',
    title: 'Inspecting sample archive acme-auth-gateway.zip',
    kind: 'zip_analysis',
    state: 'waiting_for_approval',
    stageLabel: 'Waiting for your review of proposed patch',
    createdAt: '2026-12-21T04:08:00Z',
    updatedAt: '2026-12-21T04:12:00Z',
    canCancel: true,
    canRetry: false,
  },
  {
    id: 'job-2',
    title: 'Sample document extraction (Q3-Architecture-Review.pdf)',
    kind: 'document_processing',
    state: 'completed',
    stageLabel: 'Pages indexed (mock sample)',
    createdAt: '2026-12-21T03:40:00Z',
    updatedAt: '2026-12-21T03:41:00Z',
    canCancel: false,
    canRetry: true,
  },
];

export const MOCK_SESSIONS: ActiveSessionContract[] = [
  {
    id: 'sess-current',
    device: 'Current browser session',
    locationLabel: 'Local preview environment',
    lastActiveAt: 'Active now',
    current: true,
  },
  {
    id: 'sess-sample-2',
    device: 'Sample mobile device (mock)',
    locationLabel: 'Bengaluru, IN',
    lastActiveAt: '2 days ago',
    current: false,
  },
];

export const MOCK_PENDING_APPROVAL: ApprovalRequestContract = {
  id: 'apr-1042',
  actionTitle: 'Approve patch for NR-1042 (tokenService.ts)',
  actionType: 'apply_patch',
  reason: 'Adds a null guard when a rotated refresh token is queried concurrently so the server responds with HTTP 401 instead of HTTP 500.',
  affectedResources: ['src/auth/tokenService.ts (acme/auth-gateway)'],
  consequences: [
    'The original uploaded project stays untouched.',
    'A new repaired ZIP archive will be prepared only after approval.',
    'Integration tests against a live database were not executed in mock mode.',
  ],
  reversible: true,
  versionId: 'pv-7a91c20f',
  status: 'pending',
  createdAt: '2026-12-21T04:12:00Z',
};

/**
 * Generates a realistic, non-fabricated mock streaming response that demonstrates
 * progressive disclosure and contextual workspaces. Explicitly labels mock output.
 */
export async function streamMockConversation(params: {
  prompt: string;
  responseLanguage: string;
  hasAttachments: boolean;
  attachmentNames: string[];
  signal: AbortSignal;
  onEvent: (event: StreamEventContract) => void;
}): Promise<void> {
  const { prompt, responseLanguage, hasAttachments, attachmentNames, signal, onEvent } = params;
  const lower = prompt.toLowerCase();
  const namesLower = attachmentNames.map((n) => n.toLowerCase()).join(' ');

  let workspaceKind: WorkspacePanelKind = 'none';
  let response = '';

  const lang =
    responseLanguage === 'auto'
      ? detectMessageLanguage(prompt, 'en')
      : responseLanguage.toLowerCase().split(/[-_]/)[0];
  const replyInHindi = lang === 'hi';

  const GENERAL_MULTILINGUAL: Record<string, string> = {
    hi: 'नमस्ते! मैं **NeuroRepair** हूँ। *(मॉक मोड)*\n\nमैंने आपकी भाषा अपने-आप पहचान ली है। आप हिंदी, Hinglish या दुनिया की किसी भी भाषा में लिख सकते हैं — मैं उसी भाषा में जवाब दूँगा। आप सवाल पूछ सकते हैं, **Image / Video / PDF / Live Photo** या कोड ZIP जोड़ सकते हैं।',
    bn: 'নমস্কার! আমি **NeuroRepair**। *(মক মোড)*\n\nআমি আপনার ভাষা স্বয়ংক্রিয়ভাবে শনাক্ত করেছি। আপনি যেকোনো ভাষায় প্রশ্ন করতে পারেন বা ছবি, ভিডিও, PDF ও ZIP ফাইল সংযুক্ত করতে পারেন।',
    mr: 'नमस्कार! मी **NeuroRepair** आहे. *(मॉक मोड)*\n\nमी तुमची भाषा आपोआप ओळखली आहे. तुम्ही कोणत्याही भाषेत प्रश्न विचारू शकता किंवा इमेज, व्हिडिओ, PDF आणि ZIP फाईल जोडू शकता.',
    ta: 'வணக்கம்! நான் **NeuroRepair**. *(மாதிரி முறை)*\n\nஉங்கள் மொழியைத் தானாகவே கண்டறிந்தேன். நீங்கள் எந்த மொழியிலும் கேட்கலாம் அல்லது படம், வீடியோ, PDF மற்றும் ZIP கோப்புகளை இணைக்கலாம்.',
    te: 'నమస్కారం! నేను **NeuroRepair**. *(మాక్ మోడ్)*\n\nమీ భాషను స్వయంచాలకంగా గుర్తించాను. మీరు ఏ భాషలోనైనా అడగవచ్చు లేదా ఇమేజ్, వీడియో, PDF, ZIP ఫైల్‌లను జతచేయవచ్చు.',
    gu: 'નમસ્તે! હું **NeuroRepair** છું. *(મોક મોડ)*\n\nમેં તમારી ભાષા આપમેળે ઓળખી લીધી છે. તમે કોઈપણ ભાષામાં પૂછી શકો છો અથવા ઇમેજ, વિડિયો, PDF કે ZIP જોડી શકો છો.',
    pa: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ **NeuroRepair** ਹਾਂ। *(ਮੌਕ ਮੋਡ)*\n\nਮੈਂ ਤੁਹਾਡੀ ਭਾਸ਼ਾ ਆਪਣੇ-ਆਪ ਪਛਾਣ ਲਈ ਹੈ। ਤੁਸੀਂ ਕਿਸੇ ਵੀ ਭਾਸ਼ਾ ਵਿੱਚ ਪੁੱਛ ਸਕਦੇ ਹੋ ਜਾਂ ਫੋਟੋ, ਵੀਡੀਓ, PDF ਅਤੇ ZIP ਫਾਈਲ ਜੋੜ ਸਕਦੇ ਹੋ।',
    kn: 'ನಮಸ್ಕಾರ! ನಾನು **NeuroRepair**. *(ಮಾಕ್ ಮೋಡ್)*\n\nನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಗುರುತಿಸಿದ್ದೇನೆ. ನೀವು ಯಾವುದೇ ಭಾಷೆಯಲ್ಲಿ ಕೇಳಬಹುದು ಅಥವಾ ಚಿತ್ರ, ವೀಡಿಯೊ, PDF ಲಗತ್ತಿಸಬಹುದು.',
    ml: 'നമസ്കാരം! ഞാൻ **NeuroRepair** ആണ്. *(മോക്ക് മോഡ്)*\n\nനിങ്ങളുടെ ഭാഷ ഞാൻ സ്വയമേവ തിരിച്ചറിഞ്ഞു. ഏത് ഭാഷയിലും ചോദിക്കാം അല്ലെങ്കിൽ ചിത്രം, വീഡിയോ, PDF എന്നിവ അറ്റാച്ച് ചെയ്യാം.',
    ur: 'السلام علیکم! میں **NeuroRepair** ہوں۔ *(موک موڈ)*\n\nمیں نے آپ کی زبان خود بخود پہچان لی ہے۔ آپ کسی بھی زبان میں بات کر سکتے ہیں یا تصویر، ویڈیو، PDF اور ZIP فائل منسلک کر سکتے ہیں۔',
    ar: 'مرحبًا! أنا **NeuroRepair**. *(وضع المحاكاة)*\n\nلقد تعرفت على لغتك تلقائيًا وتحوّلت الواجهة إلى الاتجاه من اليمين إلى اليسار. يمكنك السؤال بأي لغة أو إرفاق صورة أو فيديو أو ملف PDF أو ZIP.',
    es: '¡Hola! Soy **NeuroRepair**. *(Modo de prueba)*\n\nDetecté tu idioma automáticamente. Puedes escribir en cualquier idioma o adjuntar imágenes, videos, PDF, fotos en vivo o archivos ZIP.',
    fr: 'Bonjour ! Je suis **NeuroRepair**. *(Mode simulation)*\n\nJ’ai détecté votre langue automatiquement. Vous pouvez écrire dans n’importe quelle langue ou joindre des images, vidéos, PDF, photos en direct ou fichiers ZIP.',
    de: 'Hallo! Ich bin **NeuroRepair**. *(Mock-Modus)*\n\nIch habe deine Sprache automatisch erkannt. Du kannst in jeder Sprache schreiben oder Bilder, Videos, PDFs, Live-Fotos oder ZIP-Projekte anhängen.',
    pt: 'Olá! Eu sou o **NeuroRepair**. *(Modo de simulação)*\n\nDetectei seu idioma automaticamente. Você pode conversar em qualquer idioma ou anexar imagens, vídeos, PDFs, fotos ao vivo ou arquivos ZIP.',
    it: 'Ciao! Sono **NeuroRepair**. *(Modalità simulazione)*\n\nHo rilevato automaticamente la tua lingua. Puoi scrivere in qualsiasi lingua o allegare immagini, video, PDF, foto dal vivo o ZIP.',
    ru: 'Привет! Я **NeuroRepair**. *(Демо-режим)*\n\nЯ автоматически определил ваш язык. Вы можете писать на любом языке или прикреплять изображения, видео, PDF, фото и ZIP-архивы.',
    zh: '你好！我是 **NeuroRepair**。*(模拟模式)*\n\n我已自动识别你的语言。你可以使用任何语言提问，或上传图片、视频、PDF、实时照片和 ZIP 项目文件。',
    ja: 'こんにちは！**NeuroRepair** です。*(モックモード)*\n\n言語を自動的に検出しました。どの言語でも質問でき、画像・動画・PDF・ライブ写真・ZIPファイルも添付できます。',
    ko: '안녕하세요! **NeuroRepair**입니다. *(모의 모드)*\n\n언어를 자동으로 감지했습니다. 어떤 언어로든 질문하거나 이미지, 동영상, PDF, 라이브 사진, ZIP 파일을 첨부할 수 있습니다.',
    tr: 'Merhaba! Ben **NeuroRepair**. *(Önizleme modu)*\n\nDilinizi otomatik olarak algıladım. İstediğiniz dilde yazabilir veya resim, video, PDF, canlı fotoğraf ya da ZIP ekleyebilirsiniz.',
    id: 'Halo! Saya **NeuroRepair**. *(Mode simulasi)*\n\nSaya mendeteksi bahasa Anda secara otomatis. Anda dapat bertanya dalam bahasa apa saja atau melampirkan gambar, video, PDF, foto langsung, atau ZIP.',
    vi: 'Xin chào! Tôi là **NeuroRepair**. *(Chế độ mô phỏng)*\n\nTôi đã tự động nhận diện ngôn ngữ của bạn. Bạn có thể hỏi bằng bất kỳ ngôn ngữ nào hoặc đính kèm ảnh, video, PDF, ảnh trực tiếp hoặc tệp ZIP.',
    th: 'สวัสดี! ฉันคือ **NeuroRepair** *(โหมดจำลอง)*\n\nฉันตรวจพบภาษาของคุณโดยอัตโนมัติ คุณสามารถถามเป็นภาษาใดก็ได้ หรือแนบรูปภาพ วิดีโอ PDF ภาพถ่ายสด หรือไฟล์ ZIP ได้เลย',
  };

  if (namesLower.includes('.zip') || /zip|repair|fix my code|bug/.test(lower)) {
    workspaceKind = 'zip-repair';
    response = replyInHindi
      ? 'मैंने प्रोजेक्ट रिपेयर वर्कस्पेस खोल दिया है। **(डेमो/मॉक मोड)**\n\n### संक्षिप्त सारांश\n- **क्या समस्या है:** एक साथ दो अनुरोध आने पर `session` मान `null` हो जाता है और `session.userId` पढ़ने पर एरर आता है।\n- **सुझाया गया बदलाव:** `src/auth/tokenService.ts` में एक छोटा `if (!session)` जाँच जोड़ा गया है।\n- **अगला कदम:** दाईं ओर कोड का अंतर (diff) देखें। जब तक आप मंज़ूरी नहीं देंगे, मूल प्रोजेक्ट नहीं बदला जाएगा।'
      : 'I opened the **ZIP Project Repair** workspace on the right so you can inspect the proposed fix safely. *(Mock development mode — no live code execution occurred.)*\n\n### Summary\n- **What went wrong:** Concurrent refresh calls can receive `null` from `findActiveByHash()`, causing a crash when reading `session.userId`.\n- **Proposed change:** Add a targeted guard in `src/auth/tokenService.ts` returning HTTP `401` (`REFRESH_TOKEN_ROTATED`).\n- **Safety:** Your original project archive is preserved. Review the diff and verification status before approving.';
  } else if (namesLower.match(/\.(pdf|doc|docx|txt|pptx)/) || /pdf|document|summarize|summary/.test(lower)) {
    workspaceKind = 'document';
    response = replyInHindi
      ? 'मैंने **डॉक्यूमेंट वर्कस्पेस** दाईं ओर खोल दिया है। *(मॉक डेटा)*\n\n### मुख्य बिंदु\n- बड़े प्रोजेक्ट को छोटे मॉड्यूल में बाँटने से पेज तेज़ी से खुलता है (`p.1`)।\n- भारी एडिटर और चार्ट को ज़रूरत पड़ने पर लोड करने से स्क्रिप्ट का आकार **1.4 MB से 310 KB** हुआ (`p.4`)।\n- फ़ाइल अपलोड को यूज़र अकाउंट के भीतर सुरक्षित रखा जाना चाहिए (`p.9`)।'
      : 'I opened the **Document Workspace** on the right with page previews and source references. *(Mock preview — connect the backend parser for real PDF extraction.)*\n\n### Key Takeaways\n1. **Progressive disclosure** keeps everyday conversations simple while keeping advanced tools reachable *(Section 1.1, p.1)*.\n2. **Lazy loading** reduced initial bundle size from 1.4 MB to 310 KB *(Figure 2, p.4)*.\n3. **Privacy controls** require explicit confirmation before external AI processing *(Section 4.2, p.9)*.\n\nYou can search inside the document or ask follow-up questions directly here.';
  } else if (namesLower.match(/\.(csv|xlsx|parquet)/) || /dataset|train a model|house price|machine learning|ml/.test(lower)) {
    workspaceKind = 'ml-workspace';
    response = replyInHindi
      ? 'मैंने **AI/ML वर्कस्पेस** खोल दिया है। *(नमूना डेटा — वास्तविक मॉडल प्रशिक्षण के लिए बैकएंड ज़रूरी है)*\n\n- **मशीन लर्निंग (Machine Learning)** का मतलब है कंप्यूटर को उदाहरणों (डेटा) से पैटर्न सीखने देना, ताकि वह नए डेटा पर सही अनुमान लगा सके।\n- जैसे घर के आकार, स्थान और कमरों की संख्या के पिछले आँकड़ों से नए घर की कीमत का अनुमान लगाना।\n- दाईं ओर आप डेटा सारांश, चार्ट और वैकल्पिक उन्नत सेटिंग्स देख सकते हैं।'
      : 'I opened the **AI/ML Development Workspace** on the right. *(Mock development mode — displayed metrics are sample records, not real training runs.)*\n\n### What happens next\n1. Review the dataset summary and missing-value check.\n2. Compare baseline approaches before launching training.\n3. Open **Advanced configuration** only if you want to adjust epochs, learning rate, or splits.\n\nNo paid compute or training job starts without your approval.';
  } else if (/build something|web app|expense tracker|full-stack|create an app/.test(lower)) {
    workspaceKind = 'app-builder';
    response = replyInHindi
      ? 'मैंने **ऐप बिल्डर वर्कस्पेस** दाईं ओर खोल दिया है। *(मॉक प्रीव्यू)*\n\nआपको शुरुआत में भाषा या डेटाबेस चुनने की ज़रूरत नहीं है। मैंने एक सरल योजना, फ़ाइल संरचना और सुरक्षित सैंडबॉक्स प्रीव्यू तैयार किया है।'
      : 'I opened the **Application Builder** workspace on the right with a proposed architecture, starter files, and an isolated sandbox preview. *(Mock development mode.)*\n\nYou do not need to pick frameworks manually — the proposed stack can be adjusted anytime before exporting the starter ZIP or requesting deployment approval.';
  } else if (/research|paper|citation|literature/.test(lower)) {
    workspaceKind = 'research';
    response = replyInHindi
      ? 'मैंने **रिसर्च वर्कस्पेस** दाईं ओर खोल दिया है। *(मॉक सैंपल पेपर)*\n\nसत्यापित स्रोत अंश, AI की व्याख्या और आपके निजी नोट्स अलग-अलग दिखाए गए हैं ताकि जानकारी स्पष्ट और विश्वसनीय रहे।'
      : 'I opened the **Research Workspace** on the right. *(Mock sample citations — no live academic search connected.)*\n\nVerified source excerpts, AI-generated interpretations, and your own research notes are kept visually separate so you can review evidence clearly.';
  } else if (/github|gitlab|repo|repository|code editor/.test(lower)) {
    workspaceKind = 'repository';
    response = 'I opened the **Repository & Code Workspace** on the right. Code opens in **read-only mode** by default, and remote changes (commits or pull requests) always require explicit authorization and approval. *(Mock sample repository.)*';
  } else if (namesLower.match(/\.(mp4|webm|mov|m4v|mkv|avi)/)) {
    response = replyInHindi
      ? `आपका वीडियो (${attachmentNames.join(', ')}) लोकल प्रीव्यू में अटैच हो गया है। *(मॉक डेवलपमेंट मोड)*\n\nआप इसे चैट में ही चला (play) सकते हैं। वास्तविक वीडियो विश्लेषण, फ़्रेम समझ और ऑडियो ट्रांसक्रिप्शन तब उपलब्ध होगा जब बैकएंड मीडिया प्रोसेसिंग सेवा जुड़ जाएगी।`
      : `Your video (**${attachmentNames.join(', ')}**) is attached with local preview playback. *(Mock development mode — real video frame analysis and audio transcription require the backend media service.)*\n\nYou can play it right inside the conversation thread or ask follow-up questions about what you want analyzed.`;
  } else if (namesLower.match(/\.(png|jpg|jpeg|webp|gif|heic|heif|bmp|svg)/)) {
    const isLive = namesLower.includes('live-photo-');
    response = replyInHindi
      ? `आपकी ${isLive ? 'लाइव फ़ोटो' : 'इमेज'} (${attachmentNames.join(', ')}) सुरक्षित रूप से लोकल प्रीव्यू में अटैच हो गई है। *(मॉक डेवलपमेंट मोड)*\n\nआप इसे क्लिक करके बड़ा करके देख सकते हैं। वास्तविक OCR, ऑब्जेक्ट पहचान या विज़ुअल विश्लेषण के लिए बैकएंड विज़न API जुड़ने पर यह सीधे काम करेगा।`
      : `Your ${isLive ? '**live photo**' : '**image**'} (**${attachmentNames.join(', ')}**) is attached in local preview mode. *(Mock development mode — real OCR and visual analysis require the backend vision service.)*\n\nClick the thumbnail anytime to inspect it full-size, or describe what you want extracted or explained.`;
  } else if (GENERAL_MULTILINGUAL[lang]) {
    response = GENERAL_MULTILINGUAL[lang];
  } else {
    response = `Here is a quick response in **mock development mode** *(connect the FastAPI backend or configure server-side AI to receive live answers)*:\n\nYou asked:\n> ${prompt.slice(0, 220)}\n\nI automatically adapt to whichever language you write in — and I can help with images, live photos, videos, PDFs, ZIP project repairs, apps, datasets, or research.\n\n\`\`\`text\nTip: Just type in any language — NeuroRepair switches automatically.\n\`\`\``;
  }

  onEvent({ type: 'status', statusText: 'Preparing response...' });
  await delay(260, signal);

  if (workspaceKind !== 'none') {
    onEvent({ type: 'workspace', workspaceKind });
  }

  onEvent({ type: 'status', statusText: 'Generating response (mock mode)...' });

  // Stream word chunks smoothly
  const tokens = response.split(/(\s+)/);
  for (let i = 0; i < tokens.length; i += 3) {
    if (signal.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }
    const chunk = tokens.slice(i, i + 3).join('');
    onEvent({ type: 'delta', text: chunk });
    await delay(28, signal);
  }

  onEvent({ type: 'done' });
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Cancelled', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
