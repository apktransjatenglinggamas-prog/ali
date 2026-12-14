import { KategoriCounts, KategoriKey, MasterHalteItem } from '../types/anteng';

export interface ParsedPramujasaVoice {
  rawTranscript: string;
  selectedHalte?: MasterHalteItem;
  rit?: string;
  lb?: string;
  turun?: number;
  transit?: number;
  keterangan?: string;
  tunai: Partial<KategoriCounts>;
  nonTunai: Partial<KategoriCounts>;
  manual: Partial<KategoriCounts>;
  ppt: Partial<KategoriCounts>;
  action?: 'simpan' | 'reset';
  detectedSummaries: string[];
}

const INDO_NUMBERS: Record<string, number> = {
  nol: 0,
  kosong: 0,
  satu: 1,
  seorang: 1,
  selembar: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  'dua belas': 12,
  'tiga belas': 13,
  'empat belas': 14,
  'lima belas': 15,
  'enam belas': 16,
  'tujuh belas': 17,
  'delapan belas': 18,
  'sembilan belas': 19,
  'dua puluh': 20,
  'dua puluh satu': 21,
  'dua puluh dua': 22,
  'dua puluh tiga': 23,
  'dua puluh empat': 24,
  'dua puluh lima': 25,
  'tiga puluh': 30,
  'empat puluh': 40,
  'lima puluh': 50,
};

function parseIndonesianNumber(token: string): number | null {
  if (!token) return null;
  const clean = token.toLowerCase().trim();
  if (/^\d+$/.test(clean)) {
    return parseInt(clean, 10);
  }
  if (INDO_NUMBERS[clean] !== undefined) {
    return INDO_NUMBERS[clean];
  }
  return null;
}

const CATEGORY_SYNONYMS: Record<KategoriKey, string[]> = {
  umum: ['umum', 'reguler', 'dewasa'],
  buruh: ['buruh', 'pekerja', 'karyawan', 'buruh pabrik'],
  pelajar: ['pelajar', 'siswa', 'mahasiswa', 'santri', 'anak sekolah', 'sekolah', 'murid'],
  lansia: ['lansia', 'orang tua', 'kakek', 'nenek', 'senior'],
  disabilitas: ['disabilitas', 'difabel', 'kursi roda'],
  veteran: ['veteran', 'pejuang'],
};

