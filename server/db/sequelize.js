const { Sequelize } = require('sequelize');
const { URL } = require('url');

if (!process.env.DATABASE_URL) {
  console.warn('DATABASE_URL not set; Sequelize disabled');
  module.exports = null;
} else {
  const sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    logging: false,
  });
  module.exports = sequelize;
}
