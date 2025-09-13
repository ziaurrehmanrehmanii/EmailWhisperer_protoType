-- Schema for EmailWhisperer

CREATE TABLE IF NOT EXISTS app_user (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NULL, -- optional, for local admin
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  provider TEXT NOT NULL, -- 'gmail' or 'outlook'
  account_email TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expiry TIMESTAMP WITH TIME ZONE,
  encrypted_meta TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS safelist (
  id SERIAL PRIMARY KEY,
  value TEXT NOT NULL, -- email or domain
  type TEXT NOT NULL CHECK (type IN ('email','domain')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocked_senders (
  id SERIAL PRIMARY KEY,
  value TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('email','domain')),
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vip_rules (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('email','domain','keyword')),
  value TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS unsubscribe_queue (
  id SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
  message_id TEXT,
  sender TEXT,
  list_unsubscribe TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending','processing','done','failed','manual_review')) DEFAULT 'pending',
  retries INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quarantine (
  id SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
  message_id TEXT,
  sender TEXT,
  subject TEXT,
  snippet TEXT,
  deleted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  purge_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + INTERVAL '7 days')
);

CREATE TABLE IF NOT EXISTS logs (
  id SERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  message_id TEXT,
  sender TEXT,
  subject TEXT,
  meta JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
