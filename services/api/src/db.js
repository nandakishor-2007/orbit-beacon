const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool(config.db);
pool.on('error', (e) => console.log('postgres error', e.message));

module.exports = pool;
