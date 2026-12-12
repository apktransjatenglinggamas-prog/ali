import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

let envLoaded = false;

function ensureEnvLoaded(): void {
  if (envLoaded) return;
  envLoaded = true;
  const cwd = process.cwd();
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(cwd, filename);
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, override: false });
    }
  }
}

function getApiKey(): string | null {
  ensureEnvLoaded();
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function createClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new GeminiConfigError(
      'GEMINI_API_KEY belum dikonfigurasi. Tambahkan GEMINI_API_KEY pada file .env atau environment server.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export interface AssistantRequestPayload {
  prompt: string;
  previousInteractionId?: string;
  role?: string;
  petugasNama?: string;
  tanggal?: string;
  operationalContext?: unknown;
}

export interface AssistantResponsePayload {
  interactionId: string;
  text: string;
  model: string;
}

export interface LostFoundCandidateInput {
  id: string;
  barang: string;
  lambung: string;
  tgl: string;
  status: string;
  lokasi?: string;
  kategori?: string;
}

export interface LostFoundMatchRequestPayload {
  query: string;
  items: LostFoundCandidateInput[];
}

export interface LostFoundMatchItem {
  id: string;
  skor: 'TINGGI' | 'SEDANG' | 'RENDAH';
  alasan: string;
}

export interface LostFoundMatchResponsePayload {
  ringkasan: string;
  matches: LostFoundMatchItem[];
  model: string;
}

const ASSISTANT_SYSTEM_INSTRUCTION = [
  'Kamu adalah Asisten Operasional AI untuk aplikasi TEMAN ANTENG (Teknologi Manajemen Transjateng).',
  'Bantu petugas lapangan BRT Trans Jateng (Timer, PPA, Pramujasa, Kasir, dan PPT) menganalisa data operasional hari ini, merangkum shift, mendeteksi anomali (status GAGAL_KIRIM, PENDING, keterlambatan headway, selisih data), dan menyusun draf laporan WhatsApp yang rapi.',
  'Aturan ketat:',
  '1. Selalu jawab dalam Bahasa Indonesia yang ringkas, jelas, dan profesional untuk petugas lapangan.',
  '2. Gunakan HANYA angka, armada (noLambung), rit, halte, dan nominal Rupiah yang ada pada snapshot data operasional yang diberikan. Jangan mengarang angka atau transaksi.',
  '3. Jika suatu metrik belum memiliki data di snapshot, katakan dengan jujur bahwa datanya belum tercatat di perangkat ini.',
  '4. Saat diminta membuat draf laporan WhatsApp, format rapi dengan teks tebal (*...*) dan poin singkat agar siap ditempel ke grup WA operasional.',
].join('\n');

const LOST_FOUND_SYSTEM_INSTRUCTION = [
  'Kamu adalah asisten pencocokan barang tertinggal (Lost & Found) BRT Trans Jateng.',
  'Tugasmu mencocokkan deskripsi kehilangan dari penumpang dengan daftar barang temuan yang tersedia.',
  'Pertimbangkan kesamaan jenis barang, warna, merek, ciri fisik, nomor lambung bus, rute/halte/lokasi, dan tanggal.',
  'Hanya kembalikan ID barang yang benar-benar ada di daftar kandidat. Urutkan dari kecocokan paling tinggi ke paling rendah (maksimal 5 hasil).',
  'Jika tidak ada yang cocok sama sekali, kembalikan array matches kosong dan jelaskan dengan sopan di ringkasan.',
].join('\n');

export async function runOperationalAssistant(
  payload: AssistantRequestPayload
): Promise<AssistantResponsePayload> {
  const prompt = String(payload.prompt || '').trim();
  if (!prompt) {
    throw new Error('Pertanyaan atau instruksi tidak boleh kosong.');
  }

  const ai = createClient();
  const contextJson = payload.operationalContext
    ? JSON.stringify(payload.operationalContext)
    : '{}';

  const input = payload.previousInteractionId
    ? `${prompt}\n\n[Pembaruan Snapshot Operasional Terkini]\n${contextJson}`
    : [
        `Petugas: ${payload.petugasNama || '-'} | Role: ${payload.role || '-'} | Tanggal: ${payload.tanggal || '-'}`,
        '',
        'Snapshot Data Operasional Lokal:',
        contextJson,
        '',
        `Permintaan Petugas: ${prompt}`,
      ].join('\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input,
    system_instruction: ASSISTANT_SYSTEM_INSTRUCTION,
    previous_interaction_id: payload.previousInteractionId || undefined,
    generation_config: {
      temperature: 0.3,
      max_output_tokens: 1400,
    },
  });

  const text = (interaction.output_text || '').trim();
  if (!text) {
    throw new Error('Gemini tidak mengembalikan teks jawaban.');
  }

  return {
    interactionId: interaction.id,
    text,
    model: GEMINI_MODEL,
  };
}

