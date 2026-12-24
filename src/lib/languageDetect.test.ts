import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  detectBrowserLocale,
  detectMessageLanguage,
  isRtlLocale,
} from './languageDetect';
import { t } from './i18n';

test('detectBrowserLocale matches supported world and Indian languages and falls back to en', () => {
  assert.equal(detectBrowserLocale(['hi-IN', 'en-US']), 'hi');
  assert.equal(detectBrowserLocale(['es-MX', 'en']), 'es');
  assert.equal(detectBrowserLocale(['ar-SA']), 'ar');
  assert.equal(detectBrowserLocale(['ja-JP']), 'ja');
  assert.equal(detectBrowserLocale(['ta-IN']), 'ta');
  assert.equal(detectBrowserLocale(['xx-YY']), 'en');
  assert.equal(SUPPORTED_LANGUAGES.length >= 25, true);
});

test('detectMessageLanguage detects Indian scripts, world scripts, Hinglish, and European languages', () => {
  assert.equal(detectMessageLanguage('नमस्ते, मुझे कोड समझाइए'), 'hi');
  assert.equal(detectMessageLanguage('मला माझा कोड समजून घ्यायचा आहे'), 'mr');
  assert.equal(detectMessageLanguage('নমস্কার, আমার কোড দেখুন'), 'bn');
  assert.equal(detectMessageLanguage('வணக்கம், என் கோடை பாருங்கள்'), 'ta');
  assert.equal(detectMessageLanguage('నమస్కారం, నా కోడ్ చూడండి'), 'te');
  assert.equal(detectMessageLanguage('નમસ્તે, મને મદદ કરો'), 'gu');
  assert.equal(detectMessageLanguage('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਮਦਦ ਕਰੋ'), 'pa');
  assert.equal(detectMessageLanguage('ನಮಸ್ಕಾರ, ನನಗೆ ಸಹಾಯ ಮಾಡಿ'), 'kn');
  assert.equal(detectMessageLanguage('നമസ്കാരം, എന്നെ സഹായിക്കൂ'), 'ml');
  assert.equal(detectMessageLanguage('مرحبا كيف يمكنك مساعدتي اليوم'), 'ar');
  assert.equal(detectMessageLanguage('السلام علیکم آپ کیسے ہیں کیا حال ہے'), 'ur');
  assert.equal(detectMessageLanguage('こんにちは、コードを確認してください'), 'ja');
  assert.equal(detectMessageLanguage('你好，请帮我分析这个文件'), 'zh');
  assert.equal(detectMessageLanguage('안녕하세요, 이 코드를 설명해 주세요'), 'ko');
  assert.equal(detectMessageLanguage('Привет, помоги мне исправить код'), 'ru');
  assert.equal(detectMessageLanguage('สวัสดี ช่วยฉันอธิบายโค้ดนี้หน่อย'), 'th');

  // Hinglish & Latin-script languages
  assert.equal(detectMessageLanguage('hey mujhe ye batao kaise kaam karta hai'), 'hi');
  assert.equal(detectMessageLanguage('hola gracias puedes ayudarme con este código'), 'es');
  assert.equal(detectMessageLanguage('bonjour merci pouvez vous m aider'), 'fr');
  assert.equal(detectMessageLanguage('hallo danke kannst du mir bitte helfen'), 'de');
  assert.equal(detectMessageLanguage('olá obrigado você pode ajudar com isso'), 'pt');
  assert.equal(detectMessageLanguage('merhaba teşekkürler nasıl yardım edersin'), 'tr');
  assert.equal(detectMessageLanguage('xin chào cảm ơn bạn giúp tôi'), 'vi');
});

test('isRtlLocale flags Arabic and Urdu as right-to-left', () => {
  assert.equal(isRtlLocale('ar'), true);
  assert.equal(isRtlLocale('ar-EG'), true);
  assert.equal(isRtlLocale('ur'), true);
  assert.equal(isRtlLocale('en'), false);
  assert.equal(isRtlLocale('hi'), false);
  assert.equal(isRtlLocale('ja'), false);
});

test('i18n resolves multiple world and Indian languages with English fallback', () => {
  assert.equal(t('es', 'home.heading'), '¿Cómo puedo ayudarte hoy?');
  assert.equal(t('fr', 'home.send'), 'Envoyer');
  assert.equal(t('ar', 'home.heading'), 'كيف يمكنني مساعدتك اليوم؟');
  assert.equal(t('ja', 'sidebar.newChat'), '新しいチャット');
  assert.equal(t('bn', 'home.send'), 'পাঠান');
  assert.equal(t('ta', 'sidebar.newChat'), 'புதிய உரையாடல்');
  assert.equal(t('es', 'nonexistent.missing'), 'nonexistent.missing');
  assert.equal(t('ja', 'action.cancel'), 'Cancel'); // safe fallback to English
});
