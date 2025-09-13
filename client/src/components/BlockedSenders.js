import React, { useEffect, useState } from 'react';
import axios from 'axios';

function BlockedSenders() {
  const [blocked, setBlocked] = useState([]);

  useEffect(() => {
    fetchBlocked();
  }, []);

  async function fetchBlocked() {
    const res = await axios.get('/api/admin/blocked');
    setBlocked(res.data);
  }

  return (
    <div>
      <h2>Blocked Senders</h2>
      <ul>
        {blocked.map(b => (<li key={b.id}>{b.type}: {b.value} - {b.reason}</li>))}
      </ul>
    </div>
  );
}

export default BlockedSenders;