import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Check,
  Mic,
  MicOff,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { MasterHalteItem } from '../types/anteng';
import { ParsedPramujasaVoice, parsePramujasaVoiceInput } from '../utils/pramujasaVoiceParser';

interface VoiceInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  halteSearah: MasterHalteItem[];
  currentHalteId: string;
  onApplyParsedData: (data: ParsedPramujasaVoice) => void;
  showToast: (msg: string, type?: '' | 'ok' | 'warn' | 'err') => void;
}

// Interface standar SpeechRecognition Web API
interface IWindowSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

export function VoiceInputModal({
  isOpen,
  onClose,
  halteSearah,
  currentHalteId,
  onApplyParsedData,
  showToast,
}: VoiceInputModalProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [parsedData, setParsedData] = useState<ParsedPramujasaVoice | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);

  const recognitionRef = useRef<IWindowSpeechRecognition | null>(null);

  const isSupported = useCallback(() => {
    return (
      typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    );
  }, []);

  // Update parsed data whenever transcript changes
  useEffect(() => {
    const fullText = (transcript + ' ' + interimText).trim();
    if (fullText) {
      const parsed = parsePramujasaVoiceInput(fullText, halteSearah, currentHalteId);
      setParsedData(parsed);
    } else {
      setParsedData(null);
    }
  }, [transcript, interimText, halteSearah, currentHalteId]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported()) {
      setSpeechSupported(false);
      showToast('Browser ini belum mendukung Web Speech API.', 'warn');
      return;
    }

    setMicPermissionError(null);
    setTranscript('');
    setInterimText('');

    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    try {
      const recognition = new SpeechRecognitionClass() as IWindowSpeechRecognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'id-ID';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let finalStr = '';
        let interimStr = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalStr += item[0].transcript + ' ';
          } else {
            interimStr += item[0].transcript;
          }
        }

        if (finalStr) {
          setTranscript((prev) => (prev + ' ' + finalStr).trim());
        }
        setInterimText(interimStr);
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicPermissionError(
            'Izin mikrofon belum diberikan. Silakan izinkan akses mikrofon di browser.'
          );
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setMicPermissionError('Gagal mengaktifkan mikrofon: ' + (err?.message || 'Error'));
      setIsListening(false);
    }
  }, [isSupported, showToast]);

  // Otomatis mulai mendengarkan saat modal dibuka
  useEffect(() => {
    if (isOpen) {
      if (isSupported()) {
        startListening();
      } else {
        setSpeechSupported(false);
      }
    } else {
      stopListening();
    }

    return () => {
      stopListening();
    };
  }, [isOpen, isSupported, startListening, stopListening]);

  if (!isOpen) return null;

  const handleApply = () => {
    if (parsedData) {
      onApplyParsedData(parsedData);
      showToast('Data suara berhasil diterapkan ke form!', 'ok');
      onClose();
    } else {
      showToast('Belum ada data suara yang dikenali.', 'warn');
    }
  };

  const handleApplySample = (sample: string) => {
    setTranscript(sample);
    setInterimText('');
  };

  const fullLiveText = (transcript + ' ' + interimText).trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Modal */}
        <div className="px-5 py-4 bg-linear-to-r from-[#005ea6] via-[#0284c7] to-[#0ea5e9] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-white/20 text-white shadow-xs">
              <Mic className="w-5 h-5 text-sky-100 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight">Input Suara Pramujasa</h3>
              <p className="text-xs text-sky-100 font-medium">
                Katakan data penumpang, halte, atau turun secara langsung.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Tombol Utama Mic Besar */}
          <div className="flex flex-col items-center justify-center py-3 bg-slate-50 rounded-2xl border-2 border-slate-200">
            <div className="relative mb-2">
              {isListening && (
                <div className="absolute inset-0 rounded-full bg-rose-500/25 animate-ping" />
              )}
              <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={`relative w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ${
                  isListening
                    ? 'bg-linear-to-tr from-rose-600 to-red-500 text-white ring-4 ring-rose-200'
                    : 'bg-linear-to-tr from-[#005ea6] to-sky-500 text-white hover:brightness-110'
                }`}
                title={isListening ? 'Ketuk untuk berhenti bicara' : 'Ketuk untuk mulai bicara'}
              >
                {isListening ? (
                  <Mic className="w-9 h-9 animate-bounce" />
                ) : (
                  <MicOff className="w-8 h-8 opacity-90" />
                )}
              </button>
            </div>

            <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              {isListening ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  Mendengarkan Bahasa Indonesia...
                </>
              ) : (
                'Mikrofon Berhenti · Ketuk untuk Mulai'
              )}
            </span>
          </div>

          {/* Notifikasi jika permission error atau tidak didukung */}
          {!speechSupported && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs font-bold text-amber-900 space-y-1">
              <p>⚠️ Browser ini tidak mendukung Web Speech API secara langsung.</p>
              <p className="text-[11px] text-amber-800">
                Gunakan browser Google Chrome di Android atau gunakan mikrofon bawaan keyboard perangkat Anda.
              </p>
            </div>
          )}

          {micPermissionError && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs font-bold text-rose-900">
              ⚠️ {micPermissionError}
            </div>
          )}

          {/* Box Transkrip Langsung */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-blue-600" /> Teks yang Terdengar
              </span>
              {fullLiveText && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    setInterimText('');
                  }}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-800 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" /> Bersihkan
                </button>
              )}
            </div>

            <div className="min-h-14 max-h-24 overflow-y-auto text-sm font-bold text-slate-800 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              {fullLiveText ? (
                <span>{fullLiveText}</span>
              ) : (
                <span className="text-slate-400 font-normal italic">
                  Silakan bicara sekarang... (contoh: "Tunai umum dua pelajar satu turun tiga")
                </span>
              )}
            </div>
          </div>

          {/* Ringkasan Data yang Dikenali (Chips) */}
          <div className="rounded-2xl border-2 border-blue-200 bg-sky-50/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#005ea6] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Data yang Berhasil Dikenali
              </span>
              <span className="text-[11px] font-extrabold text-blue-900">
                {parsedData?.detectedSummaries.length || 0} item
              </span>
            </div>

            {parsedData && parsedData.detectedSummaries.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {parsedData.detectedSummaries.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-950 font-black text-xs shadow-2xs"
                  >
                    <Check className="w-3 h-3 text-emerald-600" />
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 font-medium italic pt-1">
                Belum ada parameter tiket atau halte yang terdeteksi dari suara.
              </p>
            )}
          </div>

          {/* Contoh Perintah Cepat */}
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-500" /> Contoh Ucapan Cepat (Ketuk untuk Uji):
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                'tunai umum dua pelajar satu turun tiga',
                'nontunai umum dua buruh satu',
                'turun lima transit dua',
                'halte berikutnya turun dua',
                'manual umum satu karcis sobek',
                'ppt pelajar dua',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleApplySample(sample)}
                  className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors cursor-pointer text-left"
                >
                  "{sample}"
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-black text-xs shadow-xs cursor-pointer"
          >
            Batal
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={!parsedData || parsedData.detectedSummaries.length === 0}
            className="px-5 py-2.5 rounded-xl bg-[#005ea6] hover:bg-[#004e8a] disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Terapkan ke Form</span>
          </button>
        </div>
      </div>
    </div>
  );
}
