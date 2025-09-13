import React, { useState } from 'react';
import axios from 'axios';

function Login() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    try {
      await axios.post('/api/admin/login', { password });
      setError('');
      window.location.href = '/';
    } catch (err) {
      setError('Login failed');
    }
  }

  return (
    <div>
      <h2>Admin Login</h2>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      <form onSubmit={submit}>
        <div>
          <label>Password: </label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <div style={{ marginTop: 8 }}>
          <button type="submit">Sign In</button>
        </div>
      </form>
    </div>
  );
}

export default Login;
