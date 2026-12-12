import {
  KasirRecord,
  LostItemDisplay,
  OperasionalMap,
  PpaRecord,
  PptRecord,
  PramujasaRecord,
  TimerRecord,
} from '../types/anteng';
import {
  STORAGE_KASIR_KEY,
  STORAGE_PPA_KEY,
  STORAGE_PPT_KEY,
  STORAGE_PRAM_KEY,
  STORAGE_TIMER_KEY,
  bacaStorage,
  tglHariIni,
} from './anteng';

export interface GeminiAssistantResponse {
  interactionId: string;
  text: string;
  model: string;
}

export interface LostFoundMatchResultItem {
  id: string;
  skor: 'TINGGI' | 'SEDANG' | 'RENDAH';
  alasan: string;
}

export interface LostFoundMatchResponse {
  ringkasan: string;
  matches: LostFoundMatchResultItem[];
  model: string;
}

export interface OperationalSnapshot {
  tanggal: string;
  timer: {
    totalRit: number;
    tervalidasi: number;
    gagalKirim: number;
    pending: number;
    totalNaik: number;
    totalTurun: number;
    records: Array<{
      lb: string;
      rit: string;
      terminal: string;
      jadwal: string;
      aktual: string;
      pnpNaik: number;
      pnpTurun: number;
      status: string;
      kendala: string;
      catatan: string;
    }>;
  };
  ppa: {
    totalLaporan: number;
    gagalKirim: number;
    records: Array<{
      lb: string;
      rit: string;
      pos: string;
      jamTiba: string;
      aktual: string;
      headway: string;
      naik: number;
      turun: number;
      status: string;
      keterangan: string;
    }>;
  };
  pramujasa: {
    totalLaporan: number;
    gagalKirim: number;
    totalPenumpangNaik: number;
    records: Array<{
      lb: string;
      rit: string;
      shift: string;
      halte: string;
      jamTiba: string;
      totalTunai: number;
      totalNonTunai: number;
      totalPpt: number;
      totalHalte: number;
      turun: number;
      status: string;
      keterangan: string;
    }>;
  };
  kasir: {
    totalSetoranRecord: number;
    gagalKirim: number;
    totalPenumpang: number;
    totalPendapatanRp: number;
    totalTunaiRp: number;
    totalNonTunaiRp: number;
    records: Array<{
      lb: string;
      rit: string;
      shift: string;
      totalPenumpang: number;
      totalPendapatan: number;
      setoranTunai: number;
      setoranNonTunai: number;
      statusKirim: string;
      adaLostFound: boolean;
      keterangan: string;
    }>;
  };
  ppt: {
    totalLaporan: number;
    gagalKirim: number;
    totalPenumpang: number;
    records: Array<{
      lb: string;
      rit: string;
      shift: string;
      halte: string;
      totalTunai: number;
      totalNonTunai: number;
      totalPenumpang: number;
      status: string;
      keterangan: string;
    }>;
  };
  operasionalMasterCount: number;
}

