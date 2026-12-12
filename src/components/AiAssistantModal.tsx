import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ThemeMode } from '../App';
import { OperasionalMap, ToastType } from '../types/anteng';
import { buildWhatsAppSendUrl, salinTeksClipboard } from '../utils/anteng';
import { askOperationalAssistant } from '../utils/gemini';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'error';
  text: string;
}

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  petugasNama: string;
  roleLabel: string;
  theme: ThemeMode;
  dataOperasional?: OperasionalMap;
  showToast: (msg: string, type?: ToastType) => void;
}

const QUICK_PROMPTS = [
  {
    id: 'ringkasan',
    label: 'Ringkasan Shift Hari Ini',
    icon: FileText,
    prompt:
      'Buatkan ringkasan singkat operasional hari ini berdasarkan data yang tercatat di perangkat ini (jumlah rit, penumpang, setoran jika ada, dan catatan penting).',
  },
  {
    id: 'wa',
    label: 'Buat Draft WA Rapi',
    icon: Send,
    prompt:
      'Susunkan draf laporan operasional siap kirim ke WhatsApp Group berdasarkan data hari ini untuk role saya saat ini. Gunakan format ringkas dan rapi.',
  },
  {
    id: 'anomali',
    label: 'Cek Kendala & Gagal Kirim',
    icon: AlertTriangle,
    prompt:
      'Periksa apakah ada laporan berstatus GAGAL_KIRIM, PENDING, kendala operasional, atau hal yang perlu segera ditindaklanjuti dari data hari ini.',
  },
] as const;

export function AiAssistantModal({
  open,
  onClose,
  petugasNama,
  roleLabel,
  theme,
  dataOperasional,
  showToast,
}: AiAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, loading]);

  if (!open) return null;

  const isNight = theme === 'night';

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askOperationalAssistant({
        prompt: trimmed,
        previousInteractionId: interactionId,
        role: roleLabel,
        petugasNama,
        dataOperasional,
      });
      setInteractionId(res.interactionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.text,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungi Asisten Gemini AI.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'error',
          text: msg,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleReset = () => {
    setMessages([]);
    setInteractionId(undefined);
    setInput('');
  };

  const handleCopy = async (id: string, text: string) => {
    const ok = await salinTeksClipboard(text);
    if (ok) {
      setCopiedId(id);
      showToast('Jawaban AI disalin ke clipboard.', 'ok');
      setTimeout(() => setCopiedId(null), 2200);
    } else {
      showToast('Gagal menyalin teks.', 'warn');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Asisten AI ANTENG"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-lg h-[86vh] sm:h-[640px] rounded-t-3xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden ${
          isNight
            ? 'bg-[#0b1526] border-[#264268] text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#005ea6] to-[#0077cc] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ffd028] text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">
                Asisten AI ANTENG
              </h2>
              <p className="text-[11px] text-sky-100 truncate">
                {roleLabel} · {petugasNama || 'Petugas'} · Gemini 4 Hydrogen
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                title="Mulai percakapan baru"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                aria-label="Reset percakapan"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              aria-label="Tutup Asisten AI"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Actions */}
        <div
          className={`px-3.5 py-2.5 border-b flex gap-2 overflow-x-auto shrink-0 ${
            isNight ? 'bg-[#08101e] border-[#1c3252]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          {QUICK_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                disabled={loading}
                onClick={() => void sendPrompt(item.prompt)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition-colors cursor-pointer disabled:opacity-50 ${
                  isNight
                    ? 'bg-[#12223a] border-[#294872] text-sky-200 hover:bg-[#183052]'
                    : 'bg-white border-sky-200 text-[#005ea6] hover:bg-sky-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div
              className={`rounded-2xl border p-4 text-xs sm:text-sm space-y-2 ${
                isNight
                  ? 'bg-[#101e34] border-[#213a5f] text-slate-300'
                  : 'bg-sky-50/70 border-sky-200 text-slate-700'
              }`}
            >
              <p className="font-extrabold text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#ffd028]" />
                Siap membantu operasional hari ini
              </p>
              <p className="leading-relaxed">
                Asisten ini membaca catatan lokal hari ini di perangkat Anda (Timer, PPA,
                Pramujasa, Kasir, dan PPT) untuk membuat ringkasan shift, draf laporan
                WhatsApp, serta mendeteksi kendala atau status gagal kirim.
              </p>
              <p className="text-[11px] opacity-80">
                Pilih tombol cepat di atas atau ketik pertanyaan Anda di bawah.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#005ea6] text-white font-semibold rounded-br-sm'
                      : msg.sender === 'error'
                      ? 'bg-red-950/90 border border-red-500 text-red-100 rounded-bl-sm'
                      : isNight
                      ? 'bg-[#13233c] border border-[#28456e] text-slate-100 rounded-bl-sm'
                      : 'bg-slate-100 border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.sender === 'assistant' && (
                  <div className="flex items-center gap-2 mt-1.5 pl-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.text)}
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg border cursor-pointer ${
                        isNight
                          ? 'bg-[#101e34] border-[#264268] text-sky-300 hover:bg-[#172b4a]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === msg.id ? 'Tersalin' : 'Salin'}
                    </button>
                    <a
                      href={buildWhatsAppSendUrl(msg.text)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-[#25D366] hover:bg-emerald-600 text-white no-underline"
                    >
                      <Send className="w-3 h-3" />
                      Kirim WA
                    </a>
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs font-bold text-sky-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Menganalisa data operasional...
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className={`p-3 border-t flex items-center gap-2 shrink-0 ${
            isNight ? 'bg-[#08101e] border-[#1c3252]' : 'bg-white border-slate-200'
          }`}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya total setoran, rit, atau kendala..."
            disabled={loading}
            className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#005ea6] ${
              isNight
                ? 'bg-[#101e34] border-[#27446d] text-white placeholder:text-slate-400'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
            }`}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Kirim pertanyaan ke AI"
            className="px-3.5 py-2.5 rounded-xl bg-[#ffd028] hover:bg-[#ffc800] disabled:opacity-50 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Kirim</span>
          </button>
        </form>
      </div>
    </div>
  );
}
