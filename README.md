# Web Data Extractor with AI Integration

A Chrome Extension (Manifest v3) and Node.js backend service that uses **Google Gemini AI** to extract data from web pages using natural language instructions.

## 🌟 Features

- **🤖 AI-Powered Extraction**: Google Gemini AI for intelligent data understanding
- **🗣️ Natural Language Processing**: Describe what data you want in plain English
- **🧹 Smart HTML Preprocessing**: Automatic optimization reduces token usage by 60-90%
- **🎯 Dual Processing**: AI extraction with CSS selector fallbacks
- **🔍 Chrome Extension (MV3)**: Simple popup interface with per-field confidence display
- **📊 Advanced Confidence Scoring**: Both overall and per-field confidence with visual indicators
- **🎯 Enhanced CSS Fallbacks**: 6-strategy container discovery with semantic analysis
- **💾 Database Storage**: Persistent storage of extractions and instructions
- **🛡️ Security First**: Input validation, rate limiting, and secure handling
- **⚡ Real-time Processing**: Fast extraction with immediate feedback
- **📈 Cost Optimization**: Intelligent preprocessing minimizes API costs

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Chrome Extension│ -> │  Node.js Backend │ -> │ SQLite Database │    │  Google Gemini  │
│   (Manifest v3) │    │   (Express API)  │    │                 │    │      AI API     │
└─────────────────┘    └──────────────────┘    └─────────────────┘    └─────────────────┘
                                 │                                              ↑
                                 └──────────── AI Processing ──────────────────┘
```

### Chrome Extension Components:
- **Popup UI**: Chat-style interface for instructions
- **Content Script**: Captures rendered HTML from active tab
- **Background Service Worker**: Handles extension lifecycle
- **Manifest v3**: Uses latest Chrome extension standards

### Backend Components:
- **Express.js API**: RESTful endpoints for data processing
- **🆕 Gemini AI Integration**: Intelligent field parsing and HTML extraction with per-field confidence
- **🆕 HTML Preprocessor**: Optimizes HTML for AI processing (60-90% size reduction)
- **🆕 Enhanced CSS Fallbacks**: 6-strategy container discovery with semantic analysis and dynamic selectors
- **Instruction Parser**: Interprets natural language requests
- **HTML Extractor**: Enhanced with AI-powered extraction and robust fallback mechanisms
- **SQLite Database**: Stores instructions, extractions, and metadata
- **Security Middleware**: Rate limiting, CORS, input validation

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Google Chrome browser
- Git

### 1. Clone and Setup Backend

```bash
# Clone the repository
git clone <repository-url>
cd grepsr-assessment

# Install backend dependencies
cd backend
npm install

# Set up environment
cp .env.example .env
# Edit .env file with your settings
# IMPORTANT: Add your Gemini API key for AI features

# Initialize database
npm run init-db

# Start development server
npm run dev
```

The backend will be available at `http://localhost:3000`

### 🔑 Gemini API Setup

1. **Get Gemini API Key:**
   - Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create or sign in to your Google account
   - Generate a new API key

2. **Configure Environment:**
   ```bash
   # Add to your .env file
   GEMINI_API_KEY=your_actual_api_key_here
   ```

3. **Verify Integration:**
   - Restart the backend server
   - Check logs for "Gemini service initialized successfully"

### 2. Install Chrome Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `chrome-extension` folder from this project
5. The extension icon should appear in your Chrome toolbar

### 3. Usage

1. Navigate to any webpage you want to extract data from
2. Click the extension icon in Chrome toolbar
3. Enter a natural language instruction like:
   - "Give me the title, rating, and price from this website"
   - "Extract the author, date, and summary"
   - "Find the product name and availability"
   - "Get all the product information available"
   - "Extract review scores and customer feedback"
4. Click "Extract Data" and view AI-powered results with confidence scores
5. **New**: View individual field confidence levels with visual progress bars
6. Results persist across browser sessions for easy reference

## 🤖 AI Features

### Intelligent Field Parsing
The system uses Gemini AI to understand your instructions:
- **Context Understanding**: AI knows "product name" means "title"
- **Implicit Requests**: "product info" automatically finds title, price, description
- **Flexible Language**: Works with various phrasings and terminology
- **Per-Field Confidence**: AI provides individual confidence scores for each extracted field
- **Reasoning**: AI explains its field selection decisions

### Smart HTML Extraction
- **Content Understanding**: AI reads and understands page content semantically
- **No CSS Selectors Needed**: Works across different website designs
- **Context Awareness**: Extracts relevant data based on page type
- **Automatic Adaptation**: Handles complex layouts intelligently
- **Fallback Intelligence**: Enhanced CSS extraction with 6-strategy container discovery

