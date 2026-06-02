const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const HF_TOKEN = process.env.HF_TOKEN;
const HF_MODEL = 'https://api-inference.huggingface.co/models/hamzab/roberta-fake-news-classification';

app.use(cors());
app.use(express.json());

const USERS_FILE = path.join(__dirname, 'users.json');
const HISTORY_FILE = path.join(__dirname, 'history.json');

function readJSON(file) {
  if (!fs.existsSync(file)) return [];
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function hashPassword(password) {
  return crypto.createHash('sha256').update(password + 'truthguard_salt').digest('hex');
}

// ── Keyword categories (fallback + enrichment) ───────────────────────────────
const categories = {
  sensational: [
    'shocking', 'unbelievable', 'mind-blowing', 'explosive', 'bombshell',
    'jaw-dropping', 'stunning', 'outrageous', 'scandalous', 'incredible',
    'astounding', 'sensational', 'earth-shattering', 'breaking truth',
  ],
  conspiracy: [
    'secret', 'conspiracy', 'government hiding', 'they don\'t want you to know',
    'cover-up', 'coverup', 'deep state', 'new world order', 'illuminati',
    'shadow government', 'false flag', 'staged', 'crisis actor', 'hoax',
    'wake up', 'sheeple', 'mainstream media lies', 'suppressed truth',
  ],
  medical: [
    'miracle cure', 'miracle', 'doctors hate', 'big pharma', 'poison vaccine',
    'toxin', 'cure cancer', 'detox', 'cleanse', 'natural remedy cures',
    'doctors don\'t want', '100% effective', 'guaranteed cure',
  ],
  alien: [
    'alien', 'ufo', 'extraterrestrial', 'reptilian', 'shapeshifter',
    'ancient aliens', 'area 51 proof',
  ],
  financial: [
    'get rich quick', 'guaranteed profit', 'unlimited income', 'secret investment',
    'banks don\'t want', 'free money', 'instant wealth',
  ],
};

function keywordAnalysis(text) {
  const lowerText = text.toLowerCase();
  const matchedWords = [];
  const matchedCategories = new Set();

  for (const [category, words] of Object.entries(categories)) {
    for (const word of words) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = word.includes(' ')
        ? new RegExp(escaped, 'gi')
        : new RegExp(`\\b${escaped}\\b`, 'gi');
      if (regex.test(lowerText)) {
        matchedWords.push(word);
        matchedCategories.add(category);
      }
    }
  }
  return {
    matchedWords: [...new Set(matchedWords)],
    categories: [...matchedCategories],
  };
}

// ── Hugging Face ML call ─────────────────────────────────────────────────────
async function mlAnalysis(text) {
  if (!HF_TOKEN) return null;
  try {
    const response = await fetch(HF_MODEL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${HF_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inputs: text.slice(0, 512) }),
    });

    if (!response.ok) return null;
    const data = await response.json();

    // Model returns array of [{label, score}]
    if (!Array.isArray(data) || !data[0]) return null;
    const results = Array.isArray(data[0]) ? data[0] : data;

    const fakeResult = results.find(r =>
      r.label.toLowerCase().includes('fake') ||
      r.label.toLowerCase().includes('0') ||
      r.label === 'LABEL_0'
    );
    const realResult = results.find(r =>
      r.label.toLowerCase().includes('real') ||
      r.label.toLowerCase().includes('1') ||
      r.label === 'LABEL_1'
    );

    const fakeScore = fakeResult?.score || 0;
    const realScore = realResult?.score || 0;

    return { fakeScore, realScore };
  } catch (err) {
    console.error('HF API error:', err.message);
    return null;
  }
}

// ── Combined analysis ────────────────────────────────────────────────────────
async function analyzeText(text) {
  const { matchedWords, categories: matchedCategories } = keywordAnalysis(text);
  const ml = await mlAnalysis(text);

  let prediction, confidence, method;

  if (ml) {
    // ML available — use it as primary signal
    method = 'ml+keywords';
    const mlFakePercent = ml.fakeScore * 100;
    const keywordBoost = Math.min(20, matchedWords.length * 3);

    if (mlFakePercent >= 65) {
      prediction = 'Likely Fake';
      confidence = Math.min(98, Math.round(mlFakePercent + keywordBoost));
    } else if (mlFakePercent >= 40) {
      prediction = 'Suspicious';
      confidence = Math.min(75, Math.round(mlFakePercent + keywordBoost));
    } else {
      prediction = 'Likely Real';
      confidence = Math.min(95, Math.round((1 - ml.fakeScore) * 100));
      // Override if many keywords even if ML says real
      if (matchedWords.length >= 4) {
        prediction = 'Suspicious';
        confidence = Math.min(75, 50 + matchedWords.length * 3);
      }
    }
  } else {
    // Fallback to keyword-only
    method = 'keywords';
    const totalCount = matchedWords.length;
    if (totalCount === 0) {
      prediction = 'Likely Real';
      confidence = 78;
    } else if (totalCount <= 2) {
      prediction = 'Suspicious';
      confidence = Math.min(70, 45 + totalCount * 10);
    } else {
      prediction = 'Likely Fake';
      confidence = Math.min(98, 55 + totalCount * 5 + matchedCategories.length * 4);
    }
  }

  return { prediction, confidence, matchedWords, categories: matchedCategories, method };
}

// ── Routes ───────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ message: 'TruthGuard Backend Running', ml: !!HF_TOKEN });
});

app.post('/analyze', async (req, res) => {
  const { article, userId } = req.body;
  if (!article || typeof article !== 'string') {
    return res.status(400).json({ error: 'Please provide an article text string.' });
  }

  const result = await analyzeText(article);

  if (userId) {
    const history = readJSON(HISTORY_FILE);
    history.unshift({
      id: crypto.randomUUID(),
      userId,
      snippet: article.slice(0, 80) + (article.length > 80 ? '...' : ''),
      prediction: result.prediction,
      confidence: result.confidence,
      matchedWords: result.matchedWords,
      categories: result.categories,
      method: result.method,
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      timestamp: Date.now(),
    });
    writeJSON(HISTORY_FILE, history);
  }

  res.json(result);
});

app.post('/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields are required.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  const users = readJSON(USERS_FILE);
  if (users.find(u => u.email === email)) return res.status(409).json({ error: 'An account with this email already exists.' });
  const newUser = { id: crypto.randomUUID(), name, email, password: hashPassword(password), createdAt: new Date().toISOString() };
  users.push(newUser);
  writeJSON(USERS_FILE, users);
  res.json({ message: 'Account created successfully.', userId: newUser.id, name: newUser.name });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.email === email && u.password === hashPassword(password));
  if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
  res.json({ message: 'Login successful.', userId: user.id, name: user.name });
});

app.get('/history/:userId', (req, res) => {
  const history = readJSON(HISTORY_FILE);
  res.json(history.filter(h => h.userId === req.params.userId));
});

app.delete('/history/:userId', (req, res) => {
  const history = readJSON(HISTORY_FILE);
  writeJSON(HISTORY_FILE, history.filter(h => h.userId !== req.params.userId));
  res.json({ message: 'History cleared.' });
});

app.listen(PORT, () => {
  console.log(`TruthGuard backend running on http://localhost:${PORT}`);
  console.log(`ML mode: ${HF_TOKEN ? 'ENABLED (Hugging Face)' : 'DISABLED (keyword fallback)'}`);
});

