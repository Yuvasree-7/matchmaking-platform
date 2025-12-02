require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/extract-tags', async (req, res) => {
  try {
    const { bio } = req.body;

    if (!bio || bio.trim() === '') {
      return res.json({ location: '', academics: '', skills: '' });
    }

    const prompt = `Extract information from bio and return ONLY JSON with keys: location, academics, skills.
Rules:
- location: city name only (coimbatore, chennai, madurai, erode, salem, trichy)
- academics: qualification (BE, BTech, diploma, BSc, MCA, MBA)
- skills: profession (software engineer, web developer, data analyst, UI designer, etc)
- If not found, use ""
- Return ONLY valid JSON

Bio: "${bio}"

JSON:`;

    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${NVIDIA_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta/llama-3.1-8b-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 150
      })
    });

    if (!response.ok) {
      throw new Error(`NVIDIA API error: ${response.status}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();
    
    content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let tags;
    try {
      tags = JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        tags = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse AI response');
      }
    }

    const result = {
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    };

    res.json(result);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: 'Failed to extract tags',
      fallback: { location: '', academics: '', skills: '' }
    });
  }
});

app.post('/extract-search-tags', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.trim() === '') {
      return res.json({ location: '', academics: '', skills: '' });
    }

    const prompt = `Extract search criteria and return ONLY JSON with keys: location, academics, skills.

Query: "${query}"

JSON:`;

    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${NVIDIA_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta/llama-3.1-8b-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 150
      })
    });

    if (!response.ok) {
      throw new Error(`NVIDIA API error: ${response.status}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();
    
    content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let tags;
    try {
      tags = JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        tags = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse AI response');
      }
    }

    const result = {
      location: (tags.location || '').toLowerCase().trim(),
      academics: (tags.academics || '').toLowerCase().trim(),
      skills: (tags.skills || '').toLowerCase().trim()
    };

    res.json(result);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: 'Failed to extract tags',
      fallback: { location: '', academics: '', skills: '' }
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 AI Proxy running on http://localhost:${PORT}`);
});