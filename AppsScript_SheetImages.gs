/**
 * Web app que devuelve el mapa huella → imagen desde el Sheet.
 * Desplegar como: Ejecutar como "yo", Acceso "cualquiera, incluso anónimo"
 * 
 * 1. Extensiones → Apps Script
 * 2. Pegar este código
 * 3. Desplegar → Nuevo despliegue → Web app
 * 4. Copiar la URL y ponerla en index.html como APPS_SCRIPT_URL
 */

function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  const links = sheet.getDataRange().getRichTextValues();
  const map = {};

  for (let i = 3; i < data.length; i++) { // skip header rows (0-2)
    const modelo = String(data[i][2] || '').trim();
    if (!modelo) continue;

    // Try rich text links first (Insert Link)
    let url = '';
    if (links[i] && links[i][2]) {
      const rt = links[i][2];
      const runs = rt.getRuns();
      for (const run of runs) {
        const linkUrl = run.getLinkUrl();
        if (linkUrl && linkUrl.includes('drive.google.com')) {
          url = linkUrl;
          break;
        }
      }
    }

    // Fallback: check for HYPERLINK formula
    if (!url) {
      const formula = sheet.getRange(i + 1, 3).getFormula();
      if (formula && formula.startsWith('=HYPERLINK(')) {
        const m = formula.match(/=HYPERLINK\(\s*"([^"]+)"\s*,/);
        if (m) url = m[1];
      }
    }

    if (url && url.includes('drive.google.com')) {
      const h = huella(modelo);
      const fileId = url.match(/\/d\/([^\/]+)\//);
      if (fileId && fileId[1] && !map[h]) {
        map[h] = 'https://drive.google.com/uc?export=view&id=' + fileId[1];
      }
    }
  }

  const output = JSON.stringify(map);
  return ContentService.createTextOutput(output).setMimeType(ContentService.MimeType.JSON);
}

function huella(n) {
  return n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
