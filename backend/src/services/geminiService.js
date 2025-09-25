const { GoogleGenerativeAI } = require("@google/generative-ai");
const logger = require("./logger");

class GeminiFieldParser {
  constructor() {
    this.genAI = null;
    this.model = null;
    this.isInitialized = false;

    // Initialize if API key is available
    this.initialize();
  }

  initialize() {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        logger.warn(
          "GEMINI_API_KEY not found in environment variables. Gemini parsing will be disabled."
        );
        return;
      }

      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      this.isInitialized = true;
      logger.info(
        "Gemini service initialized successfully with gemini-1.5-flash model"
      );
    } catch (error) {
      logger.error("Failed to initialize Gemini service", {
        error: error.message,
      });
    }
  }

  async parseFieldsFromInstruction(instruction) {
    if (!this.isInitialized) {
      logger.warn(
        "Gemini service not initialized, falling back to pattern matching"
      );
      return this.fallbackParsing(instruction);
    }

    let rawText = "";
    try {
      const prompt = this.buildPrompt(instruction);
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      rawText = response.text();

      // Parse the JSON response from Gemini, handling markdown code blocks
      const cleanedText = this.extractJSONFromResponse(rawText);
      const parsedResponse = JSON.parse(cleanedText);

      logger.info("Gemini field parsing successful", {
        instruction,
        parsedFields: parsedResponse.fields,
        confidence: parsedResponse.confidence,
      });

      return {
        fields: parsedResponse.fields,
        confidence: parsedResponse.confidence,
        source: "gemini",
      };
    } catch (error) {
      logger.error(
        "Gemini field parsing failed, falling back to pattern matching",
        {
          instruction,
          error: error.message,
          rawResponse: rawText.substring(0, 500) || "No response available",
        }
      );

      return this.fallbackParsing(instruction);
    }
  }

  extractJSONFromResponse(text) {
    // Remove markdown code blocks if present
    let cleanedText = text.trim();

    // Handle ```json ... ``` format
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText
        .replace(/^```json\s*/, "")
        .replace(/\s*```$/, "");
    }
    // Handle ``` ... ``` format
    else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    // Find JSON object boundaries if there's extra text
    const jsonStart = cleanedText.indexOf("{");
    const jsonEnd = cleanedText.lastIndexOf("}");

    if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
      cleanedText = cleanedText.substring(jsonStart, jsonEnd + 1);
    }

    return cleanedText.trim();
  }

  buildPrompt(instruction) {
    return `
      You are an expert at analyzing natural language instructions for web scraping and data extraction. 
      Your task is to identify what specific data fields a user wants to extract from HTML content.

      Available field types:
      - title: Page title, product name, article headline
      - price: Product price, cost, monetary value
      - rating: Star ratings, scores, reviews
      - description: Product description, article summary, detailed info
      - image: Product images, photos, thumbnails
      - link: URLs, hyperlinks, references
      - date: Publication date, timestamps, time information
      - author: Article author, content creator, writer
      - category: Product category, article type, classification
      - availability: Stock status, availability information

      Instruction: "${instruction}"

      Analyze this instruction and return a JSON response with the following format:
      {
        "fields": ["field1", "field2", ...],
        "confidence": 0.95,
        "reasoning": "Brief explanation of why these fields were selected",
        "itemType": "article" | "product" | "item" | null
      }

      Rules:
      1. Only return field names from the available types listed above
      2. Confidence should be between 0.0 and 1.0
      3. If the instruction is vague, include common fields like "title" and "description"
      4. Look for explicit mentions of data types (e.g., "get the price" → ["price"])
      5. Look for implicit requests (e.g., "extract product info" → ["title", "price", "description"])
    6. Identify item type: "articles" → "article", "products" → "product", etc.
    7. Return valid JSON only, no additional text or markdown formatting

      Respond with JSON:
    `;
  }

  fallbackParsing(instruction) {
    // Simple pattern matching as fallback
    const normalizedInstruction = instruction.toLowerCase();
    const fieldPatterns = {
      title: ["title", "heading", "name", "header"],
      price: [
        "price",
        "cost",
        "amount",
        "fee",
        "rate",
        "value",
        "money",
        "dollar",
        "currency",
      ],
      rating: ["rating", "score", "stars", "review", "grade"],
      description: ["description", "summary", "details", "info", "about"],
      image: ["image", "photo", "picture", "img", "thumbnail"],
      link: ["link", "url", "href", "reference"],
      date: ["date", "time", "when", "published", "created"],
      author: ["author", "creator", "writer", "by"],
      category: ["category", "type", "genre", "section"],
      availability: [
        "available",
        "stock",
        "inventory",
        "in stock",
        "out of stock",
      ],
    };

    const parsedFields = [];

    Object.entries(fieldPatterns).forEach(([fieldName, patterns]) => {
      const isFieldMentioned = patterns.some((pattern) =>
        normalizedInstruction.includes(pattern)
      );

      if (isFieldMentioned) {
        parsedFields.push(fieldName);
      }
    });

    // Fallback: if no fields found, extract common elements
    if (parsedFields.length === 0) {
      parsedFields.push("title", "description");
    }

    // Remove duplicates
    const uniqueFields = [...new Set(parsedFields)];

    const itemTypeMatch = normalizedInstruction.match(
      /\b(articles?|products?|items?|posts?|listings?)\b/i
    );
    let itemType = null;

    if (itemTypeMatch) {
      const matched = itemTypeMatch[1].toLowerCase();
      if (matched.includes("article") || matched.includes("post"))
        itemType = "article";
      else if (matched.includes("product")) itemType = "product";
      else itemType = "item";
    }

    return {
      fields: uniqueFields,
      confidence: 0.7, // Lower confidence for pattern matching
      source: "fallback",
      itemType: itemType,
    };
  }
}

