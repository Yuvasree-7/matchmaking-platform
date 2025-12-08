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
    'https://match-making-ai.netlify.app/', // ⚠ UPDATE WITH YOUR NETLIFY URL
  ],
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json());

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

// Root route - shows API is running
app.get('/', (req, res) => {
  res.json({ 
    message: '✅ Matchmaking AI Proxy Server',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      health: 'GET /health',
      extractTags: 'POST /extract-tags',
      extractSearchTags: 'POST /extract-search-tags'
    },
    note: 'Backend is working! Use the endpoints above.'
  });
});

// Health check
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

    const prompt = `Extract ONLY simple, short tags from this bio. Return ONLY JSON format.

Rules:
- location: ONLY city name (coimbatore, chennai, madurai, salem, erode, trichy) - lowercase, one word
- academics: ONLY degree abbreviation (be, btech, diploma, bsc, mca, mba) - lowercase, no extra details
- skills: ONLY job title (software engineer, web developer, data analyst, ui designer) - lowercase, 2-3 words max
- If not found, use ""
- Keep it SIMPLE and SHORT

Examples:
Bio: "I am a software engineer in Chennai with BE degree"
JSON: {"location":"chennai","academics":"be","skills":"software engineer"}

Bio: "Python developer from Madurai"
JSON: {"location":"madurai","academics":"","skills":"python developer"}

Now extract from this bio:
"${bio}"

Return ONLY the JSON object, nothing else:`;

    console.log('🤖 Calling NVIDIA API...');

    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
      'Authorization': 'Bearer ' + NVIDIA_API_KEY,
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
      const errorText = await response.text();
      console.error('❌ NVIDIA API error:', response.status, errorText);
      throw new Error(NVIDIA API error: ${response.status});
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();
    
    content = content.replace(/json\n?/g, '').replace(/\n?/g, '').trim();

    let tags;
    try {
      tags = JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        tags = JSON.parse(jsonMatch[0]);
      } else {
        console.error('❌ Could not parse AI response:', content);
        throw new Error('Could not parse AI response');
      }
    }

    const result = {
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    };

    console.log('✅ Extracted tags:', result);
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
      console.error('❌ NVIDIA_API_KEY not configured');
      return res.status(500).json({ 
        error: 'NVIDIA API key not configured',
        fallback: { location: '', academics: '', skills: '' }
      });
    }

    const prompt = `Extract ONLY simple, short search criteria from this query. Return ONLY JSON format.

Rules:
- location: ONLY city name (coimbatore, chennai, madurai, salem, erode, trichy) - lowercase, one word
- academics: ONLY degree abbreviation (be, btech, diploma, bsc, mca, mba) - lowercase
- skills: ONLY job title (software engineer, web developer, data analyst) - lowercase, 2-3 words max
- If not mentioned, use ""
- Keep it SIMPLE and SHORT

Examples:
Query: "software engineer in chennai"
JSON: {"location":"chennai","academics":"","skills":"software engineer"}

Query: "BE graduate coimbatore"
JSON: {"location":"coimbatore","academics":"be","skills":""}

Query: "chennai"
JSON: {"location":"chennai","academics":"","skills":""}

Now extract from this query:
"${query}"

Return ONLY the JSON object, nothing else:`;

    console.log('🔍 Calling NVIDIA API for search...');

    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': Bearer ${NVIDIA_API_KEY},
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
      const errorText = await response.text();
      console.error('❌ NVIDIA API error:', response.status, errorText);
      throw new Error(NVIDIA API error: ${response.status});
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();
    
    content = content.replace(/json\n?/g, '').replace(/\n?/g, '').trim();

    let tags;
    try {
      tags = JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        tags = JSON.parse(jsonMatch[0]);
      } else {
        console.error('❌ Could not parse AI response:', content);
        throw new Error('Could not parse AI response');
      }
    }

    const result = {
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    };

    console.log('✅ Search tags extracted:', result);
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

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Endpoint not found',
    available_endpoints: {
      root: 'GET /',
      health: 'GET /health',
      extractTags: 'POST /extract-tags',
      extractSearchTags: 'POST /extract-search-tags'
    }
  });
});

app.listen(PORT, () => {
  console.log(🚀 AI Proxy running on port ${PORT});
  console.log(📍 Environment: ${process.env.NODE_ENV || 'development'});
  console.log(🔑 NVIDIA API configured: ${!!NVIDIA_API_KEY});
});

