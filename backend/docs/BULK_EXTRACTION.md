# Items Extraction (Always-Array)

## Overview

The API always returns extracted results as an array of items. Whether a page contains many products/articles or just a single item, the `extracted` property is always an array. The system prefers multi-item extraction when possible and falls back to single-item extraction wrapped in an array when necessary.

## Flow

- Analyze the instruction to infer target fields and an optional `item_type`.
- Preprocess HTML to reduce noise and size.
- Try Gemini-based items extraction; fall back to CSS-based items extraction.
- If no list is detected, extract one item and wrap as an array.

## API Response

Example with multiple items:
```json
{
  "url": "https://example.com",
  "instruction": "extract all products",
  "item_type": "product",
  "parsed_fields": ["title", "price", "rating"],
  "extracted": [
    { "title": "Product 1", "price": "$29.99", "rating": "4.5" },
    { "title": "Product 2", "price": "$39.99", "rating": "4.2" }
  ],
  "confidence": 0.88,
  "field_confidence": null,
  "extraction_info": {
    "method": "gemini",
    "item_count": 2,
    "reasoning": "Found 2 product containers with requested fields"
  }
}
```

Example with single item wrapped as array:
```json
{
  "url": "https://example.com",
  "instruction": "get the title and price",
  "item_type": null,
  "parsed_fields": ["title", "price"],
  "extracted": [
    { "title": "Product Name", "price": "$29.99" }
  ],
  "confidence": 0.91,
  "field_confidence": { "title": 0.95, "price": 0.87 },
  "extraction_info": {
    "method": "gemini",
    "item_count": 1
  }
}
```

## Methods

- `gemini`: AI extraction from full HTML for items or single item
- `gemini-selective`: AI extraction from relevant sections when HTML is large
- `css-selectors`: CSS-based extraction (items or single fallback)

## Container Detection (CSS Fallback)

```javascript
const containerSelectors = {
  article: ['article', '.article', '.post', '.entry', '.news-item'],
  product: ['.product', '.item', '.listing', '.card', '[data-product]'],
  item: ['.item', '.card', '.listing', 'li', '.entry']
};
```

Heuristics:
- Prefer semantic containers (article/product) when present
- Detect repeated structures and list patterns
- Limit to ~50 items; filter empty/invalid entries

## Confidence

- `confidence`: number in [0,1] representing overall confidence for the result set
- `field_confidence`: optional per-field scores when single-item extraction produced them

## Notes

- No `extraction_type` flag is used. Clients should always expect `extracted` to be an array.
- `item_type` may be null if not inferable; clients can label generically as "items".