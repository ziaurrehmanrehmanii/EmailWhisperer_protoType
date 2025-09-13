const winston = require('winston');
const db = require('./db');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

async function log(action, accountId, messageId, sender, subject, meta) {
  logger.info('Action logged', { action, accountId, messageId, sender, subject, meta });
  await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', [action, accountId, messageId, sender, subject, JSON.stringify(meta || {})]);
}

module.exports = { log, logger };
