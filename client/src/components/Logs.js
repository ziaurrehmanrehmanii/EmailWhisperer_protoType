import React, { useEffect, useState } from 'react';
import axios from 'axios';

function Logs() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetchLogs();
  }, []);

  async function fetchLogs() {
    const res = await axios.get('/api/admin/logs');
    setLogs(res.data);
  }

  return (
    <div>
      <h2>Logs</h2>
      <ul>
        {logs.slice(0, 20).map(l => (<li key={l.id}>{l.created_at} - {l.action} - {l.sender} - {l.subject}</li>))}
      </ul>
    </div>
  );
}

export default Logs;