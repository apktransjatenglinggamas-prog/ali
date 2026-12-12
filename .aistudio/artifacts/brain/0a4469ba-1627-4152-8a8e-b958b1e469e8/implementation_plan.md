# Pencatatan Absensi Jam Masuk dan Jam Pulang ke DB_ADMINISTRASI

Implementasi pencatatan absensi harian (Jam Masuk saat Login dan Jam Pulang saat Logout) secara otomatis ke Google Sheet `DATA_ABSENSI` di bawah struktur folder tahunan (`YYYY`) dan file bulanan (`DB_ABSENSI_YYYYMM`), menggunakan Google Apps Script Web App.

## User Review & Critical Decisions

> [!IMPORTANT]
> - **API Endpoint**: Menggunakan Web App URL GAS yang telah disediakan: `https://script.google.com/macros/s/AKfycbwIwXIr8aDkLZdhwixzH_1HicmZAgOjZTVh3rTPHdbpgwYFRUm2T-uUbgJoTHu3WM5I/exec`.
> - **Struktur Database**: Folder induk `1KbBfIfthyR4BzIK00ncigm_yAtg5LNxq` akan memuat folder tahunan (`YYYY`), yang di dalamnya memuat file bulanan (`DB_ABSENSI_YYYYMM`), dengan sheet `DATA_ABSENSI`.

## 1. Overview & Core Concept

- **What It Does**: Mencatat jam masuk pegawai saat login sukses dan jam pulang saat konfirmasi logout diisi, kemudian mengirimkannya ke backend Google Apps Script `DB_ADMINISTRASI`.
- **Key Features**:
  - Otomatis membuat folder tahunan dan file bulanan jika belum ada.
  - Validasi Jam Pulang wajib diisi sebelum logout (*"Apabila sudah selesai shift isi dulu jam pulang untuk log out"*).

## 2. Technical Architecture & Data Strategy

```
┌─────────────────────────┐          ┌───────────────────────────────┐
│ LoginScreen / Logout    │  HTTP    │ DB_ADMINISTRASI GAS Web App   │
│ (Kirim Jam Masuk/Pulang)│ ───────> │ (Auto Yearly Folder & Monthly)│
└─────────────────────────┘          └──────────────┬────────────────┘
                                                    │
                                                    v
                                     ┌───────────────────────────────┐
                                     │ Google Sheet: DATA_ABSENSI    │
                                     └───────────────────────────────┘
```

- **Payload Absensi**:
  - `action`: `'saveAbsensi'`
  - `tanggal`: YYYY-MM-DD
  - `nama`: Nama Petugas
  - `username`: Username / ID
  - `role`: Role Aktif
  - `jamMasuk`: HH:MM
  - `jamPulang`: HH:MM (opsional saat login, wajib saat logout)
  - `status`: `'HADIR'` / `'SELESAI_SHIFT'`
