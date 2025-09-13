import React, { useEffect, useState } from 'react';
import axios from 'axios';

function Safelist() {
  const [safelist, setSafelist] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSafelist();
  }, []);

  async function fetchSafelist() {
    try {
      const res = await axios.get('/api/admin/safelist');
      setSafelist(res.data);
      setError('');
    } catch (err) {
      if (err.response?.status === 503) {
        setError('Database not configured. Please set up your .env file and restart the server.');
      } else {
        setError('Failed to load safelist.');
      }
    }
  }

  async function addSafelist() {
    try {
      const val = prompt('Enter email or domain');
      if (!val) return;
      const type = val.includes('@') ? 'email' : 'domain';
      await axios.post('/api/admin/safelist', { value: val, type });
      fetchSafelist();
    } catch (err) {
      if (err.response?.status === 503) {
        setError('Database not configured. Please set up your .env file and restart the server.');
      } else {
        setError('Failed to add to safelist.');
      }
    }
  }

  return (
    <div>
      <h2>Safelist</h2>
      {error && <div style={{ color: 'red', marginBottom: '10px' }}>{error}</div>}
      <button onClick={addSafelist}>Add</button>
      <ul>
        {safelist.map(s => (<li key={s.id}>{s.type}: {s.value}</li>))}
      </ul>
    </div>
  );
}

export default Safelist;