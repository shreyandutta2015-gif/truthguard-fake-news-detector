// ── Nav toggle ───────────────────────────────────────────────────────────────
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => navLinks.classList.toggle('active'));
}

// ── Auth helpers ─────────────────────────────────────────────────────────────
function getUser() {
  try { return JSON.parse(localStorage.getItem('tg_user')); } catch { return null; }
}
function setUser(user) {
  localStorage.setItem('tg_user', JSON.stringify(user));
}
function clearUser() {
  localStorage.removeItem('tg_user');
}

// Update nav to show logout if logged in
(function updateNav() {
  const user = getUser();
  const loginLinks = document.querySelectorAll('a[href="login.html"]');
  loginLinks.forEach(link => {
    if (user) {
      link.textContent = `Logout (${user.name.split(' ')[0]})`;
      link.href = '#';
      link.addEventListener('click', e => {
        e.preventDefault();
        clearUser();
        window.location.href = 'login.html';
      });
    }
  });
})();

const API = 'https://truthguard-backend-23f6.onrender.com';

// ── Detector page ─────────────────────────────────────────────────────────────
const detectorForm = document.getElementById('detectorForm');
const resultCard = document.getElementById('resultCard');
const resultLabel = document.getElementById('resultLabel');
const resultSummary = document.getElementById('resultSummary');
const resultConfidence = document.getElementById('resultConfidence');
const resultCategory = document.getElementById('resultCategory');
const resultWords = document.getElementById('resultWords');
const confidenceBar = document.getElementById('confidenceBar');

// File upload handler
const fileInput = document.getElementById('fileInput');
if (fileInput) {
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const textarea = document.getElementById('detectorInput');
      if (textarea) textarea.value = e.target.result;
    };
    reader.readAsText(file);
  });
}

if (detectorForm && resultCard) {
  detectorForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const text = document.getElementById('detectorInput').value.trim();
    if (!text) { alert('Please enter text to analyze.'); return; }

    // Show loading state
    resultCard.hidden = false;
    resultLabel.textContent = 'Analyzing...';
    resultLabel.style.background = 'rgba(59,130,246,0.12)';
    resultLabel.style.color = 'var(--primary)';
    resultSummary.textContent = 'Sending your article to the backend...';
    resultConfidence.textContent = '--';
    resultCategory.textContent = '--';
    resultWords.textContent = 'Loading...';
    if (confidenceBar) { confidenceBar.style.width = '0%'; confidenceBar.style.background = 'var(--primary)'; }

    try {
      const user = getUser();
      const response = await fetch(`${API}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article: text, userId: user?.id }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Backend request failed.');

      const pct = Math.round(data.confidence);
      resultLabel.textContent = data.prediction;
      resultConfidence.textContent = `${pct}%`;
      resultWords.textContent = data.matchedWords.length > 0 ? data.matchedWords.join(', ') : 'None found';
      resultCategory.textContent = data.categories?.length > 0
        ? data.categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(', ')
        : 'General';

      if (confidenceBar) {
        confidenceBar.style.width = `${pct}%`;
      }

      if (data.prediction === 'Likely Fake') {
        resultLabel.style.background = 'rgba(239,68,68,0.12)';
        resultLabel.style.color = 'var(--danger)';
        resultSummary.textContent = 'This text contains suspicious wording flagged as likely fake news.';
        if (confidenceBar) confidenceBar.style.background = 'var(--danger)';
      } else if (data.prediction === 'Suspicious') {
        resultLabel.style.background = 'rgba(245,158,11,0.12)';
        resultLabel.style.color = 'var(--warning)';
        resultSummary.textContent = 'This text contains some suspicious language. Verify with trusted sources.';
        if (confidenceBar) confidenceBar.style.background = 'var(--warning)';
      } else {
        resultLabel.style.background = 'rgba(34,197,94,0.12)';
        resultLabel.style.color = 'var(--success)';
        resultSummary.textContent = 'No suspicious keywords detected. This text appears credible.';
        if (confidenceBar) confidenceBar.style.background = 'var(--success)';
      }
    } catch (error) {
      resultLabel.textContent = 'Error';
      resultLabel.style.background = 'rgba(239,68,68,0.12)';
      resultLabel.style.color = 'var(--danger)';
      resultSummary.textContent = 'Unable to connect to the backend. Make sure the server is running on port 3000.';
      resultConfidence.textContent = '--';
      resultWords.textContent = 'Unavailable';
      console.error(error);
    }
  });
}

// ── Login page ────────────────────────────────────────────────────────────────
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = loginForm.querySelector('button[type="submit"]');
    btn.textContent = 'Logging in...';
    btn.disabled = true;

    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUser({ id: data.userId, name: data.name });
      window.location.href = 'detector.html';
    } catch (err) {
      alert(err.message || 'Login failed.');
      btn.textContent = 'Login';
      btn.disabled = false;
    }
  });
}

// ── Register page ─────────────────────────────────────────────────────────────
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirm = document.getElementById('registerPasswordConfirm').value;

    if (password !== confirm) { alert('Passwords do not match.'); return; }
    if (password.length < 6) { alert('Password must be at least 6 characters.'); return; }

    const btn = registerForm.querySelector('button[type="submit"]');
    btn.textContent = 'Creating account...';
    btn.disabled = true;

    try {
      const res = await fetch(`${API}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUser({ id: data.userId, name: data.name });
      window.location.href = 'detector.html';
    } catch (err) {
      alert(err.message || 'Registration failed.');
      btn.textContent = 'Register';
      btn.disabled = false;
    }
  });
}