export function parsePramujasaVoiceInput(
  transcript: string,
  halteSearah: MasterHalteItem[] = [],
  currentHalteId = ''
): ParsedPramujasaVoice {
  const result: ParsedPramujasaVoice = {
    rawTranscript: transcript,
    tunai: {},
    nonTunai: {},
    manual: {},
    ppt: {},
    detectedSummaries: [],
  };

  const raw = transcript.toLowerCase().trim();
  if (!raw) return result;

  // 1. Deteksi Action khusus
  if (raw.includes('simpan halte') || raw.includes('validasi halte') || raw.includes('simpan data')) {
    result.action = 'simpan';
    result.detectedSummaries.push('Aksi: Simpan/Validasi Halte');
  } else if (raw.includes('reset input') || raw.includes('hapus input') || raw.includes('kosongkan input')) {
    result.action = 'reset';
    result.detectedSummaries.push('Aksi: Kosongkan Form');
  }

  // 2. Deteksi Halte
  // Cek kata kunci: "halte berikutnya" / "halte selanjutnya"
  if (raw.includes('halte berikutnya') || raw.includes('halte selanjutnya') || raw.includes('halte depan')) {
    const curIdx = halteSearah.findIndex((h) => h.id === currentHalteId);
    if (curIdx >= 0 && curIdx + 1 < halteSearah.length) {
      result.selectedHalte = halteSearah[curIdx + 1];
      result.detectedSummaries.push(`Halte: ${result.selectedHalte.nama} (Berikutnya)`);
    }
  } else {
    // Cek halte berdasarkan nomor urut: "halte nomor 3", "halte ke 5", "halte 2"
    const halteNumMatch = raw.match(/halte\s*(?:nomor|no|ke)?\s*(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|dua belas|tiga belas|empat belas|lima belas)/i);
    if (halteNumMatch) {
      const parsedNum = parseIndonesianNumber(halteNumMatch[1]);
      if (parsedNum && parsedNum >= 1 && parsedNum <= halteSearah.length) {
        result.selectedHalte = halteSearah[parsedNum - 1];
        result.detectedSummaries.push(`Halte #${parsedNum}: ${result.selectedHalte.nama}`);
      }
    }

    // Jika belum ketemu nomor, cocokkan nama halte secara fuzzy/substring
    if (!result.selectedHalte && halteSearah.length > 0) {
      let bestMatch: MasterHalteItem | undefined;
      let highestScore = 0;

      for (const h of halteSearah) {
        const cleanName = h.nama.toLowerCase().replace(/^halte\s+/i, '').trim();
        const cleanRaw = raw.replace(/^halte\s+/i, '').trim();

        if (cleanName && cleanRaw.includes(cleanName)) {
          const score = cleanName.length;
          if (score > highestScore) {
            highestScore = score;
            bestMatch = h;
          }
        }
      }

      if (bestMatch) {
        result.selectedHalte = bestMatch;
        result.detectedSummaries.push(`Halte: ${bestMatch.nama}`);
      }
    }
  }

  // 3. Deteksi Rit (misal: "rit 2", "rit dua", "r03")
  const ritMatch = raw.match(/\b(?:rit|rit ke|r)\s*(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\b/i);
  if (ritMatch) {
    const num = parseIndonesianNumber(ritMatch[1]);
    if (num !== null && num >= 1 && num <= 8) {
      result.rit = `R0${num}`;
      result.detectedSummaries.push(`Rit: ${result.rit}`);
    }
  }

  // 4. Deteksi Pnp Turun (misal: "turun 3", "tiga turun", "penumpang turun lima")
  const turunMatch =
    raw.match(/\b(?:penumpang\s+turun|pnp\s+turun|turun)\s*(?:sebanyak|sebesar)?\s*(\d+|nol|kosong|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|\w+\s+belas|\w+\s+puluh)\b/i) ||
    raw.match(/\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:orang\s+)?turun\b/i);
  if (turunMatch) {
    const val = parseIndonesianNumber(turunMatch[1]);
    if (val !== null) {
      result.turun = val;
      result.detectedSummaries.push(`Turun: ${val} org`);
    }
  }

  // 5. Deteksi Pnp Transit (misal: "transit 2", "pnp transit 1")
  const transitMatch =
    raw.match(/\b(?:penumpang\s+transit|pnp\s+transit|transit)\s*(?:sebanyak|sebesar)?\s*(\d+|nol|kosong|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\b/i) ||
    raw.match(/\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:orang\s+)?transit\b/i);
  if (transitMatch) {
    const val = parseIndonesianNumber(transitMatch[1]);
    if (val !== null) {
      result.transit = val;
      result.detectedSummaries.push(`Transit: ${val} org`);
    }
  }

  // 6. Deteksi Keterangan (misal: "keterangan macet parah", "catatan halte ramai")
  const ketMatch = raw.match(/\b(?:keterangan|catatan)\s*[:=]?\s*(.+)$/i);
  if (ketMatch && ketMatch[1]) {
    const cleanKet = ketMatch[1].trim();
    if (cleanKet) {
      result.keterangan = cleanKet;
      result.detectedSummaries.push(`Ket: "${cleanKet}"`);
    }
  }

  // 7. Parse Tiket per Jenis & Kategori
  // Normalisasi frasa ganda: "non tunai" -> "nontunai", "dua belas" -> "12" dll.
  let normalized = raw
    .replace(/\bnon\s+tunai\b/g, 'nontunai')
    .replace(/\btap\s+cash\b/g, 'nontunai')
    .replace(/\btapcash\b/g, 'nontunai')
    .replace(/\bqris\b/g, 'nontunai')
    .replace(/\buang\s+tunai\b/g, 'tunai')
    .replace(/\btiket\s+sobek\b/g, 'manual')
    .replace(/\bkarcis\s+sobek\b/g, 'manual')
    .replace(/\btiket\s+ppt\b/g, 'ppt');

  // Ganti kata angka gabungan
  for (const [phrase, num] of Object.entries(INDO_NUMBERS)) {
    if (phrase.includes(' ')) {
      normalized = normalized.split(phrase).join(String(num));
    }
  }

  // Segmentasi berdasarkan kata kunci Jenis: tunai, nontunai, manual, ppt
  // Default jenis awal jika tidak disebut: 'tunai'
  type TargetJenis = 'tunai' | 'nonTunai' | 'manual' | 'ppt';

  // Pecah teks menjadi token-token
  const tokens = normalized.split(/[\s,]+/);
  let currentJenis: TargetJenis = 'tunai';

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    // Deteksi pergantian jenis
    if (t === 'tunai' || t === 'cash') {
      currentJenis = 'tunai';
      continue;
    }
    if (t === 'nontunai' || t === 'qris' || t === 'emoney' || t === 'kartu') {
      currentJenis = 'nonTunai';
      continue;
    }
    if (t === 'manual' || t === 'sobek') {
      currentJenis = 'manual';
      continue;
    }
    if (t === 'ppt') {
      currentJenis = 'ppt';
      continue;
    }

    // Deteksi jika token ini mencocokkan kategori
    for (const [catKey, syns] of Object.entries(CATEGORY_SYNONYMS) as Array<[KategoriKey, string[]]>) {
      if (syns.includes(t)) {
        // Cek token berikutnya untuk angka: e.g. "umum 2" atau "umum dua"
        let count: number | null = null;
        if (i + 1 < tokens.length) {
          count = parseIndonesianNumber(tokens[i + 1]);
        }
        // Atau angka di token sebelumnya: e.g. "2 umum" atau "dua umum"
        if (count === null && i - 1 >= 0) {
          count = parseIndonesianNumber(tokens[i - 1]);
        }

        // Jika tidak ada angka eksplisit, asumsikan 1 jika pengguna menyebut kategorinya
        if (count === null) {
          count = 1;
        }

        if (count !== null && count >= 0) {
          result[currentJenis][catKey] = count;
          const jenisLabel =
            currentJenis === 'tunai'
              ? 'Tunai'
              : currentJenis === 'nonTunai'
              ? 'Non-Tunai'
              : currentJenis === 'manual'
              ? 'Manual'
              : 'PPT';
          const catLabel = catKey.charAt(0).toUpperCase() + catKey.slice(1);
          result.detectedSummaries.push(`${jenisLabel} ${catLabel}: ${count}`);
        }
      }
    }
  }

  // Deduplikasi summary
  result.detectedSummaries = Array.from(new Set(result.detectedSummaries));

  return result;
}
