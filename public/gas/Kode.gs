/**
 * Personal Financial Manager — Google Apps Script (Kode.gs)
 *
 * Cara pasang di Google Spreadsheet / Google Drive:
 * 1. Buka Google Spreadsheet -> menu Ekstensi -> Apps Script (atau script.google.com).
 * 2. Salin seluruh isi file ini ke file "Kode.gs" di editor Apps Script.
 * 3. Buat file HTML baru (+ -> HTML) bernama "index" (tanpa .html), lalu tempel seluruh isi file index.html.
 * 4. Simpan, lalu:
 *    - Untuk buka dari dalam Spreadsheet: muat ulang Spreadsheet, lalu klik menu "Keuangan" -> "Buka Aplikasi Keuangan".
 *    - Atau untuk akses lewat link Web App: klik Terapkan (Deploy) -> Deployment baru -> Aplikasi Web (Web app).
 *      Jalankan sebagai: Saya (Me), Yang memiliki akses: Hanya saya / sesuai kebutuhan.
 * 5. Semua data otomatis tersimpan di Google Drive (PFM_Database.json).
 */

var PFM_DRIVE_FILENAME = 'PFM_Database.json';
var PFM_PROP_KEY = 'PFM_DATA_BACKUP';

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Keuangan')
      .addItem('Buka Aplikasi Keuangan', 'bukaAplikasiKeuangan')
      .addToUi();
  } catch (e) {
    // Diabaikan jika dijalankan sebagai Web App standalone (bukan container-bound Spreadsheet)
  }
}

function bukaAplikasiKeuangan() {
  var html = HtmlService.createHtmlOutputFromFile('index')
    .setWidth(1160)
    .setHeight(760);
  SpreadsheetApp.getUi().showModalDialog(html, 'Personal Financial Manager');
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Personal Financial Manager')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function loadAllData() {
  try {
    var files = DriveApp.getFilesByName(PFM_DRIVE_FILENAME);
    if (files.hasNext()) {
      var content = files.next().getBlob().getDataAsString('UTF-8');
      if (content && content.trim()) {
        return content;
      }
    }
  } catch (e) {
    // Fallback ke UserProperties jika DriveApp belum diizinkan
  }

  try {
    var prop = PropertiesService.getUserProperties().getProperty(PFM_PROP_KEY);
    if (prop) return prop;
  } catch (e2) {
    // Abaikan jika gagal membaca PropertiesService
  }

  return null;
}

function saveAllData(jsonStr) {
  if (!jsonStr || typeof jsonStr !== 'string') return false;

  try {
    PropertiesService.getUserProperties().setProperty(PFM_PROP_KEY, jsonStr);
  } catch (e) {
    // Abaikan jika ukuran melebihi batas PropertiesService (fallback utama tetap DriveApp)
  }

  try {
    var files = DriveApp.getFilesByName(PFM_DRIVE_FILENAME);
    if (files.hasNext()) {
      files.next().setContent(jsonStr);
    } else {
      DriveApp.createFile(PFM_DRIVE_FILENAME, jsonStr, MimeType.PLAIN_TEXT);
    }
    return true;
  } catch (e2) {
    return false;
  }
}
