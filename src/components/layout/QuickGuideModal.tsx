import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Code2,
  FlaskConical,
  Home,
  MessageSquare,
  Wrench,
} from 'lucide-react';
import { Modal } from '../ui/Primitives';
import { useUiStore } from '../../stores/uiStore';

interface GuideItem {
  icon: React.ElementType;
  titleEn: string;
  titleHi: string;
  descEn: string;
  descHi: string;
  to: string;
}

const GUIDE_PAGES: GuideItem[] = [
  {
    icon: Home,
    titleEn: 'Overview',
    titleHi: 'अवलोकन (होम)',
    descEn: 'Your home base: quick actions, weekly chart, and bugs waiting for review.',
    descHi: 'आपका होम पेज: आसान शॉर्टकट, साप्ताहिक ग्राफ और रिव्यू के लिए पेंडिंग बग्स।',
    to: '/dashboard',
  },
  {
    icon: MessageSquare,
    titleEn: 'AI Assistant (Live AI)',
    titleHi: 'एआई सहायक (लाइव AI)',
    descEn: 'Ask coding or study questions, paste errors, or attach files for instant help.',
    descHi: 'कोडिंग या पढ़ाई के सवाल पूछें, एरर पेस्ट करें या फ़ाइल जोड़कर तुरंत मदद पाएं।',
    to: '/assistant',
  },
  {
    icon: Code2,
    titleEn: 'Engineering Editor',
    titleHi: 'कोड एडिटर',
    descEn: 'Browse project files like VS Code and click "Explain file with AI" to learn them.',
    descHi: 'VS Code की तरह फ़ाइलें खोलें और "Explain file with AI" से कोड समझें।',
    to: '/engineering',
  },
  {
    icon: Wrench,
    titleEn: 'Bug Repair (Main feature)',
    titleHi: 'बग रिपेयर (मुख्य फ़ीचर)',
    descEn: 'Submit a bug, see where and why it broke, inspect red/green diff, and approve.',
    descHi: 'बग डालें, जानें कहां और क्यों टूटा, लाल/हरा diff देखें और मंज़ूरी दें।',
    to: '/bug-repair/NR-1042',
  },
  {
    icon: FlaskConical,
    titleEn: 'AI/ML Lab',
    titleHi: 'एआई/एमएल लैब',
    descEn: 'Compare sample model runs, loss curves, and accuracy metrics.',
    descHi: 'मॉडल रन, लॉस ग्राफ और एक्यूरेसी मेट्रिक्स की तुलना करें।',
    to: '/ml-lab',
  },
  {
    icon: BookOpen,
    titleEn: 'Research & History',
    titleHi: 'शोध और इतिहास',
    descEn: 'Keep research notes and quickly reopen past repairs or AI chats.',
    descHi: 'रिसर्च नोट्स रखें और पुराने रिपेयर या चैट फिर से खोलें।',
    to: '/research',
  },
];

export function QuickGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const locale = useUiStore((s) => s.locale);
  const hi = locale === 'hi';

  const handleJump = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={hi ? 'NeuroRepair कैसे इस्तेमाल करें?' : 'How NeuroRepair works'}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
          {hi
            ? 'यह प्लेटफ़ॉर्म आपको कोड समझने, बग ढूंढने और सुरक्षित बदलाव करने में मदद करता है। कोई भी कार्ड चुनकर सीधे शुरू करें।'
            : 'NeuroRepair helps you understand code, find bugs, and safely review minimal fixes. Click any section below to jump straight in.'}
        </p>

        {/* Simple 3-step loop */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            {
              step: '1',
              title: hi ? 'समझें' : 'Understand',
              body: hi ? 'बग बताएं या फ़ाइल खोलें' : 'Report a bug or open a file',
            },
            {
              step: '2',
              title: hi ? 'बदलाव देखें' : 'Inspect fix',
              body: hi ? 'लाल (-) और हरा (+) diff देखें' : 'Check red (-) & green (+) diff',
            },
            {
              step: '3',
              title: hi ? 'मंज़ूरी दें' : 'You approve',
              body: hi ? 'सही लगे तभी Accept करें' : 'Nothing applies without you',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-3"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[var(--nr-primary-bg)] text-[var(--nr-primary-fg)] text-[11px] font-semibold flex items-center justify-center tabular-nums">
                  {item.step}
                </span>
                <span className="text-xs font-semibold text-[var(--nr-fg)]">{item.title}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--nr-fg-muted)]">{item.body}</p>
            </div>
          ))}
        </div>

        {/* Clickable page cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {GUIDE_PAGES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleJump(item.to)}
                className="group text-left rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] hover:border-[var(--nr-border-strong)] hover:bg-[var(--nr-surface-hover)] p-3.5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--nr-fg)]">
                    <Icon className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] group-hover:text-[var(--nr-fg)]" />
                    {hi ? item.titleHi : item.titleEn}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--nr-fg-muted)] leading-relaxed">
                  {hi ? item.descHi : item.descEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Clear live vs sample note */}
        <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] px-3.5 py-2.5 text-[11px] text-[var(--nr-fg-muted)] leading-relaxed">
          <strong className="text-[var(--nr-fg-secondary)]">
            {hi ? 'क्या असली है vs नमूना: ' : 'Live vs sample: '}
          </strong>
          {hi
            ? 'AI Assistant, Code Explanation और Bug Repair विश्लेषण असली Gemini AI से चलते हैं। डैशबोर्ड ग्राफ़, सैंपल बग्स और रोल स्विचर डेमो के लिए आपके ब्राउज़र में हैं।'
            : 'AI Assistant chat, code explanation, and bug repair analysis call the live Gemini backend. Dashboard charts, sample records, and the role switcher are local demo data.'}
        </div>
      </div>
    </Modal>
  );
}