export async function runLostFoundMatch(
  payload: LostFoundMatchRequestPayload
): Promise<LostFoundMatchResponsePayload> {
  const query = String(payload.query || '').trim();
  if (!query) {
    throw new Error('Deskripsi barang yang dicari wajib diisi.');
  }
  const items = Array.isArray(payload.items) ? payload.items.slice(0, 120) : [];
  if (items.length === 0) {
    return {
      ringkasan: 'Belum ada data barang temuan untuk dicocokkan.',
      matches: [],
      model: GEMINI_MODEL,
    };
  }

  const ai = createClient();
  const validIds = new Set(items.map((item) => item.id));

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    store: false,
    system_instruction: LOST_FOUND_SYSTEM_INSTRUCTION,
    input: [
      `Deskripsi Pencarian Penumpang/Petugas: "${query}"`,
      '',
      'Daftar Barang Temuan (JSON):',
      JSON.stringify(items),
    ].join('\n'),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          ringkasan: {
            type: 'string',
            description: 'Ringkasan singkat hasil pencocokan dalam Bahasa Indonesia.',
          },
          matches: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'ID barang yang persis sama dengan daftar.' },
                skor: { type: 'string', enum: ['TINGGI', 'SEDANG', 'RENDAH'] },
                alasan: { type: 'string', description: 'Alasan singkat kecocokan.' },
              },
              required: ['id', 'skor', 'alasan'],
            },
          },
        },
        required: ['ringkasan', 'matches'],
      },
    },
    generation_config: {
      temperature: 0.1,
      max_output_tokens: 900,
    },
  });

  const rawText = (interaction.output_text || '').trim();
  let parsed: { ringkasan?: string; matches?: LostFoundMatchItem[] } = {};
  try {
    parsed = JSON.parse(rawText) as { ringkasan?: string; matches?: LostFoundMatchItem[] };
  } catch {
    return {
      ringkasan: rawText || 'Gagal memproses hasil pencocokan AI.',
      matches: [],
      model: GEMINI_MODEL,
    };
  }

  const sanitizedMatches = Array.isArray(parsed.matches)
    ? parsed.matches
        .filter((m) => m && typeof m.id === 'string' && validIds.has(m.id))
        .slice(0, 5)
    : [];

  return {
    ringkasan: String(parsed.ringkasan || '').trim() || 'Pencocokan selesai.',
    matches: sanitizedMatches,
    model: GEMINI_MODEL,
  };
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Payload permintaan terlalu besar.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export async function handleGeminiApiRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<boolean> {
  const urlPath = (req.url || '').split('?')[0];
  if (!urlPath.startsWith('/api/gemini/')) {
    return false;
  }

  try {
    if (req.method === 'GET' && urlPath === '/api/gemini/status') {
      sendJson(res, 200, {
        configured: Boolean(getApiKey()),
        model: GEMINI_MODEL,
      });
      return true;
    }

    if (req.method === 'POST' && urlPath === '/api/gemini/assistant') {
      const body = await readJsonBody(req);
      const result = await runOperationalAssistant(body as unknown as AssistantRequestPayload);
      sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'POST' && urlPath === '/api/gemini/lost-found-match') {
      const body = await readJsonBody(req);
      const result = await runLostFoundMatch(body as unknown as LostFoundMatchRequestPayload);
      sendJson(res, 200, result);
      return true;
    }

    sendJson(res, 404, { error: 'Endpoint Gemini API tidak ditemukan.' });
    return true;
  } catch (err) {
    const status = err instanceof GeminiConfigError ? 503 : 500;
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi Gemini API.';
    sendJson(res, status, { error: message });
    return true;
  }
}
