// Sincroniza imágenes desde Google Sheet → Firestore
// Uso: node sync_images.js
// Lee las imágenes del Sheet y las guarda en Firestore.
// La página web lee desde Firestore a través de loadFirebaseImages().

const jwt = require('jsonwebtoken');
const firebase = require('firebase-admin');

// ===== CONFIG =====
const SHEET_ID = '1EtOwxNRGq0WFgGaRXtJgibUqzxIgcAUeRkJlr1wPsLc';

// Service Account para leer el Sheet
const SHEET_SA = {
  client_email: 'apikey@pruebas-api-490718.iam.gserviceaccount.com',
  private_key: `-----BEGIN PRIVATE KEY-----
MIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQDFD2gbHf1t7v+h
HNOyp10fg5b7haL2CVma7Aw2PRKQDgSEbY7sy4aLxahRWDSw5YgBcepQmOKSeJuZ
w5cbAElADwJLVcHNqMlXFeA5hpcOeEOuy4O4JkH8l+ccmhPHkAUFzmJuZyONCqrj
j3kdqGa+GJzDYr53qdIUC0DWW9OfMqk7Dv0A6dYXonjtkuNiEVaUhj80jJi5a6fJ
Nd3E4PuxUxRWS+h4xA9VYPCxqsVhd0QHy0Jsf28k7OLnYuUG8AFG4437+mJ0BgpV
e8Bxj+Q65zQR58GbcLjWHNMbnaOhsSuvmZo/HxHjltILej4b7vxo+NhaX5w/u4OF
5yU9F7iNAgMBAAECggEACS5yFc1caPpZO7r5nBnTK2w4pShxUtBVtfOokABhdIfK
qxblsV+8OZfwgzW+Yr2XDCYwGig9akCnU087I51sTElGvJbWzEvAccfJpjSApkJx
ONwvm21g5rF3Kax+Hm615TLcADPbAq/MDYU6Sej2PIYuC6Z2pGGrsZZio3oszn57
WMZ+/Faq7361nmFPFDoHFRF6C6+x99XFvpP+RplrSrWucekF5kfUr3KF/g0Q8LGu
1jJPZKxF5ZL15MJZ2XB48bcJDrU1c4GRnRxgLd3RpfxPXaN4/fTIUcS9dNgqNPQX
98mZD0G7EeQzfo36Ge2s9lexG9ZX8ZTEnvc+H+WWywKBgQDiqxPgm6Eh5wtE52hQ
S3nGqIKfyPPzusHDN+/ekFGcZp0SwCDyLwb0mQn6TfkzQB7hCqbN0jpD1rHdEluG
FjNziO5mTUV+8WBAlp8PVDOTV2Q6+AvX7ERIP9IFfGJfcEvagn0sx9x8n4OVHDpX
0ZgPSiPaK65vDEz/oQpnQ2Kx2wKBgQDej321f4MzMOnxJ9VbP79mv9OS6iv6K//8
71ylPTiRH3PjBRalsa3D0GbFYTcq8gzYikWQZXrnU1tNnwQ3w3qVMBrmurcOH8I9
uH3DPs/teRUdky+9dzBF83kwVZyDsMNDsC/D35KJj2xIpoW5RvZ6w3ozP+IH23e4
cOIvGnhPtwKBgD46SVK4ZxwvmeBoxzKEBgKL8JB9Urvu4ZL+oFOxuzX81dJ3/JOA
ZaBxA1Q8Y9W2HMQbcH/A304QevP+PjIpliZ5yTk8rX+UNKCGuVQ0AZTJwTKPNnEo
4/YRz07CPx+EbM6oVEUe+WEdSbp97WZ+nAhWilEy/Mhv0BO92mVPEqFRAoGAHnK3
GguV4X0BpHJ0qAUypFX+Fg1fctxuKyZ8IEcd5AzPh/F8RbLnOPDb/ojsST3QMBfK
qJSZmeg3h4kHxLFDpgFszMAipxYFNvh0jC+dtrloACHQ2DTkL829eLVdsk6OiEYk
YsHFhHhQsifGB7EDq4vuvfAxdi26VUtsRlFywEUCgYAb1RtrOvlqsyYYTW/GEsl+
2M6rIMYBFvgxB5d9mo8evmN0jhung2PyDcBmq5fxivpbUWkd1M49lo3IE9rFK9Qa
RkZ+cI9pI9TstrQum8Er6Sq38Kf1ZHc+KRW3boNi6vZ81DI+vaHGbWdcMlPBbAZI
Y40IXtKBVua5J4g+313HIA==
-----END PRIVATE KEY-----`
};