### Enhanced Confidence System
- **Overall Confidence**: General extraction reliability score (0-100%)
- **Per-Field Confidence**: Individual confidence for each extracted field
- **Visual Indicators**: Chrome extension displays confidence bars with color coding
- **Confidence Guidelines**: 90-100% (structured HTML), 70-90% (reasonable structure), 50-70% (basic patterns)

## 📖 API Documentation

### POST /ingest

Extract data from HTML using natural language instructions.

**Request:**
```json
{
  "url": "https://example.com",
  "html": "<html>...</html>",
  "instruction": "Get the title and price"
}
```

**Response:**
```json
{
  "url": "https://example.com",
  "instruction": "Get the title and price",
  "parsed_fields": ["title", "price"],
  "item_type": "product",
  "extracted": [
    {
      "title": "Example Product",
      "price": "$29.99"
    }
  ],
  "confidence": 0.91,
  "field_confidence": {
    "title": 0.95,
    "price": 0.87
  },
  "record_id": "uuid-string",
  "parsing_info": {
    "method": "gemini",
    "confidence": 0.95,
    "reasoning": "User explicitly requested product title and price",
    "item_type": "product"
  },
  "extraction_info": {
    "method": "gemini",
    "reasoning": "AI successfully analyzed HTML content",
    "item_count": 1
  },
  "preprocessing_info": {
    "original_size": 120000,
    "final_size": 35000,
    "reduction_percentage": 70.8,
    "token_savings": 28333
  }
}
```

### Extraction Methods
- **`gemini`**: Full AI extraction from HTML with per-field confidence
- **`gemini-selective`**: AI extraction from relevant HTML sections (for large pages)
- **`css-selectors`**: Enhanced CSS selector-based extraction with 6-strategy container discovery
- **`css-selectors-fallback`**: Robust CSS extraction due to Gemini failure with semantic analysis

### Enhanced CSS Fallback Features
- **6-Strategy Container Discovery**: Direct selectors, regex matching, structured data, pattern analysis, structural analysis, content-based discovery
- **Semantic Field Analysis**: Field-specific extraction patterns with confidence boosting
- **Dynamic Selector Generation**: AI-powered selector inference from successful extractions
- **Priority-Based Matching**: Higher-priority selectors get better confidence scores
- **Meta Tag Fallbacks**: Comprehensive Open Graph and Twitter Card support

### GET /health

Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-09-22T10:30:00Z",
  "requestId": "uuid-string"
}
```

## 🔧 Configuration

### Backend Environment Variables

```bash
# .env file
NODE_ENV=development
PORT=3000
DB_PATH=./database.sqlite
CORS_ORIGIN=chrome-extension://*
MAX_BODY_SIZE=10mb
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# Google Gemini AI Configuration (REQUIRED for AI features)
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: OpenAI integration for enhanced parsing (deprecated - use Gemini)
# OPENAI_API_KEY=your_api_key_here
```

### Performance Configuration

```bash
# Preprocessing settings (optional, good defaults provided)
HTML_MAX_SIZE=50000
AGGRESSIVE_MAX_SIZE=30000
GEMINI_MAX_TOKENS=30000
```

### Chrome Extension Settings

- **Backend URL**: Configure the API endpoint (default: `http://localhost:3000`)
- **Auto-save settings**: Extension remembers your preferences

## 🧪 Testing

### Backend Testing

```bash
cd backend
npm test
```

### Manual Testing

1. **Test Backend API:**
```bash
curl -X POST http://localhost:3000/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com",
    "html": "<html><head><title>Test Page</title></head><body><h1>Hello World</h1><div class=\"price\">$19.99</div></body></html>",
    "instruction": "Get the title and price"
  }'
```

2. **Test Chrome Extension:**
   - Visit various websites (e-commerce, news, blogs)
   - Try different instruction patterns
   - Verify data extraction accuracy

## 📁 Project Structure

