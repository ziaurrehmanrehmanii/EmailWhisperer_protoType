import React, { useEffect, useState } from 'react';
import axios from 'axios';

function UnsubscribeQueue() {
  const [unsubscribeQueue, setUnsubscribeQueue] = useState([]);

  useEffect(() => {
    fetchUnsubscribeQueue();
  }, []);

  async function fetchUnsubscribeQueue() {
    const res = await axios.get('/api/admin/unsubscribe-queue');
    setUnsubscribeQueue(res.data);
  }

  async function retryUnsubscribe(id) {
    await axios.post(`/api/admin/unsubscribe-queue/retry/${id}`);
    fetchUnsubscribeQueue();
  }

  async function markFailedUnsubscribe(id) {
    await axios.post(`/api/admin/unsubscribe-queue/mark-failed/${id}`);
    fetchUnsubscribeQueue();
  }

  return (
    <div>
      <h2>Unsubscribe Queue</h2>
      <ul>
        {unsubscribeQueue.map(u => (<li key={u.id}>{u.sender} - {u.status} <button onClick={() => retryUnsubscribe(u.id)}>Retry</button> <button onClick={() => markFailedUnsubscribe(u.id)}>Mark Failed</button></li>))}
      </ul>
    </div>
  );
}

export default UnsubscribeQueue;