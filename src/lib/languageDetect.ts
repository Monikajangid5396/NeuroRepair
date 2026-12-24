export interface LanguageMeta {
  code: string;
  nativeName: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', dir: 'ltr' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', dir: 'ltr' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', dir: 'ltr' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', dir: 'ltr' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', dir: 'ltr' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', dir: 'ltr' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', dir: 'ltr' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr' },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', dir: 'ltr' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', dir: 'ltr' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', dir: 'ltr' },
] as const;

const SUPPORTED_CODE_SET = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
const RTL_CODES = new Set(['ar', 'ur', 'fa', 'he']);

export function isRtlLocale(code: string): boolean {
  const base = (code || 'en').toLowerCase().split(/[-_]/)[0];
  return RTL_CODES.has(base);
}

export function normalizeLocaleCode(raw?: string | null): string {
  if (!raw) return 'en';
  const base = raw.toLowerCase().trim().split(/[-_]/)[0];
  return SUPPORTED_CODE_SET.has(base) ? base : 'en';
}

export function detectBrowserLocale(candidates?: readonly string[]): string {
  const list =
    candidates ??
    (typeof navigator !== 'undefined'
      ? [...(navigator.languages ?? []), navigator.language].filter(Boolean)
      : []);

  for (const tag of list) {
    const base = tag.toLowerCase().trim().split(/[-_]/)[0];
    if (SUPPORTED_CODE_SET.has(base)) {
      return base;
    }
  }
  return 'en';
}

export function getLanguageMeta(code: string): LanguageMeta {
  const normalized = normalizeLocaleCode(code);
  return SUPPORTED_LANGUAGES.find((l) => l.code === normalized) ?? SUPPORTED_LANGUAGES[0];
}