```
grepsr-assessment/
├── backend/
│   ├── src/
│   │   ├── app.js              # Express application
│   │   ├── controllers/
│   │   │   └── extractionController.js  # API endpoints with AI integration
│   │   ├── models/
│   │   │   └── database.js     # SQLite database layer
│   │   ├── services/
│   │   │   ├── extractionService.js    # CSS selector extraction (fallback)
│   │   │   ├── geminiService.js        # 🆕 Gemini AI integration
│   │   │   ├── htmlPreprocessor.js     # 🆕 Smart HTML optimization
│   │   │   └── logger.js       # Winston logging
│   │   └── scripts/
│   │       └── init-db.js      # Database initialization
│   ├── docs/                   # 🆕 Comprehensive documentation
│   │   ├── GEMINI_INTEGRATION.md
│   │   └── HTML_PREPROCESSING.md
│   ├── logs/                   # Application logs
│   ├── package.json
│   └── .env.example
├── chrome-extension/
│   ├── manifest.json           # Extension manifest (v3)
│   ├── popup.html              # Extension popup UI
│   ├── popup.css               # Popup styling
│   ├── popup.js                # Popup functionality
│   ├── background.js           # Service worker
│   └── content.js              # Content script
└── README.md
```

## 🔍 How It Works

### 1. AI-Powered Instruction Parsing

Gemini AI understands natural language requests:

```javascript
// Traditional approach (still supported as fallback)
"title" -> ['h1', 'h2', '.title', '#title']

// AI approach - understands context and intent
"product name" -> AI analyzes entire page for product titles
"get pricing info" -> AI finds prices, discounts, currency
"review scores" -> AI locates ratings, stars, review data
```

### 2. Smart HTML Preprocessing

Multi-stage optimization pipeline:

```javascript
// Stage 1: Basic cleanup (comments, scripts, styles)
120KB -> 85KB (29% reduction)

// Stage 2: Remove unnecessary elements (nav, ads, footers)
85KB -> 45KB (47% reduction) 

// Stage 3: Attribute cleaning (keep only essential)
45KB -> 35KB (18% reduction)

// Stage 4: Content-aware extraction (field-specific)
35KB -> 25KB (29% reduction)

// Total: 120KB -> 25KB (79% reduction)
```

### 3. Intelligent Data Extraction

AI understands content semantically:

```javascript
// CSS Approach: Pattern matching
'.price' -> finds elements with price class

// AI Approach: Content understanding  
"price" -> understands $29.99, €45.50, £19.99 are all prices
         -> recognizes "was $50, now $30" as current price $30
         -> handles "Free shipping" vs "$5.99 shipping"
```

### 4. Confidence Scoring & Reasoning

AI provides detailed confidence assessment:

```json
{
  "confidence": {
    "title": 0.95,
    "price": 0.87
  },
  "reasoning": "Title found in main heading with high certainty. Price located in product section with currency symbol."
}
```

### 4. Database Schema

```sql
CREATE TABLE extraction_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT UNIQUE NOT NULL,
  url TEXT NOT NULL,
  instruction TEXT NOT NULL,
  parsed_fields TEXT NOT NULL,    -- JSON array
  extracted TEXT NOT NULL,        -- JSON object
  confidence TEXT NOT NULL,       -- JSON object
  html_length INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  request_id TEXT,
  -- 🆕 AI integration metadata
  gemini_parsing TEXT,            -- JSON: AI parsing info
  extraction_method TEXT,         -- JSON: extraction method info
  preprocessing TEXT              -- JSON: HTML preprocessing stats
);
```

### 5. Processing Pipeline

```
📄 Raw HTML (120KB)
    ↓
🧹 HTMLPreprocessor
    ├── Remove scripts, styles, ads (29% reduction)
    ├── Clean attributes (18% reduction) 
    ├── Extract relevant content (29% reduction)
    └── Final optimization (3% reduction)
    ↓
📄 Clean HTML (25KB, 79% reduction)
    ↓
🤖 Gemini AI Analysis
    ├── Parse natural language instruction
    ├── Identify target fields
    ├── Extract data with context understanding
    └── Generate confidence scores + reasoning
    ↓
📊 Structured Results + Metadata
```

## 🔒 Security Features

- **Input Validation**: Express-validator for request validation
- **Rate Limiting**: Prevents API abuse
- **CORS Protection**: Restricted to Chrome extension origin
- **Body Size Limits**: Prevents large payload attacks
- **SQL Injection Protection**: Parameterized queries
- **Error Handling**: Secure error messages without sensitive data
- **🆕 API Key Security**: Secure Gemini API key handling
- **🆕 Token Optimization**: Automatic HTML preprocessing reduces costs
- **🆕 Graceful Degradation**: Fallback to CSS selectors when AI unavailable

## 🚀 Deployment

### Production Backend

1. **Environment Setup:**
```bash
NODE_ENV=production
PORT=8080
DB_PATH=/var/data/database.sqlite
GEMINI_API_KEY=your_production_api_key
```

