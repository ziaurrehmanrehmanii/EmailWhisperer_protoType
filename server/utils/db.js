const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('DATABASE_URL not set; db.query will throw until configured');
  module.exports = {
    query: async () => { throw new Error('DATABASE_URL not set'); },
    getClient: async () => { throw new Error('DATABASE_URL not set'); }
  };
} else {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  module.exports = {
    query: (text, params) => pool.query(text, params),
    getClient: () => pool.connect()
  };
}
