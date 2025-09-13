import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import Accounts from './components/Accounts';
import Safelist from './components/Safelist';
import BlockedSenders from './components/BlockedSenders';
import Quarantine from './components/Quarantine';
import VipRules from './components/VipRules';
import UnsubscribeQueue from './components/UnsubscribeQueue';
import Logs from './components/Logs';
import Login from './components/Login';
import axios from 'axios';
import { useEffect, useState } from 'react';

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get('/api/admin/whoami');
        if (res.data && res.data.user) setUser(res.data.user);
      } catch (err) {
        setUser(null);
      }
    })();
  }, []);

  async function logout() {
    await axios.post('/api/admin/logout');
    setUser(null);
    window.location.href = '/login';
  }

  return (
    <Router>
      <div className="app-root">
        <header className="app-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1>Email Whisperer</h1>
              <div className="app-sub">Admin Dashboard</div>
            </div>
            <div>
              {user ? (
                <>
                  <span style={{ marginRight: 12 }}>Signed in</span>
                  <button onClick={logout}>Sign out</button>
                </>
              ) : (
                <a href="/login" style={{ color: 'white', textDecoration: 'underline' }}>Sign in</a>
              )}
            </div>
          </div>
        </header>
        <div className="app-body">
          <aside className="app-nav">
              <NavLink to="/accounts" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Accounts</NavLink>
              <NavLink to="/safelist" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Safelist</NavLink>
              <NavLink to="/blocked" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Blocked Senders</NavLink>
              <NavLink to="/quarantine" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Quarantine</NavLink>
              <NavLink to="/vip-rules" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>VIP Rules</NavLink>
              <NavLink to="/unsubscribe-queue" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Unsubscribe Queue</NavLink>
              <NavLink to="/logs" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Logs</NavLink>
          </aside>
          <main className="app-main">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/safelist" element={<Safelist />} />
              <Route path="/blocked" element={<BlockedSenders />} />
              <Route path="/quarantine" element={<Quarantine />} />
              <Route path="/vip-rules" element={<VipRules />} />
              <Route path="/unsubscribe-queue" element={<UnsubscribeQueue />} />
              <Route path="/logs" element={<Logs />} />
              <Route path="/" element={<Accounts />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

export default App;
