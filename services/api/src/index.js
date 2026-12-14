const express = require('express');
const cors = require('cors');
const _ = require('lodash');

const config = require('./config');
const pool = require('./db');
const redis = require('./redis');
const { validateOrder, formatOrder } = require('./utils');

const app = express();
app.use(cors());
app.use(express.json());

console.log('Starting Beacon API on port', config.port);





// fixing the reply to status queries, whtn redis shuts off
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), ms)),
  ]);
}

app.get('/health', async (req, res) => {
  const result = { postgres: 'ok', redis: 'ok' };
  try {
    await withTimeout(pool.query('SELECT 1'), 2000);
  } catch {
    result.postgres = 'down';
  }

app.get('/version', (req, res) => {
  res.json({
    commit: process.env.GIT_SHA || 'unknown',
    buildTime: process.env.BUILD_TIME || 'unknown',
    github: process.env.GITHUB_USER || 'unknown',
  });
});

  
  try {
    if (!redis.isReady) throw new Error('not connected');
    await withTimeout(redis.ping(), 2000);
  } catch {
    result.redis = 'down';
  }
  const healthy = result.postgres === 'ok' && result.redis === 'ok';
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'error', ...result });
});


app.get('/api/orders', async (req, res) => {
  try {
let sql = 'SELECT * FROM orders';
const params = [];
if (req.query.status) {
  params.push(req.query.status);
  sql += ' WHERE status = $1';
}
sql += ' ORDER BY id DESC LIMIT 100';
const result = await pool.query(sql, params);
    res.json(result.rows.map(formatOrder));
  } catch (e) {
    console.error('request failed:', e.message);
    res.status(500).json({ error: 'internal error' });  //changing where the error messages
    													// are displayed.
  }
});

app.get('/api/orders/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'not found' });
    }
    res.json(formatOrder(result.rows[0]));
  } catch (e) {
    console.error('request failed:', e.message);          //changing wehre error messages are displayed
    res.status(500).json({ error: 'internal error' });      
  }
});

app.post('/api/orders', async (req, res) => {
  const check = validateOrder(req.body);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }
  try {
    const data = _.pick(req.body, ['customer', 'item']);
    const result = await pool.query(
      'INSERT INTO orders (customer, item) VALUES ($1, $2) RETURNING *',
      [data.customer, data.item]
    );

    //fix for stopping redis queus if it is not running
    
    const order = result.rows[0];
    try {
      await withTimeout(
        redis.lPush('order_events', JSON.stringify({ id: order.id, item: order.item, distanceKm: 2 })),
        3000
      );
    } catch (e) {
      console.log('could not queue order', order.id, e.message);
      return res.status(202).json({ ...formatOrder(order), note: 'order saved, processing delayed' });
    }
    res.status(201).json(formatOrder(order));

    
  } catch (e) {
    console.error('request failed:', e.message);         //changing where error messages are displayed
    res.status(500).json({ error: 'internal error' });
  }
});

// eslint-disable-next-line no-unused-vars -- Express needs all 4 arguments to treat this as an error handler
app.use((err, req, res, next) => {
  console.error('request error:', err.message);
  const clientError = err.status && err.status < 500;
  res.status(clientError ? err.status : 500).json({ error: clientError ? 'bad request' : 'internal error' });
});								//for exceptional errors, like broken JSON body


async function main() {
  await redis.connect();
  app.listen(config.port, () => console.log('Beacon API listening on', config.port));
}

main();
