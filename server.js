const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const MIME = {
  '.html':'text/html','.css':'text/css','.js':'application/javascript',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg',
  '.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml',
  '.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf'
};

http.createServer((req, res) => {
  let fp = req.url === '/' ? 'index.html' : req.url.slice(1);
  fp = path.normalize(fp).replace(/^(\.\.(\/|\\|$))+/, '');
  const full = path.join(__dirname, fp);
  if (!full.startsWith(__dirname)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  const ext = path.extname(fp);
  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404); res.end('404 Not Found'); return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(data);
  });
}).on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`ERROR: El puerto ${PORT} ya esta en uso.`);
    console.error('Cierra el otro proceso (o cambia PORT en server.js) y vuelve a intentar.');
  } else {
    console.error('ERROR del servidor:', e.message);
  }
}).listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});
