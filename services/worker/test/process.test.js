const test = require('node:test');
const assert = require('node:assert');
const { nextStatus, estimateEta } = require('../src/process');

test('nextStatus moves an order forward', () => {
  assert.strictEqual(nextStatus('placed'), 'preparing');
  assert.strictEqual(nextStatus('out_for_delivery'), 'delivered');
});

test('nextStatus stays on delivered', () => {
  assert.strictEqual(nextStatus('delivered'), 'delivered');
});

test('nextStatus throws on a bad status', () => {
  assert.throws(() => nextStatus('lost'));
});

test('eta for a 2km order is between 14 and 17 minutes', () => {
  // base is 8 + 2*3 = 14, traffic adds a random 0 to 3 minutes
  for (let i = 0; i < 200; i++) {
    const eta = estimateEta(2);
    assert.ok(eta >= 14 && eta <= 17, 'eta out of range: ' + eta);
  }
});