const LATIN_LEXICON: ReadonlyArray<{ code: string; patterns: RegExp }> = [
  {
    code: 'hi',
    patterns:
      /\b(kya|hai|hain|nahi|nahin|mujhe|mera|meri|mere|tum|tumne|aap|kaise|kaisa|kaisi|karo|karna|karne|batao|bata|chahiye|raha|rahi|rahe|aur|mein|me|isko|ismein|iska|iski|yeh|ye|woh|wo|bahut|accha|achha|thik|theek|samjhao|samjha|bhejo|dekho|saari|sab|yaar|bhai|dost)\b/gi,
  },
  {
    code: 'es',
    patterns:
      /\b(hola|gracias|por favor|cómo|como|estás|estas|qué|que|puedes|ayuda|archivo|código|codigo|buenos|buenas|días|noches|quiero|necesito|para|con|una|uno|esto|explica|resumen)\b/gi,
  },
  {
    code: 'fr',
    patterns:
      /\b(bonjour|salut|merci|comment|pouvez|vous|aider|fichier|avec|pour|très|tres|est|suis|mon|ma|mes|cette|explique|résumé|resume|sil vous plait|s'il vous plaît|besoin|veux)\b/gi,
  },
  {
    code: 'de',
    patterns:
      /\b(hallo|guten|danke|bitte|kannst|wie|ich|mein|meine|datei|hilfe|und|oder|nicht|erkläre|erklare|zusammenfassung|brauche|möchte|mochte|für|fur|mit|das|ist)\b/gi,
  },
  {
    code: 'pt',
    patterns:
      /\b(olá|ola|obrigado|obrigada|você|voce|ajuda|arquivo|pode|não|nao|código|codigo|como|preciso|quero|resumo|explica|isso|para|com|bom dia|boa noite)\b/gi,
  },
  {
    code: 'it',
    patterns:
      /\b(ciao|grazie|come|puoi|aiuto|questo|questa|molto|sono|per favore|file|spiega|riassunto|voglio|ho bisogno|buongiorno|buonasera|codice|con)\b/gi,
  },
  {
    code: 'tr',
    patterns:
      /\b(merhaba|teşekkür|tesekkur|nasıl|nasil|yardım|yardim|dosya|lütfen|lutfen|için|icin|benim|kod|açıkla|acikla|özet|ozet|istiyorum|bu|ve)\b/gi,
  },
  {
    code: 'id',
    patterns:
      /\b(halo|terima kasih|bagaimana|bantu|saya|tolong|bisa|apa|tidak|jelaskan|ringkas|berkas|kode|ini|dan|untuk|mau|butuh)\b/gi,
  },
  {
    code: 'vi',
    patterns:
      /\b(xin chào|cảm ơn|giúp|tôi|không|của|bạn|làm|này|giải thích|tóm tắt|tệp|mã|hãy|cần|muốn)\b/gi,
  },
];

const UNIQUE_DIACRITIC_HINTS: ReadonlyArray<{ code: string; regex: RegExp }> = [
  { code: 'vi', regex: /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i },
  { code: 'tr', regex: /[ğışĞİŞ]/ },
  { code: 'es', regex: /[¿¡ñÑ]/ },
  { code: 'pt', regex: /[ãõÃÕ]/ },
  { code: 'de', regex: /[ßäöüÄÖÜ]/ },
  { code: 'fr', regex: /[çœæÇŒÆ]/ },
];

/**
 * Automatically detects the user's message language from Unicode script,
 * diacritics, or lightweight lexical scoring (including romanized Hinglish).
 */
export function detectMessageLanguage(text: string, fallback: string = 'en'): string {
  const sample = (text || '').trim();
  if (!sample) return normalizeLocaleCode(fallback);

  // 1. Check explicit script blocks
  if (/[\u0980-\u09FF]/.test(sample)) return 'bn'; // Bengali
  if (/[\u0A00-\u0A7F]/.test(sample)) return 'pa'; // Punjabi (Gurmukhi)
  if (/[\u0A80-\u0AFF]/.test(sample)) return 'gu'; // Gujarati
  if (/[\u0B80-\u0BFF]/.test(sample)) return 'ta'; // Tamil
  if (/[\u0C00-\u0C7F]/.test(sample)) return 'te'; // Telugu
  if (/[\u0C80-\u0CFF]/.test(sample)) return 'kn'; // Kannada
  if (/[\u0D00-\u0D7F]/.test(sample)) return 'ml'; // Malayalam
  if (/[\u0E00-\u0E7F]/.test(sample)) return 'th'; // Thai
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(sample)) return 'ko'; // Korean
  if (/[\u3040-\u30FF]/.test(sample)) return 'ja'; // Japanese (Hiragana/Katakana)
  if (/[\u4E00-\u9FFF]/.test(sample)) return 'zh'; // Chinese
  if (/[\u0400-\u04FF]/.test(sample)) return 'ru'; // Russian / Cyrillic

  // Devanagari: distinguish Marathi vs Hindi
  if (/[\u0900-\u097F]/.test(sample)) {
    if (/(आहे|नाही|तुम्ही|मला|कसे|करा|आपण|माझ्या|मराठी)/.test(sample)) {
      return 'mr';
    }
    return 'hi';
  }

  // Arabic script: distinguish Urdu vs Arabic
  if (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF]/.test(sample)) {
    if (/[ٹڈڑںےہھپچژگ]/.test(sample) || /(کیا|نہیں|ہے|میں|میرا|آپ|کیسے|اردو)/.test(sample)) {
      return 'ur';
    }
    return 'ar';
  }

  // 2. Check explicit language name requests ("reply in spanish", "in tamil", etc.)
  const lower = sample.toLowerCase();
  if (/\b(in hindi|hindi mein|हिंदी में|हिन्दी में)\b/.test(lower)) return 'hi';
  if (/\b(in spanish|en español)\b/.test(lower)) return 'es';
  if (/\b(in french|en français)\b/.test(lower)) return 'fr';
  if (/\b(in german|auf deutsch)\b/.test(lower)) return 'de';
  if (/\b(in arabic|بالعربية)\b/.test(lower)) return 'ar';
  if (/\b(in japanese|日本語で)\b/.test(lower)) return 'ja';
  if (/\b(in chinese|用中文)\b/.test(lower)) return 'zh';
  if (/\b(in korean|한국어로)\b/.test(lower)) return 'ko';
  if (/\b(in russian|по-русски)\b/.test(lower)) return 'ru';
  if (/\b(in bengali|বাংলায়)\b/.test(lower)) return 'bn';
  if (/\b(in tamil|தமிழில்)\b/.test(lower)) return 'ta';
  if (/\b(in telugu|తెలుగులో)\b/.test(lower)) return 'te';
  if (/\b(in marathi|मराठीत)\b/.test(lower)) return 'mr';
  if (/\b(in gujarati|ગુજરાતીમાં)\b/.test(lower)) return 'gu';
  if (/\b(in punjabi|ਪੰਜਾਬੀ ਵਿੱਚ)\b/.test(lower)) return 'pa';
  if (/\b(in urdu|اردو میں)\b/.test(lower)) return 'ur';

  // 3. Unique Latin diacritics (high precision)
  for (const hint of UNIQUE_DIACRITIC_HINTS) {
    if (hint.regex.test(sample)) {
      return hint.code;
    }
  }

  // 4. Lightweight lexical scoring for Latin-script languages & Hinglish
  let bestCode = '';
  let bestScore = 0;

  for (const entry of LATIN_LEXICON) {
    const matches = sample.match(entry.patterns);
    const score = matches ? matches.length : 0;
    if (score > bestScore) {
      bestScore = score;
      bestCode = entry.code;
    }
  }

  if (bestScore >= 2 || (bestScore === 1 && sample.split(/\s+/).length <= 4)) {
    return bestCode;
  }

  return normalizeLocaleCode(fallback);
}