// ===== HELPERS =====

function huella(n) {
  return n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu,'').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}

async function getSheetToken() {
  const now = Math.floor(Date.now() / 1000);
  const signed = jwt.sign({
    iss: SHEET_SA.client_email, sub: SHEET_SA.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }, SHEET_SA.private_key, { algorithm: 'RS256' });
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signed }),
  });
  const d = await r.json();
  if (d.error) throw new Error(d.error_description);
  return d.access_token;
}

async function fetchSheetImages(token) {
  const map = {};
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=sheets.data.rowData.values(hyperlink,formattedValue,userEnteredValue)`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const d = await r.json();
  if (d.error) throw new Error(d.error.message);

  const rows = d.sheets?.[0]?.data?.[0]?.rowData || [];
  for (const row of rows) {
    const cells = row.values || [];
    const modelo = cells[2]?.formattedValue || '';
    if (!modelo.trim()) continue;
    let linkUrl = cells[2]?.hyperlink || '';
    if (!linkUrl) {
      const fv = cells[2]?.userEnteredValue?.formulaValue || '';
      const m = fv.match(/=HYPERLINK\(\s*"([^"]+)"\s*,/);
      if (m) linkUrl = m[1];
    }
    if (linkUrl && linkUrl.includes('drive.google.com')) {
      const h = huella(modelo);
      const fileId = linkUrl.match(/\/d\/([^\/]+)\//)?.[1];
      if (fileId && !map[h]) {
        map[h] = `https://drive.google.com/uc?export=view&id=${fileId}`;
      }
    }
  }
  return map;
}

// ===== MAIN =====

async function main() {
  console.log('1. Autenticando en Google Sheets...');
  const token = await getSheetToken();
  
  console.log('2. Leyendo imágenes del Sheet...');
  const sheetMap = await fetchSheetImages(token);
  console.log(`   Encontradas ${Object.keys(sheetMap).length} imágenes`);

  console.log('3. Conectando a Firestore...');
  firebase.initializeApp({
    credential: firebase.credential.applicationDefault(),
    projectId: 'trifusion-cotizador',
  });
  const db = firebase.firestore();

  console.log('4. Sincronizando a Firestore...');
  let created = 0, updated = 0, skipped = 0;
  const batch = db.batch();
  const existingSnap = await db.collection('products').get();
  const existingMap = {};
  existingSnap.forEach(doc => { existingMap[doc.data().huella] = doc.id; });

  for (const [huella, imageUrl] of Object.entries(sheetMap)) {
    if (existingMap[huella]) {
      const docId = existingMap[huella];
      const existingData = existingSnap.docs.find(d => d.id === docId)?.data();
      if (existingData?.imageUrl !== imageUrl) {
        batch.update(db.collection('products').doc(docId), { imageUrl, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        updated++;
      } else {
        skipped++;
      }
    } else {
      const docRef = db.collection('products').doc();
      batch.set(docRef, {
        huella, imageUrl, nombreOriginal: huella,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      created++;
    }
  }

  await batch.commit();
  console.log(`   Resumen: ${created} creados, ${updated} actualizados, ${skipped} sin cambios`);
  console.log('¡Sincronización completa!');
}

main().catch(e => console.error('ERROR:', e.message));
