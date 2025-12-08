require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// CORS Configuration
const corsOptions = {
  origin: [
    'http://localhost:8000',
    'http://localhost:5500',
    'https://match-making-ai.netlify.app', 
  ],
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json());

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

// Root route
app.get('/', (req, res) => {
  res.json({
    message: '✅ Matchmaking AI Proxy Server',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      health: 'GET /health',
      extractTags: 'POST /extract-tags',
      extractSearchTags: 'POST /extract-search-tags'
    }
  });
});

// Health route
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    nvidia_api_configured: !!NVIDIA_API_KEY
  });
});

// Extract tags from bio
app.post('/extract-tags', async (req, res) => {
  try {
    const { bio } = req.body;

    if (!bio || bio.trim() === '') {
      return res.json({ location: '', academics: '', skills: '' });
    }

    if (!NVIDIA_API_KEY) {
      console.error('❌ NVIDIA_API_KEY not configured');
      return res.status(500).json({
        error: 'NVIDIA API key not configured',
        fallback: { location: '', academics: '', skills: '' }
      });
    }

    const prompt = `Extract ONLY simple, short tags from this bio. Return ONLY JSON.

Rules:
- location: ONLY city name (coimbatore, chennai, madurai, salem, erode, trichy)
- academics: ONLY degree abbreviation (be, btech, diploma, bsc, mca, mba)
- skills: ONLY job title (software engineer, web developer, data analyst)
- If not found: ""
- All lowercase
- Keep it short

Bio: "${bio}"
Return ONLY JSON:`;


    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${NVIDIA_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta/llama-3.1-8b-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 100
      })
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`NVIDIA API error: ${response.status} → ${text}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    content = content.replace(/json/i, '').trim();

    let tags = {};
    try {
      tags = JSON.parse(content);
    } catch (err) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) tags = JSON.parse(jsonMatch[0]);
      else throw new Error('Unable to parse JSON from AI response');
    }

    const result = {
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    };

    res.json(result);

  } catch (error) {
    console.error('❌ Error:', error);
    res.status(500).json({
      error: 'Failed to extract tags',
      details: error.message,
      fallback: { location: '', academics: '', skills: '' }
    });
  }
});

// Extract search tags
app.post('/extract-search-tags', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.trim() === '') {
      return res.json({ location: '', academics: '', skills: '' });
    }

    if (!NVIDIA_API_KEY) {
      return res.status(500).json({
        error: 'NVIDIA API key not configured',
        fallback: { location: '', academics: '', skills: '' }
      });
    }

    const prompt = `Extract search filters (location, academics, skills) from this query. Return JSON only.

Query: "${query}"
Return ONLY JSON:`;


    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${NVIDIA_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta/llama-3.1-8b-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 100
      })
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`NVIDIA API error: ${response.status} → ${text}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    let tags = {};
    try {
      tags = JSON.parse(content);
    } catch (err) {
      const match = content.match(/\{[\s\S]*\}/);
      if (match) tags = JSON.parse(match[0]);
      else throw new Error('Unable to parse JSON from AI response');
    }

    res.json({
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to extract search tags',
      details: error.message,
      fallback: { location: '', academics: '', skills: '' }
    });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 AI Proxy running on port ${PORT}`);
  console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔑 NVIDIA API configured: ${!!NVIDIA_API_KEY}`);
});
