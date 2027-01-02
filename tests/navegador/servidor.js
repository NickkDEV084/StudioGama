/**
 * Servidor local só para os testes: entrega os arquivos do site como uma
 * hospedagem estática faria. Uso: node servidor.js [porta]
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '../..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

http
  .createServer((req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const arquivo = path.join(RAIZ, caminho.endsWith('/') ? `${caminho}index.html` : caminho);
    if (!arquivo.startsWith(RAIZ + path.sep)) return res.writeHead(403).end();
    fs.readFile(arquivo, (erro, conteudo) => {
      if (erro) return res.writeHead(404).end('Não encontrado');
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' }).end(conteudo);
    });
  })
  .listen(Number(process.argv[2]) || 4173, '127.0.0.1');
