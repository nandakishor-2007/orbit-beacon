const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const dist = path.join(__dirname, '..', 'dist');

test('build copies the site into dist', () => {
  execFileSync('node', ['build.js'], { cwd: path.join(__dirname, '..') });
  for (const f of ['index.html', 'app.js', 'style.css']) {
    assert.ok(fs.existsSync(path.join(dist, f)), f + ' is missing from dist');
  }
});

test('the app calls the API through nginx, not localhost:3000', () => {
  const app = fs.readFileSync(path.join(dist, 'app.js'), 'utf8');
  assert.ok(!app.includes('localhost:3000'), 'app.js still points at localhost:3000');
});