class GeminiExtractor {
  constructor() {
    this.genAI = null;
    this.model = null;
    this.isInitialized = false;
    this.maxTokens = 100000; // Conservative limit for HTML content

    // Initialize if API key is available
    this.initialize();
  }

  initialize() {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        logger.warn(
          "GEMINI_API_KEY not found in environment variables. Gemini extraction will be disabled."
        );
        return;
      }

      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      this.isInitialized = true;
      logger.info(
        "Gemini extractor initialized successfully with gemini-1.5-flash model"
      );
    } catch (error) {
      logger.error("Failed to initialize Gemini extractor", {
        error: error.message,
      });
    }
  }

  extractJSONFromResponse(text) {
    // Remove markdown code blocks if present
    let cleanedText = text.trim();

    // Handle ```json ... ``` format
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText
        .replace(/^```json\s*/, "")
        .replace(/\s*```$/, "");
    }
    // Handle ``` ... ``` format
    else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    // Find JSON object boundaries if there's extra text
    const jsonStart = cleanedText.indexOf("{");
    const jsonEnd = cleanedText.lastIndexOf("}");

    if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
      cleanedText = cleanedText.substring(jsonStart, jsonEnd + 1);
    }

    return cleanedText.trim();
  }

  async extractItemsFromHTML(html, fields, instruction, itemType = "item") {
    if (!this.isInitialized) {
      logger.warn("Gemini extractor not initialized, cannot extract items");
      return null;
    }

    try {
      // Check if HTML is too large for items processing
      if (html.length > this.maxTokens * 3) {
        // More conservative for multiple items
        logger.warn("HTML content too large for items extraction via Gemini");
        console.warn("HTML content too large for items extraction via Gemini");
        return null;
      }

      const prompt = this.buildItemsExtractionPrompt(
        html,
        fields,
        instruction,
        itemType
      );
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      // Parse the JSON response from Gemini with tolerance
      let extractedData = this.safeParseJson(text);
      // Normalize shapes the model might produce
      if (Array.isArray(extractedData)) {
        logger.warn(
          "Gemini returned top-level array, normalizing to { items: [...] }"
        );
        extractedData = { items: extractedData };
      }
      if (!extractedData.items && Array.isArray(extractedData.extracted)) {
        logger.warn('Gemini used "extracted" array; mapping to items');
        extractedData.items = extractedData.extracted;
      }
      if (
        extractedData &&
        extractedData.items &&
        !Array.isArray(extractedData.items)
      ) {
        extractedData.items = [extractedData.items];
      }

      logger.info("Gemini items extraction successful", {
        fields,
        instruction,
        itemType,
        itemCount: extractedData.items ? extractedData.items.length : 0,
        confidence: extractedData.confidence,
        fieldConfidence: extractedData.field_confidence || null,
      });

      return {
        extracted: extractedData.items || [], // Array of extracted items
        confidence: extractedData.confidence,
        field_confidence: extractedData.field_confidence || null,
        method: "gemini",
        reasoning: extractedData.reasoning || null,
        itemCount: extractedData.items ? extractedData.items.length : 0,
      };
    } catch (error) {
      logger.error("Gemini items extraction failed", {
        fields,
        instruction,
        itemType,
        error: error.message,
      });

      return null; // Will trigger fallback to CSS selectors
    }
  }

  buildItemsExtractionPrompt(html, fields, instruction, itemType) {
    return `
      You are an expert at extracting multiple items from HTML content. Your task is to find and extract ALL instances of the requested items from the provided HTML.

      User Instruction: "${instruction}"
      Item Type: ${itemType} (extract ALL of these)
      Requested Fields: ${fields.join(", ")}

      HTML Content:
      ${html}

      Extract ALL ${itemType}s and return a JSON response with this exact format:
      {
        "items": [
          {
            "field1": "extracted value or empty string if not found",
            "field2": "extracted value or empty string if not found"
          },
          {
            "field1": "extracted value or empty string if not found", 
            "field2": "extracted value or empty string if not found"
          }
        ],
        "confidence": 0.90,
        "field_confidence": {
          "field1": 0.95,
          "field2": 0.85
        },
        "reasoning": "Brief explanation of how you found the items"
      }

      Extraction Guidelines:
      1. Find ALL instances of ${itemType}s in the HTML, not just the first one
      2. For each ${itemType}, extract ALL requested fields
      3. Return the actual text content, not HTML tags
      4. For prices, include currency symbols if present
      5. For images, return the src URL
      6. For links, return the href URL
      7. If a field cannot be found for an item, return an empty string ""
      8. Overall confidence should be 0.0-1.0 based on how certain you are about finding all items
      9. Field confidence should be 0.0-1.0 for each requested field indicating how confident you are about that specific field extraction across all items
      10. Each item in the array should have the same field structure
      11. If no items are found, return an empty array []

      Field Confidence Guidelines:
      - 0.9-1.0: Field found in clear, structured HTML elements with semantic class names
      - 0.7-0.9: Field found in reasonably structured HTML with good context
      - 0.5-0.7: Field found but in less structured HTML or ambiguous context
      - 0.3-0.5: Field found but with uncertainty about accuracy
      - 0.0-0.3: Field not found or very low confidence in extraction

      Item Detection Rules:
      - Articles: Look for article tags, post containers, news items, blog entries
      - Products: Look for product cards, item listings, catalog entries
      - Items: Look for repeated structures, list items, card layouts

      Return only valid JSON without any markdown formatting or code blocks:
    `;
  }

  safeParseJson(rawText) {
    let cleaned = this.extractJSONFromResponse(rawText);
    try {
      return JSON.parse(cleaned);
    } catch (_) {
      // Remove trailing commas before closing brackets/braces
      let fixed = cleaned.replace(/,(\s*[}\]])/g, "$1");
      // Remove JavaScript-style comments
      fixed = fixed.replace(/\/(?:\*[^]*?\*\/|\/\/.*)/g, "");
      try {
        return JSON.parse(fixed);
      } catch (_) {
        // Attempt converting single-quoted strings to double-quoted
        let converted = fixed.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');
        try {
          return JSON.parse(converted);
        } catch (err) {
          logger.warn("Gemini JSON parse failed after cleanup", {
            error: err.message,
          });
          throw err;
        }
      }
    }
  }
}

module.exports = {
  GeminiFieldParser,
  GeminiExtractor,
};