// ── History page ──────────────────────────────────────────────────────────────
const historyTableBody = document.getElementById('historyTableBody');
const historyFilter = document.getElementById('historyFilter');
const historySearch = document.getElementById('historySearch');
const clearHistoryBtn = document.getElementById('clearHistory');

let allHistory = [];

function tagClass(prediction) {
  if (prediction === 'Likely Fake') return 'tag-danger';
  if (prediction === 'Suspicious') return 'tag-warning';
  return 'tag-success';
}

function renderHistory(items) {
  if (!historyTableBody) return;
  if (items.length === 0) {
    historyTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem">No history found.</td></tr>';
    return;
  }
  historyTableBody.innerHTML = items.map(h => `
    <tr>
      <td>${h.date}</td>
      <td>${h.snippet}</td>
      <td><span class="tag ${tagClass(h.prediction)}">${h.prediction}</span></td>
      <td>${Math.round(h.confidence)}%</td>
    </tr>
  `).join('');
}

function filterHistory() {
  const filter = historyFilter?.value || 'all';
  const search = historySearch?.value.toLowerCase() || '';
  let items = [...allHistory];
  if (filter !== 'all') {
    const map = { true: 'Likely Real', misleading: 'Suspicious', false: 'Likely Fake' };
    items = items.filter(h => h.prediction === map[filter]);
  }
  if (search) items = items.filter(h => h.snippet.toLowerCase().includes(search));
  renderHistory(items);
}

async function loadHistory() {
  if (!historyTableBody) return;
  const user = getUser();
  if (!user) {
    historyTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem">Please <a href="login.html" style="color:var(--primary)">login</a> to see your history.</td></tr>';
    return;
  }
  try {
    const res = await fetch(`${API}/history/${user.id}`);
    allHistory = await res.json();
    renderHistory(allHistory);
  } catch {
    historyTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem">Could not load history. Make sure the server is running.</td></tr>';
  }
}

if (historyFilter) historyFilter.addEventListener('change', filterHistory);
if (historySearch) historySearch.addEventListener('input', filterHistory);

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener('click', async () => {
    const user = getUser();
    if (!user) { alert('Please login first.'); return; }
    if (!confirm('Clear all your history?')) return;
    try {
      await fetch(`${API}/history/${user.id}`, { method: 'DELETE' });
      allHistory = [];
      renderHistory([]);
    } catch {
      alert('Could not clear history. Make sure the server is running.');
    }
  });
}

loadHistory();