2. **Monitoring & Logging:**
```bash
# Enable comprehensive logging
LOG_LEVEL=info

# Monitor API costs and usage
# Check logs for preprocessing statistics
# Track Gemini API usage in Google Cloud Console
```

3. **Process Management:**
```bash
# Using PM2
npm install -g pm2
pm2 start src/app.js --name "data-extractor"
```

3. **Reverse Proxy (Nginx):**
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Extension Distribution

1. **Package Extension:**
   - Zip the `chrome-extension` folder
   - Upload to Chrome Web Store Developer Dashboard
   - Or distribute as developer package

2. **Update Backend URL:**
   - Configure production API endpoint in extension settings

## 🐛 Troubleshooting

### Common Issues

1. **🆕 Gemini API Errors:**
   - Verify API key is correct and active
   - Check Google Cloud Console for quota limits
   - Monitor logs for "Gemini service initialized successfully"
   - System automatically falls back to CSS selectors if AI fails

2. **🆕 High API Costs:**
   - Check preprocessing logs for size reduction stats
   - Monitor token usage in API responses
   - Consider caching repeated instructions
   - HTML preprocessing should reduce costs by 60-90%

3. **CORS Errors:**
   - Ensure backend CORS is configured for Chrome extension origin
   - Check that extension manifest has proper permissions

4. **Extension Not Loading:**
   - Verify Manifest v3 format
   - Check browser console for errors
   - Ensure all required permissions are declared

5. **Extraction Accuracy:**
   - Try different instruction phrasings with AI
   - Check if website uses dynamic content loading
   - Verify HTML structure in browser dev tools
   - AI should handle complex layouts better than CSS selectors

4. **Database Issues:**
   - Run `npm run init-db` to recreate tables
   - Check file permissions for SQLite database
   - Verify disk space availability

### Debug Mode

Enable detailed logging:

```bash
# Backend - includes AI processing details
LOG_LEVEL=debug npm run dev

# Chrome Extension
# Open chrome://extensions -> Extension details -> Inspect views

# Monitor AI Performance
# Check logs for:
# - "Gemini field parsing successful"
# - "HTML preprocessing completed" 
# - Token usage and cost savings
# - Fallback usage patterns
```

## 💰 Cost Optimization

### Automatic Token Reduction
- **HTML Preprocessing**: 60-90% size reduction before AI processing
- **Content-Aware**: Extracts only relevant sections for large pages
- **Smart Fallbacks**: Uses CSS selectors when appropriate to save costs

### Usage Monitoring
```json
{
  "preprocessing_info": {
    "original_size": 120000,
    "final_size": 35000,  
    "reduction_percentage": 70.8,
    "token_savings": 28333  // Estimated tokens saved
  }
}
```

### Cost Control Tips
1. **Cache Instructions**: Reuse parsed fields for similar requests
2. **Monitor Usage**: Check Google Cloud Console for API costs
3. **Use Fallbacks**: Configure when to use CSS vs AI extraction
4. **Optimize Preprocessing**: Adjust settings for your use case

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make changes and add tests
4. Commit: `git commit -am 'Add feature'`
5. Push: `git push origin feature-name`
6. Create Pull Request

## 📄 License

MIT License - see LICENSE file for details.

## 🙋‍♂️ Support

- **Issues**: Create GitHub issue for bugs or feature requests
- **Documentation**: 
  - This README for overview
  - `/backend/docs/GEMINI_INTEGRATION.md` for AI features
  - `/backend/docs/HTML_PREPROCESSING.md` for optimization details
- **API Reference**: See API documentation section above
- **AI Troubleshooting**: Check Gemini service logs for debugging

## 🚀 What's New in v2.0

### 🤖 AI Integration
- **Google Gemini AI** for intelligent data extraction
- **Natural language understanding** beyond pattern matching
- **Context-aware extraction** that adapts to different websites

### 🧹 Smart Preprocessing  
- **60-90% HTML size reduction** before AI processing
- **Intelligent content selection** based on requested fields
- **Cost optimization** through token usage reduction

### 📊 Enhanced Responses
- **Extraction method tracking** (AI vs CSS selectors)
- **Detailed confidence scoring** with AI reasoning
- **Performance metrics** including preprocessing statistics

### 🛡️ Reliability Features
- **Dual fallback system** ensures 100% uptime
- **Graceful degradation** when AI services unavailable
- **Enhanced error handling** and monitoring

---

**Built with ❤️ using Node.js, Express, SQLite, Chrome Extension APIs, and Google Gemini AI**