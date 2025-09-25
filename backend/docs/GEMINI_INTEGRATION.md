# Gemini Integration for Field Parsing and HTML Extraction

## Overview

The application now includes comprehensive Google Gemini AI integration for both intelligent parsing of natural language instructions AND direct data extraction from HTML content. This significantly improves accuracy by using advanced AI to understand user intent and extract data without relying on CSS selectors.

## Features

### 1. **Intelligent Field Parsing**
- Uses Gemini AI to understand natural language instructions
- Identifies specific data fields requested by users
- Provides confidence scores and reasoning for field selection

### 2. **AI-Powered HTML Extraction with Per-Field Confidence**
- Directly extracts data from HTML using Gemini's understanding
- Provides both overall confidence and individual field confidence scores
- No need for predefined CSS selectors
- Handles complex page structures intelligently
- Automatically preprocesses HTML to stay within token limits

### 3. **Enhanced Smart Fallback System**
- Automatic fallback to enhanced CSS selector-based extraction with per-field confidence
- 6-strategy container discovery for maximum extraction success
- Ensures service remains functional even without API access
- Graceful degradation with confidence scoring for all methods

## Setup

1. **Get a Gemini API Key**:
   - Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create or sign in to your Google account
   - Generate a new API key

2. **Configure Environment**:
   - Copy `.env.example` to `.env`
   - Add your Gemini API key:
     ```
     GEMINI_API_KEY=your_actual_api_key_here
     ```

3. **Install Dependencies**:
   ```bash
   npm install @google/generative-ai
   ```

## How It Works

### Intelligent Field Parsing

When you send an extraction request with an instruction like:
- "Extract the product name, price and rating"
- "Get the title and description from this page"
- "Find all product information"

The Gemini service:
1. Analyzes the natural language instruction
2. Identifies specific data fields requested
3. Returns structured field names with confidence scores
4. Provides reasoning for the field selection

### AI-Powered HTML Extraction with Per-Field Confidence

After parsing the instruction, the system:
1. **Preprocesses HTML**: Removes scripts, styles, and unnecessary attributes
2. **Size Check**: Handles large HTML by extracting relevant sections
3. **Gemini Extraction**: Sends clean HTML to Gemini with enhanced prompts requesting field_confidence
4. **Intelligent Analysis**: Gemini understands content context and provides confidence for each field
5. **Enhanced Fallback**: Uses improved CSS selectors with semantic analysis if Gemini fails

### Per-Field Confidence Guidelines
The system provides confidence levels based on content structure:
- **0.9-1.0**: Very high confidence (structured HTML, clear semantic markers)
- **0.7-0.9**: High confidence (reasonable structure, good patterns)
- **0.5-0.7**: Medium confidence (basic patterns, some uncertainty)
- **0.3-0.5**: Low confidence (weak patterns, significant uncertainty)
- **0.0-0.3**: Very low confidence (no clear patterns, fallback values)

### HTML Preprocessing Features
- Removes script tags, styles, and comments
- Keeps only important attributes (class, id, href, src, etc.)
- Eliminates empty elements
- For large pages: Extracts only relevant sections based on field types
- Token limit management to stay within API constraints

### Available Field Types

The system can identify these field types:
- **title**: Page titles, product names, headlines
- **price**: Costs, monetary values, pricing information
- **rating**: Star ratings, scores, reviews
- **description**: Product descriptions, summaries, details
- **image**: Photos, thumbnails, product images
- **link**: URLs, hyperlinks, references
- **date**: Publication dates, timestamps
- **author**: Content creators, writers
- **category**: Product categories, classifications
- **availability**: Stock status, availability info

## API Response Format

The API now includes both parsing and extraction information with enhanced confidence scoring:

```json
{
  "url": "https://example.com",
  "instruction": "Extract product name and price",
  "parsed_fields": ["title", "price"],
  "item_type": "product",
  "extracted": [
    {
      "title": "Product Name",
      "price": "$29.99"
    }
  ],
  "confidence": 0.91,
  "field_confidence": {
    "title": 0.95,
    "price": 0.87
  },
  },
  "confidence": {
    "title": 0.95,
    "price": 0.88
  },
  "record_id": "uuid-here",
  "parsing_info": {
    "method": "gemini",
    "confidence": 0.95,
    "reasoning": "User explicitly requested product name (title) and price"
  },
  "extraction_info": {
    "method": "gemini",
    "reasoning": "Successfully extracted data using AI analysis of HTML content"
  }
}
```

### Extraction Methods
- **`gemini`**: Full AI extraction from HTML
- **`gemini-selective`**: AI extraction from relevant HTML sections (for large pages)
- **`css-selectors`**: Fallback CSS selector-based extraction
- **`css-selectors-fallback`**: CSS extraction due to Gemini failure

## Benefits

1. **Superior Accuracy**: AI understands content context, not just CSS patterns
2. **Natural Language Instructions**: Users can write instructions in plain English
3. **No Selector Maintenance**: No need to update CSS selectors for different sites
4. **Intelligent Adaptation**: Handles various page structures automatically
5. **Content Understanding**: Extracts semantic meaning, not just matching patterns
6. **Confidence Tracking**: Know how confident the AI is about each extraction
7. **Dual Fallback**: Both parsing and extraction have reliable fallbacks
8. **Large Page Handling**: Intelligent preprocessing for complex websites
9. **Detailed Logging**: Full traceability of both parsing and extraction decisions

## Monitoring

Check the logs for:
- Gemini initialization status
- Field parsing success/failure
- Fallback usage
- API errors and recovery

## Cost Considerations

- Gemini API has usage-based pricing
- Each request makes TWO API calls: one for parsing, one for extraction
- HTML preprocessing reduces token usage significantly
- Large pages use selective extraction to minimize costs
- Consider implementing caching for repeated instructions
- Monitor usage through Google Cloud Console

## Performance Tips

1. **Instruction Caching**: Cache parsed fields for repeated instructions
2. **HTML Size Management**: The system automatically handles large pages
3. **Selective Extraction**: For very large sites, relevant sections are extracted first
4. **Fallback Strategy**: CSS selectors ensure speed when AI is unavailable
5. **Token Optimization**: Preprocessing removes unnecessary HTML content