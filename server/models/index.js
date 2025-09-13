const sequelize = require('../db/sequelize');
const { DataTypes } = require('sequelize');

if (!sequelize) {
  module.exports = { sequelize: null, models: {} };
} else {

const Account = sequelize.define('Account', {
  provider: { type: DataTypes.STRING },
  account_email: { type: DataTypes.STRING },
  access_token: { type: DataTypes.TEXT },
  refresh_token: { type: DataTypes.TEXT },
  token_expiry: { type: DataTypes.DATE },
  encrypted_meta: { type: DataTypes.TEXT }
}, { tableName: 'accounts', timestamps: false });

const Safelist = sequelize.define('Safelist', { value: DataTypes.STRING, type: DataTypes.STRING }, { tableName: 'safelist', timestamps: false });
const BlockedSenders = sequelize.define('BlockedSenders', { value: DataTypes.STRING, type: DataTypes.STRING, reason: DataTypes.STRING }, { tableName: 'blocked_senders', timestamps: false });
const VipRules = sequelize.define('VipRules', { type: DataTypes.STRING, value: DataTypes.STRING }, { tableName: 'vip_rules', timestamps: false });
const UnsubscribeQueue = sequelize.define('UnsubscribeQueue', { account_id: DataTypes.INTEGER, message_id: DataTypes.STRING, sender: DataTypes.STRING, list_unsubscribe: DataTypes.TEXT, status: DataTypes.STRING, retries: DataTypes.INTEGER, last_error: DataTypes.TEXT }, { tableName: 'unsubscribe_queue', timestamps: false });
const Quarantine = sequelize.define('Quarantine', { account_id: DataTypes.INTEGER, message_id: DataTypes.STRING, sender: DataTypes.STRING, subject: DataTypes.STRING, snippet: DataTypes.TEXT, deleted_at: DataTypes.DATE, purge_at: DataTypes.DATE }, { tableName: 'quarantine', timestamps: false });
const Logs = sequelize.define('Logs', { action: DataTypes.STRING, account_id: DataTypes.INTEGER, message_id: DataTypes.STRING, sender: DataTypes.STRING, subject: DataTypes.STRING, meta: DataTypes.JSON }, { tableName: 'logs', timestamps: false });

module.exports = { sequelize, models: { Account, Safelist, BlockedSenders, VipRules, UnsubscribeQueue, Quarantine, Logs } };

}
