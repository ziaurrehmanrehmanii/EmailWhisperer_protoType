import React, { useEffect, useState } from 'react';
import axios from 'axios';

function VipRules() {
  const [vipRules, setVipRules] = useState([]);

  useEffect(() => {
    fetchVipRules();
  }, []);

  async function fetchVipRules() {
    const res = await axios.get('/api/admin/vip-rules');
    setVipRules(res.data);
  }

  async function addVipRule() {
    const val = prompt('Enter email, domain, or keyword');
    const type = val.includes('@') ? 'email' : (val.includes('.') ? 'domain' : 'keyword');
    await axios.post('/api/admin/vip-rules', { value: val, type });
    fetchVipRules();
  }

  async function removeVipRule(id) {
    await axios.delete(`/api/admin/vip-rules/${id}`);
    fetchVipRules();
  }

  return (
    <div>
      <h2>VIP Rules</h2>
      <button onClick={addVipRule}>Add VIP Rule</button>
      <ul>
        {vipRules.map(v => (<li key={v.id}>{v.type}: {v.value} <button onClick={() => removeVipRule(v.id)}>Remove</button></li>))}
      </ul>
    </div>
  );
}

export default VipRules;