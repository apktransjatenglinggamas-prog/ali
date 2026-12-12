# Lost & Found Photo Database Storage Implementation Plan

Ensure lost & found photo data captured during Kasir submissions is fully stored and synchronized to the Google Sheets database (`DB_LOST_FOUND` / `DATA_LOST_FOUND`), with robust image URL handling.

## User Review & Critical Decisions

> [!IMPORTANT]
> - **Confirmed Decision 1**: Save Lost & Found photo data and item reports to the `DB_LOST_FOUND` Google Sheet along with Kasir transactions.
> - **Confirmed Decision 2**: Format uploaded photo URLs as external image links or compressed base64 strings when sending to Google Sheets.

---

## 1. Overview & Core Concept

- **What It Does**: Enhances the Kasir and Lost & Found modules so that any barang temuan (lost & found) reported with photos (Foto 1 & Foto 2) is reliably transmitted to the Google Sheets database (`DB_LOST_FOUND` / `DATA_LOST_FOUND`) and accurately retrieved in the Lost & Found screen.
- **Target Audience / Persona**: Kasir Officers and Terminal Administrators managing operational records and lost items.
- **Key Value**: Zero data loss for lost item documentation, complete photo persistence across local storage and remote Google Sheets.

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. Officer checks "Aktifkan Lost & Found" in Kasir module, fills item details, captures/uploads Foto 1 and Foto 2.
  2. Upon saving/sending transaction, payload sends both `kasirData` (`DATA_KASIR`) and `lostFoundData` (`DB_LOST_FOUND`) containing photo URLs (`FOTO_1`, `FOTO_2`, `foto1`, `foto2`).
  3. Lost & Found module fetches from Google Sheets (`DB_LOST_FOUND` / `DATA_LOST_FOUND`) and renders item cards with photo previews.
- **Visual Identity & Theme**:
  - Consistent violet/emerald Tailwind color palette (`bg-violet-700`, `bg-emerald-600`).
  - Clean card layouts with tabular numerals and high-contrast text.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1**: Multi-sheet fallback strategy for Google Sheets fetching (`DB_LOST_FOUND` prioritized, falling back to `DATA_LOST_FOUND` and `Lost_found`).
  - *Why*: Ensures compatibility regardless of which Google Sheet tab name is active in the Apps Script backend.
- **Decision 2**: Normalizing Google Drive image links and base64 payloads.
  - *Why*: Prevents broken image links when users upload via camera or paste external Drive image URLs.

## 4. Technical Architecture & Data Strategy

```
┌─────────────────────────┐          ┌──────────────────────────┐          ┌──────────────────────────┐
│   KasirScreen (Form)    │ -------->│      Payload & Fetch     │ -------->│ Google Sheets Backend    │
│  - Captures Photos 1/2  │          │  - Sends DB_LOST_FOUND   │          │  - Stores FOTO_1/FOTO_2  │
└─────────────────────────┘          └──────────────────────────┘          └──────────────────────────┘
             │                                                                          │
             v                                                                          v
┌─────────────────────────┐                                                ┌──────────────────────────┐
│     Local Storage       │ <--------------------------------------------> │ LostFoundScreen (Gallery)│
│  - Reads/Writes photos  │                                                │  - Fetches & Displays    │
└─────────────────────────┘                                                └──────────────────────────┘
```

- **Data Model**: `LostFoundData` and `LostItemDisplay` types updated with robust photo property mappings (`FOTO_1`, `FOTO_2`, `foto1`, `foto2`).
- **State & Sync**: Local storage fallback with persistent memory cache (`MEM_PHOTO_CACHE`) ensuring instant image previews even offline.
