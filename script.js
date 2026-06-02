const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    navLinks.classList.toggle('active');
  });
}

const detectorForm = document.getElementById('detectorForm');
const resultCard = document.getElementById('resultCard');
const resultLabel = document.getElementById('resultLabel');
const resultSummary = document.getElementById('resultSummary');
const resultConfidence = document.getElementById('resultConfidence');
const resultCategory = document.getElementById('resultCategory');
const resultWords = document.getElementById('resultWords');

if (detectorForm && resultCard) {
  detectorForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const text = document.getElementById('detectorInput').value.trim();
    if (!text) {
      alert('Please enter text to analyze.');
      return;
    }

    resultCard.hidden = false;
    resultLabel.textContent = 'Analyzing...';
    resultLabel.style.background = 'rgba(59, 130, 246, 0.12)';
    resultLabel.style.color = 'var(--primary)';
    resultSummary.textContent = 'Sending your article to the backend...';
    resultConfidence.textContent = '--';
    resultCategory.textContent = 'Live API result';
    resultWords.textContent = 'Loading...';

    try {
      const response = await fetch('http://localhost:3000/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ article: text }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Backend request failed.');
      }

      resultLabel.textContent = data.prediction;
      resultConfidence.textContent = `${Math.round(data.confidence)}%`;
      resultWords.textContent = data.matchedWords.length > 0
        ? data.matchedWords.join(', ')
        : 'No suspicious words found';
      resultCategory.textContent = 'Live API result';

      if (data.prediction === 'Likely Fake') {
        resultLabel.style.background = 'rgba(239, 68, 68, 0.12)';
        resultLabel.style.color = 'var(--danger)';
        resultSummary.textContent = 'This text contains suspicious wording that the backend flagged as likely fake.';
      } else {
        resultLabel.style.background = 'rgba(34, 197, 94, 0.12)';
        resultLabel.style.color = 'var(--success)';
        resultSummary.textContent = 'The backend did not find suspicious keywords in this text.';
      }
    } catch (error) {
      resultLabel.textContent = 'Error';
      resultLabel.style.background = 'rgba(239, 68, 68, 0.12)';
      resultLabel.style.color = 'var(--danger)';
      resultSummary.textContent = 'Unable to connect to the backend. Make sure the server is running on port 3000.';
      resultConfidence.textContent = '--';
      resultWords.textContent = 'Unavailable';
      console.error(error);
      alert(error.message || 'Unable to analyze text right now.');
    }
  });
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    alert('Login is not connected yet. This frontend is ready for backend integration.');
  });
}

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    alert('Register is not connected yet. This frontend is ready for backend integration.');
  });
}

const clearHistory = document.getElementById('clearHistory');
if (clearHistory) {
  clearHistory.addEventListener('click', () => {
    if (confirm('Clear all history entries from this page?')) {
      document.getElementById('historyTableBody').innerHTML = '';
    }
  });
}
