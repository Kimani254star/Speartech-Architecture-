/* Login for the 3D studio. Each user can read and write only their own drawing (enforced by studio-login.sql). */
(function () {
  const BASE = 'https://dvyboakfwecqnjqjczur.supabase.co', KEY = 'sb_publishable__bL-cHZPo4AejqQXtf0HTg_x5TjXPDe';
  const SKEY = 'archstudio_session_v2';
  // who used this device before the move to the shared project: their on-screen drawing is carried over
  let oldEmail = ''; try { oldEmail = JSON.parse(localStorage.getItem('archstudio_session') || sessionStorage.getItem('archstudio_session')).email; } catch (e) {}
  const read = () => { try { return JSON.parse(localStorage.getItem(SKEY) || sessionStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
  let session = read(), remember = !!localStorage.getItem(SKEY), saved = null, loading = false, mode = 'login';
  const clear = () => { session = saved = null; localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY); };
  const keep = (r) => {
    session = { token: r.access_token, refresh: r.refresh_token, until: Date.now() + (r.expires_in - 60) * 1000, id: r.user.id, email: r.user.email, meta: r.user.user_metadata || {} };
    (remember ? localStorage : sessionStorage).setItem(SKEY, JSON.stringify(session));
  };
  async function api(path, body, token, extra) {
    const r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', headers: { apikey: KEY, Authorization: 'Bearer ' + (token || KEY), 'Content-Type': 'application/json', ...extra }, body: body && JSON.stringify(body) });
    const text = await r.text(), json = text ? JSON.parse(text) : null;
    if (!r.ok) throw Object.assign(new Error((json && (json.msg || json.message || json.error_description)) || 'Error ' + r.status), { status: r.status });
    return json;
  }
  async function token() {
    if (Date.now() > session.until) keep(await api('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }));
    return session.token;
  }

  const css = document.createElement('style');
  css.textContent = `#au{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:#0b0f19;font-family:system-ui,sans-serif;padding:8px}
#au .card{display:flex;width:min(780px,100%);max-height:100%;overflow:auto;background:#fff;color:#0f172a;border-radius:14px}
#au .side{width:50%;background:#1d4ed8;color:#fff;padding:36px;display:flex;flex-direction:column;justify-content:center;gap:12px}
#au form{flex:1;padding:32px;display:flex;flex-direction:column;gap:12px}
#au input:not([type=checkbox]){border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;font-size:14px;background:#fff;color:#0f172a}
#au .go{background:#1d4ed8;color:#fff;border:0;border-radius:8px;padding:11px;font-weight:700;cursor:pointer}
#au .tabs{display:flex;gap:6px}#au .tabs button{flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:7px;background:#f1f5f9;cursor:pointer}
#au .tabs button.on{background:#fff;border-color:#1d4ed8;font-weight:700}
#au.login .new{display:none}
#au-msg{font-size:13px;color:#b91c1c;min-height:18px}
#au-user{position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:9998;display:none;gap:8px;align-items:center;background:#0f172a;color:#fff;border-radius:99px;padding:4px 6px 4px 12px;font:12px system-ui}
#au-user button{background:#fff;color:#0f172a;border:0;border-radius:99px;padding:3px 10px;cursor:pointer}
@media(max-width:640px){#au .side{display:none}}`;
  document.head.appendChild(css);
  const box = document.createElement('div');
  box.id = 'au'; box.className = 'login';
  box.innerHTML = `<div class="card"><div class="side"><b>Speartech ArchStudio</b><h2 style="font-size:28px;font-weight:800">Your drawings, private to you</h2><p>Sign in to open your own 3D work and carry on where you left it.</p></div>
<form><div class="tabs"><button type="button" data-m="login">Login</button><button type="button" data-m="new">Create account</button></div>
<input name="email" type="email" placeholder="Email" required autocomplete="email">
<input class="new" name="full" placeholder="Full name">
<input class="new" name="company" placeholder="Company name">
<input name="pass" type="password" placeholder="Password" required minlength="6" autocomplete="current-password">
<input class="new" name="pass2" type="password" placeholder="Confirm password" autocomplete="new-password">
<label style="font-size:13px"><input type="checkbox" name="rem" checked> Remember me</label>
<button class="go">Login</button><div id="au-msg"></div><a href="index.html" style="font-size:13px;color:#1d4ed8">← Back to website</a></form></div>`;
  const user = document.createElement('div');
  user.id = 'au-user'; user.innerHTML = '<span></span><button type="button">Log out</button>';
  document.body.append(box, user);
  const form = box.querySelector('form'), f = form.elements, msg = (t) => { box.querySelector('#au-msg').textContent = t || ''; };
  const setMode = (m) => { mode = m; box.className = m; msg(''); box.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m)); box.querySelector('.go').textContent = m === 'new' ? 'Create account' : 'Login'; };
  box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
  setMode('login');
  box.addEventListener('keydown', e => e.stopPropagation());   // typing must not trigger drawing shortcuts

  form.onsubmit = async (e) => {
    e.preventDefault(); msg('');
    const email = f.email.value.trim().toLowerCase(), password = f.pass.value;
    remember = f.rem.checked;
    try {
      if (mode === 'new') {
        if (password !== f.pass2.value) return msg('The two passwords do not match.');
        const r = await api('/auth/v1/signup', { email, password, data: { full_name: f.full.value.trim(), company: f.company.value.trim() } });
        if (!r.access_token) { setMode('login'); return msg('Check your email to confirm the account, then log in.'); }
        keep(r);
      } else keep(await api('/auth/v1/token?grant_type=password', { email, password }));
      form.reset();
    } catch (err) { msg(err.message); }
  };

  async function load() {
    loading = true;
    try {
      const rows = await api('/rest/v1/studio_drawings?select=data&user_id=eq.' + session.id, null, await token());
      const carry = !rows[0] && oldEmail && oldEmail === session.email;
      if (!carry) window.studioData.set(rows[0] ? rows[0].data : { objects: [] });
      saved = carry ? '' : JSON.stringify(window.studioData.get());   // '' makes the next save upload it
      box.style.display = 'none'; msg('');
    } catch (err) {
      if (err.status === 401 || err.status === 400) clear();
      msg(/studio_drawings/.test(err.message) ? 'Setup needed: run studio-login.sql in Supabase.' : 'Could not open your drawing: ' + err.message);
    }
    loading = false;
  }
  async function save() {
    if (!session || saved === null) return true;   // never save before the user's own drawing has loaded
    const now = JSON.stringify(window.studioData.get());
    if (now === saved) return true;
    try {
      await api('/rest/v1/studio_drawings', { user_id: session.id, data: JSON.parse(now), updated_at: new Date().toISOString() }, await token(), { Prefer: 'resolution=merge-duplicates,return=minimal' });
      saved = now; return true;
    } catch (e) { return false; }
  }
  user.querySelector('button').onclick = async () => {
    if (!(await save()) && !confirm('Your latest changes could not be saved. Log out anyway?')) return;
    clear(); location.reload();   // reload so nothing of this user stays on screen
  };

  let retry = 0;
  setInterval(() => {
    const root = document.getElementById('studioRoot'), inStudio = !!root && root.getClientRects().length > 0 && !!window.studioData;
    const ready = session && saved !== null;
    box.style.display = inStudio && !ready ? 'flex' : 'none';
    user.style.display = inStudio && ready ? 'flex' : 'none';
    if (ready) user.firstChild.textContent = session.meta.company || session.email;
    if (inStudio && session && saved === null && !loading && Date.now() > retry) { retry = Date.now() + 5000; load(); }
  }, 300);
  setInterval(save, 4000);
  window.addEventListener('pagehide', save);
})();
