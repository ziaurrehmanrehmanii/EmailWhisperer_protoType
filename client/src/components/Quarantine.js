import React, { useEffect, useState } from 'react';
import axios from 'axios';

function Quarantine() {
  const [quarantine, setQuarantine] = useState([]);

  useEffect(() => {
    fetchQuarantine();
  }, []);

  async function fetchQuarantine() {
    const res = await axios.get('/api/admin/quarantine');
    setQuarantine(res.data);
  }

  async function restore(id) {
    await axios.post(`/api/admin/quarantine/restore/${id}`);
    fetchQuarantine();
  }

  async function dontWant(messageId) {
    await axios.post(`/api/admin/dont-want/${messageId}`);
    fetchQuarantine();
  }

  return (
    <div>
      <h2>Quarantine (7 days)</h2>
      <ul>
        {quarantine.map(q => (<li key={q.id}>{q.deleted_at} - {q.sender} - {q.subject} <button onClick={() => restore(q.id)}>Restore</button> <button onClick={() => dontWant(q.message_id)}>I Don't Want This</button></li>))}
      </ul>
    </div>
  );
}

export default Quarantine;