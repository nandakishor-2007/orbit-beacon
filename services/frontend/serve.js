// tiny static server for local dev
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, fs.existsSync(path.join(__dirname, 'dist')) ? 'dist' : 'src');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http
  .createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(req.url.split('?')[0]);
    } catch (e) {
      res.writeHead(400);
      return res.end('bad request');
    }
    if (urlPath.includes('\0')) {
      res.writeHead(400);
      return res.end('bad request');
    }
    const file = path.resolve(root, '.' + (urlPath === '/' ? '/index.html' : urlPath));
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403);
      return res.end('forbidden');
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end('not found');
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'text/plain' });
      res.end(data);
    });
  })
  .listen(8080, () => console.log('frontend on http://localhost:8080'));
