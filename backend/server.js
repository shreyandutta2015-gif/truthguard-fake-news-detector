const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ── File paths for simple JSON storage ──────────────────────────────────────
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

// ── Suspicious word categories ───────────────────────────────────────────────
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

function analyzeText(text) {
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

  const uniqueMatched = [...new Set(matchedWords)];
  const totalCount = uniqueMatched.length;

  let prediction, confidence;

  if (totalCount === 0) {
    prediction = 'Likely Real';
    confidence = 78;
  } else if (totalCount <= 2) {
    prediction = 'Suspicious';
    confidence = Math.min(70, 45 + totalCount * 10);
  } else {
    prediction = 'Likely Fake';
    confidence = Math.min(98, 55 + totalCount * 5 + matchedCategories.size * 4);
  }

  return {
    prediction,
    confidence,
    matchedWords: uniqueMatched,
    categories: [...matchedCategories],
  };
}

// ── Routes ───────────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({ message: 'TruthGuard Backend Running' });
});

// Analyze
app.post('/analyze', (req, res) => {
  const { article, userId } = req.body;

  if (!article || typeof article !== 'string') {
    return res.status(400).json({ error: 'Please provide an article text string.' });
  }

  const result = analyzeText(article);

  // Save to history if userId provided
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
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      timestamp: Date.now(),
    });
    writeJSON(HISTORY_FILE, history);
  }

  res.json(result);
});

// Register
app.post('/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const users = readJSON(USERS_FILE);
  if (users.find(u => u.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: crypto.randomUUID(),
    name,
    email,
    password: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeJSON(USERS_FILE, users);

  res.json({ message: 'Account created successfully.', userId: newUser.id, name: newUser.name });
});

// Login
app.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.email === email && u.password === hashPassword(password));

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  res.json({ message: 'Login successful.', userId: user.id, name: user.name });
});

// Get history for a user
app.get('/history/:userId', (req, res) => {
  const { userId } = req.params;
  const history = readJSON(HISTORY_FILE);
  const userHistory = history.filter(h => h.userId === userId);
  res.json(userHistory);
});

// Clear history for a user
app.delete('/history/:userId', (req, res) => {
  const { userId } = req.params;
  const history = readJSON(HISTORY_FILE);
  const filtered = history.filter(h => h.userId !== userId);
  writeJSON(HISTORY_FILE, filtered);
  res.json({ message: 'History cleared.' });
});

app.listen(PORT, () => {
  console.log(`TruthGuard backend running on http://localhost:${PORT}`);
});
