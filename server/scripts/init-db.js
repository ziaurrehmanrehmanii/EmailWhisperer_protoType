#!/usr/bin/env node
require('dotenv').config();
const { Sequelize } = require('sequelize');
const fs = require('fs');
const path = require('path');

// Support loading PowerShell-style server\.env where lines look like: $env:KEY = 'value'
function loadPowerShellEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*\$env:([A-Za-z_][A-Za-z0-9_]*)\s*=\s*['\"]?(.*?)['\"]?\s*(#.*)?$/);
    if (m) {
      const key = m[1];
      const val = m[2];
      if (!process.env[key]) process.env[key] = val;
    } else {
      // also support KEY=VALUE lines
      const m2 = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m2) {
        const key = m2[1];
        let val = m2[2] || '';
        val = val.replace(/^['\"]|['\"]$/g, '');
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

// Try server/.env (PowerShell style) first
const envPath = path.resolve(__dirname, '..', '.env');
loadPowerShellEnv(envPath);

const fsExtra = fs;
async function ensureDatabaseExists(connectionString) {
  // Parse db name from connectionString
  const u = new URL(connectionString);
  const dbName = u.pathname.replace('/', '');
  const adminUrl = connectionString.replace(new RegExp(`/` + dbName + `$`), '/postgres');
  const adminConn = new Sequelize(adminUrl, { dialect: 'postgres', logging: false });
  try {
    await adminConn.query(`CREATE DATABASE \"${dbName}\"`);
    console.log('Database created:', dbName);
  } catch (err) {
    if (err.original && err.original.code === '42P04') {
      console.log('Database already exists:', dbName);
    } else {
      console.warn('Error creating database (it may already exist):', err.message);
    }
  } finally {
    await adminConn.close();
  }
}

async function run() {
  const conn = process.env.DATABASE_URL;
  if (!conn) {
    console.error('DATABASE_URL not set');
    process.exit(1);
  }
  await ensureDatabaseExists(conn);
  // Run Sequelize sync to create tables if missing
  const sequelize = require('../db/sequelize');
  const models = require('../models');
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    console.log('Sequelize sync complete');
  } catch (err) {
    console.error('Sequelize init error', err.message);
    process.exit(1);
  }
}

run();
