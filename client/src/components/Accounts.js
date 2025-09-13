import React, { useEffect, useState } from 'react';
import axios from 'axios';

function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAccounts();
  }, []);

  async function fetchAccounts() {
    try {
      const res = await axios.get('/api/accounts');
      setAccounts(res.data);
      setError('');
    } catch (err) {
      if (err.response?.status === 503) {
        setError('Database not configured. Please set up your .env file and restart the server.');
      } else {
        setError('Failed to load accounts.');
      }
    }
  }

  async function connectGoogle() {
    try {
      const res = await axios.post('/api/accounts/connect/google');
      if (res.data && res.data.url) window.open(res.data.url, '_blank');
    } catch (err) {
      setError('Failed to connect Google account. Check your OAuth configuration.');
    }
  }

  async function connectOutlook() {
    try {
      const res = await axios.post('/api/accounts/connect/outlook');
      if (res.data && res.data.url) window.open(res.data.url, '_blank');
    } catch (err) {
      setError('Failed to connect Outlook account. Check your OAuth configuration.');
    }
  }

  async function disconnect(id) {
    try {
      await axios.post(`/api/accounts/disconnect/${id}`);
      fetchAccounts();
    } catch (err) {
      if (err.response?.status === 503) {
        setError('Database not configured. Please set up your .env file and restart the server.');
      } else {
        setError('Failed to disconnect account.');
      }
    }
  }

  return (
    <div>
      <h2>Accounts</h2>
      {error && <div style={{ color: 'red', marginBottom: '10px' }}>{error}</div>}
      <button onClick={connectGoogle}>Connect Google</button>
      <button onClick={connectOutlook}>Connect Outlook</button>
      <ul>
        {accounts.map(a => (<li key={a.id}>{a.provider}: {a.account_email} <button onClick={() => disconnect(a.id)}>Disconnect</button></li>))}
      </ul>
    </div>
  );
}

export default Accounts;