export function buildOperationalSnapshot(
  dataOperasional?: OperasionalMap,
  targetTanggal = tglHariIni()
): OperationalSnapshot {
  const timerRows = bacaStorage<TimerRecord>(STORAGE_TIMER_KEY).filter(
    (r) => !r.tanggal || r.tanggal === targetTanggal
  );
  const ppaRows = bacaStorage<PpaRecord>(STORAGE_PPA_KEY).filter(
    (r) => !r.tanggal || r.tanggal === targetTanggal
  );
  const pramRows = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY).filter(
    (r) => !r.tanggal || r.tanggal === targetTanggal
  );
  const kasirRows = bacaStorage<KasirRecord>(STORAGE_KASIR_KEY).filter(
    (r) => !r.tanggal || r.tanggal === targetTanggal
  );
  const pptRows = bacaStorage<PptRecord>(STORAGE_PPT_KEY).filter(
    (r) => !r.tanggal || r.tanggal === targetTanggal
  );

  return {
    tanggal: targetTanggal,
    timer: {
      totalRit: timerRows.length,
      tervalidasi: timerRows.filter((r) => r.status === 'TERVALIDASI').length,
      gagalKirim: timerRows.filter((r) => r.status === 'GAGAL_KIRIM').length,
      pending: timerRows.filter((r) => r.status === 'PENDING').length,
      totalNaik: timerRows.reduce((sum, r) => sum + (Number(r.pnpNaik) || 0), 0),
      totalTurun: timerRows.reduce((sum, r) => sum + (Number(r.pnpTurun) || 0), 0),
      records: timerRows.slice(0, 30).map((r) => ({
        lb: r.noLambung,
        rit: r.rit,
        terminal: r.terminal,
        jadwal: r.jadwal,
        aktual: r.aktual,
        pnpNaik: Number(r.pnpNaik) || 0,
        pnpTurun: Number(r.pnpTurun) || 0,
        status: r.status,
        kendala: r.kendala || '',
        catatan: r.catatan || '',
      })),
    },
    ppa: {
      totalLaporan: ppaRows.length,
      gagalKirim: ppaRows.filter((r) => r.status === 'GAGAL_KIRIM').length,
      records: ppaRows.slice(0, 30).map((r) => ({
        lb: r.noLambung,
        rit: r.rit,
        pos: r.posPPA || r.pos,
        jamTiba: r.jamTibaPos || r.jamTiba,
        aktual: r.jamBerangkatAktual || r.aktual,
        headway: r.headwayPos || '',
        naik: Number(r.pnpNaik ?? r.naik) || 0,
        turun: Number(r.pnpTurun ?? r.turun) || 0,
        status: r.status,
        keterangan: r.keterangan || r.ket || '',
      })),
    },
    pramujasa: {
      totalLaporan: pramRows.length,
      gagalKirim: pramRows.filter((r) => r.status === 'GAGAL_KIRIM').length,
      totalPenumpangNaik: pramRows.reduce(
        (sum, r) => sum + (Number(r.totalHalte) || (Number(r.totalTunai) || 0) + (Number(r.totalNonTunai) || 0)),
        0
      ),
      records: pramRows.slice(0, 30).map((r) => ({
        lb: r.noLambung,
        rit: r.rit,
        shift: r.shift,
        halte: r.namaHalte || r.idHalte,
        jamTiba: r.jamTiba,
        totalTunai: Number(r.totalTunai) || 0,
        totalNonTunai: Number(r.totalNonTunai) || 0,
        totalPpt: Number(r.penumpangPPT) || 0,
        totalHalte: Number(r.totalHalte) || 0,
        turun: Number(r.penumpangTurun) || 0,
        status: r.status,
        keterangan: r.keterangan || '',
      })),
    },
    kasir: {
      totalSetoranRecord: kasirRows.length,
      gagalKirim: kasirRows.filter((r) => r.statusKirim === 'GAGAL_KIRIM').length,
      totalPenumpang: kasirRows.reduce((sum, r) => sum + (Number(r.totalPenumpang) || 0), 0),
      totalPendapatanRp: kasirRows.reduce((sum, r) => sum + (Number(r.totalPendapatan) || 0), 0),
      totalTunaiRp: kasirRows.reduce(
        (sum, r) => sum + (Number(r.subtotalTunaiRp ?? r.setoranTunai) || 0),
        0
      ),
      totalNonTunaiRp: kasirRows.reduce(
        (sum, r) => sum + (Number(r.subtotalNonTunaiRp ?? r.setoranNonTunai) || 0),
        0
      ),
      records: kasirRows.slice(0, 30).map((r) => ({
        lb: r.noLambung,
        rit: r.rit,
        shift: r.shift || '-',
        totalPenumpang: Number(r.totalPenumpang) || 0,
        totalPendapatan: Number(r.totalPendapatan) || 0,
        setoranTunai: Number(r.subtotalTunaiRp ?? r.setoranTunai) || 0,
        setoranNonTunai: Number(r.subtotalNonTunaiRp ?? r.setoranNonTunai) || 0,
        statusKirim: r.statusKirim,
        adaLostFound: Boolean(r.adaLostFound),
        keterangan: r.keterangan || '',
      })),
    },
    ppt: {
      totalLaporan: pptRows.length,
      gagalKirim: pptRows.filter((r) => r.status === 'GAGAL_KIRIM').length,
      totalPenumpang: pptRows.reduce((sum, r) => sum + (Number(r.totalPenumpang) || 0), 0),
      records: pptRows.slice(0, 30).map((r) => ({
        lb: r.noLambung,
        rit: r.rit,
        shift: r.shift,
        halte: r.namaHalte || r.idHalte,
        totalTunai: Number(r.totalTunai) || 0,
        totalNonTunai: Number(r.totalNonTunai) || 0,
        totalPenumpang: Number(r.totalPenumpang) || 0,
        status: r.status,
        keterangan: r.keterangan || '',
      })),
    },
    operasionalMasterCount: dataOperasional ? Object.keys(dataOperasional).length : 0,
  };
}

async function postGeminiJson<T>(endpoint: string, payload: unknown): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Gagal menghubungi Gemini API (${response.status}).`);
  }
  return data;
}

export async function askOperationalAssistant(params: {
  prompt: string;
  previousInteractionId?: string;
  role: string;
  petugasNama: string;
  dataOperasional?: OperasionalMap;
}): Promise<GeminiAssistantResponse> {
  const tanggal = tglHariIni();
  const operationalContext = buildOperationalSnapshot(params.dataOperasional, tanggal);
  return postGeminiJson<GeminiAssistantResponse>('/api/gemini/assistant', {
    prompt: params.prompt,
    previousInteractionId: params.previousInteractionId,
    role: params.role,
    petugasNama: params.petugasNama,
    tanggal,
    operationalContext,
  });
}

export async function matchLostFoundWithAi(
  query: string,
  items: LostItemDisplay[]
): Promise<LostFoundMatchResponse> {
  const candidates = items.map((item, index) => ({
    id: item.id || `ITEM-${index}`,
    barang: item.barang,
    lambung: item.lambung,
    tgl: item.tgl,
    status: item.status,
    lokasi: item.lokasi || '-',
    kategori: item.kategori || '-',
  }));

  return postGeminiJson<LostFoundMatchResponse>('/api/gemini/lost-found-match', {
    query,
    items: candidates,
  });
}
