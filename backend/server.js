const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const suspiciousWords = [
  'shocking',
  'secret',
  'miracle',
  'alien',
  'conspiracy',
  'government hiding',
  'breaking truth',
];

function countMatches(text) {
  const lowerText = text.toLowerCase();

  const matchedWords = suspiciousWords.filter((word) => {
    if (word.includes(' ')) {
      return lowerText.includes(word);
    }
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    return regex.test(lowerText);
  });

  const totalCount = matchedWords.reduce((count, word) => {
    if (word.includes(' ')) {
      return count + (lowerText.match(new RegExp(word, 'gi')) || []).length;
    }

    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    return count + (lowerText.match(regex) || []).length;
  }, 0);

  return { matchedWords, totalCount };
}

app.get('/', (req, res) => {
  res.json({ message: 'TruthGuard Backend Running' });
});

app.post('/analyze', (req, res) => {
  const { article } = req.body;

  if (!article || typeof article !== 'string') {
    return res.status(400).json({ error: 'Please provide an article text string.' });
  }

  const { matchedWords, totalCount } = countMatches(article);

  const prediction = totalCount > 0 ? 'Likely Fake' : 'Likely Real';
  const confidence = totalCount > 0
    ? Math.min(98, 55 + totalCount * 8 + matchedWords.length * 3)
    : 78;

  res.json({
    prediction,
    confidence,
    matchedWords,
  });
});

app.listen(PORT, () => {
  console.log(`TruthGuard backend running on http://localhost:${PORT}`);
});
