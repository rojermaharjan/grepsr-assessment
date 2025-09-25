const { validationResult } = require("express-validator");
const { v4: uuidv4 } = require("uuid");
const database = require("../models/database");
const { HTMLExtractor } = require("../services/extractionService");
const {
  GeminiFieldParser,
  GeminiExtractor,
} = require("../services/geminiService");
const { HTMLPreprocessor } = require("../services/htmlPreprocessor");
const logger = require("../services/logger");
const cheerio = require("cheerio");

const htmlExtractor = new HTMLExtractor();
const geminiFieldParser = new GeminiFieldParser();
const geminiExtractor = new GeminiExtractor();
const htmlPreprocessor = new HTMLPreprocessor();

const processExtraction = async (req, res) => {
  const requestId = req.requestId;

  try {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      logger.warn("Validation errors", { requestId, errors: errors.array() });
      return res.status(400).json({
        error: "Validation failed",
        details: errors.array(),
        requestId,
      });
    }

    const { url, html, instruction } = req.body;
    const recordId = uuidv4();

    logger.info("Processing extraction request", {
      requestId,
      recordId,
      url,
      instructionLength: instruction.length,
      htmlLength: html.length,
    });

    // Parse instruction using Gemini to determine fields to extract
    const geminiResult = await geminiFieldParser.parseFieldsFromInstruction(
      instruction
    );
    const parsedFields = geminiResult.fields;
    // We will always return an array; prefer extracting many items of this type
    let itemType = geminiResult.itemType || null;
    if (!itemType) {
      itemType = inferItemTypeFromHtml(html) || "item";
    }

    logger.info("Parsed instruction fields using Gemini", {
      requestId,
      recordId,
      instruction,
      parsedFields,
      itemType,
      confidence: geminiResult.confidence,
      source: geminiResult.source,
      reasoning: geminiResult.reasoning || "No reasoning provided",
    });

    // Preprocess HTML to reduce token usage before Gemini extraction
    const preprocessResult = htmlPreprocessor.preprocess(
      html,
      parsedFields,
      instruction
    );
    const processedHtml = preprocessResult.html;

    logger.info("HTML preprocessing completed", {
      requestId,
      recordId,
      originalSize: preprocessResult.originalSize,
      finalSize: preprocessResult.finalSize,
      reduction: `${preprocessResult.reduction}%`,
      error: preprocessResult.error || null,
    });

    // Unified extraction flow: always produce an array of items
    let items = [];
    let method = "unknown";
    let reasoning = null;
    let confidence = 0;
    let fieldConfidence = null; // per-field confidence

    try {
      // 1) Prefer Gemini multi-item extraction
      const geminiItems = await geminiExtractor.extractItemsFromHTML(
        processedHtml,
        parsedFields,
        instruction,
        itemType
      );

      if (
        geminiItems &&
        Array.isArray(geminiItems.extracted) &&
        geminiItems.extracted.length > 0
      ) {
        items = geminiItems.extracted;
        method = geminiItems.method;
        reasoning = geminiItems.reasoning || null;
        confidence = geminiItems.confidence;
        fieldConfidence = geminiItems.field_confidence || null;
        logger.info("Gemini items extraction successful", {
          requestId,
          recordId,
          method,
          itemCount: items.length,
          itemType,
        });
      } else {
        // 2) CSS items fallback only (items-first contract)
        throw new Error("No items extracted by Gemini");
      }
    } catch (error) {
      logger.warn(
        "Unified extraction flow encountered error; using CSS fallbacks",
        {
          requestId,
          recordId,
          error: error.message,
        }
      );
      const cssItems = htmlExtractor.extractItemsByCss(
        html,
        parsedFields,
        itemType
      );
      if (
        cssItems &&
        Array.isArray(cssItems.extracted) &&
        cssItems.extracted.length > 0
      ) {
        items = cssItems.extracted;
        method = "css-selectors";
        reasoning = "CSS selector items extraction due to Gemini failure";
        confidence = cssItems.confidence;
        fieldConfidence = cssItems.field_confidence || null;
      } else {
        items = [];
        method = "css-selectors";
        reasoning = "No items found via CSS after Gemini failure";
        confidence = 0;
        fieldConfidence = {};
        // Initialize empty field confidence for all requested fields
        parsedFields.forEach((field) => {
          fieldConfidence[field] = 0;
        });
      }
    }

    // Ensure we always have field confidence
    if (
      !fieldConfidence ||
      typeof fieldConfidence !== "object" ||
      Object.keys(fieldConfidence).length === 0
    ) {
      fieldConfidence = {};
      if (parsedFields && parsedFields.length > 0) {
        parsedFields.forEach((field) => {
          fieldConfidence[field] = confidence || 0;
        });
      }
    }

    // Also ensure fieldConfidence is not null in the response
    fieldConfidence = fieldConfidence || {};

    // Compute unified confidence values
    const overallConfidence =
      typeof confidence === "number"
        ? confidence
        : fieldConfidence && Object.keys(fieldConfidence).length > 0
        ? Object.values(fieldConfidence).reduce((a, b) => a + b, 0) /
          Object.values(fieldConfidence).length
        : 0;

    // Logging for unified flow
    logger.info("Unified data extraction completed", {
      requestId,
      recordId,
      extractionMethod: method,
      itemCount: items.length,
      itemType,
      overallConfidence,
      fieldConfidence,
    });

    // Store in database
    const recordData = {
      recordId,
      url,
      instruction,
      parsedFields,
      extracted: items,
      confidence: fieldConfidence,
      htmlLength: html.length,
      requestId,
      geminiParsing: {
        confidence: geminiResult.confidence,
        source: geminiResult.source,
        reasoning: geminiResult.reasoning || null,
        itemType,
      },
      extractionMethod: {
        method,
        reasoning,
        itemCount: items.length || null,
      },
      preprocessing: {
        originalSize: preprocessResult.originalSize,
        finalSize: preprocessResult.finalSize,
        reduction: preprocessResult.reduction,
        error: preprocessResult.error || null,
      },
    };

    await database.insertExtractionRecord(recordData);

    // Return response
    const response = {
      url,
      instruction,
      parsed_fields: parsedFields,
      item_type: itemType,
      extracted: items,
      confidence: overallConfidence,
      field_confidence: fieldConfidence, // Always provided now
      record_id: recordId,
      parsing_info: {
        method: geminiResult.source,
        confidence: geminiResult.confidence,
        reasoning: geminiResult.reasoning || null,
        item_type: itemType,
      },
      extraction_info: {
        method,
        reasoning,
        item_count: items.length,
      },
      preprocessing_info: {
        original_size: preprocessResult.originalSize,
        final_size: preprocessResult.finalSize,
        reduction_percentage: preprocessResult.reduction,
        token_savings:
          Math.round(preprocessResult.originalSize / 3) -
          Math.round(preprocessResult.finalSize / 3),
      },
    };

    logger.info("Extraction response sent", {
      requestId,
      recordId,
      responseSize: JSON.stringify(response).length,
      hasFieldConfidence: !!response.field_confidence,
      fieldConfidenceKeys: response.field_confidence
        ? Object.keys(response.field_confidence)
        : [],
      overallConfidence: response.confidence,
    });

    res.json(response);
  } catch (error) {
    logger.error("Extraction processing failed", {
      requestId,
      error: error.message,
      stack: error.stack,
    });

    res.status(500).json({
      error: "Failed to process extraction",
      message: error.message,
      requestId,
    });
  }
};

// Additional endpoint to retrieve stored records (for debugging/monitoring)
const getExtractionRecord = async (req, res) => {
  const requestId = req.requestId;
  const { recordId } = req.params;

  try {
    const record = await database.getExtractionRecord(recordId);

    if (!record) {
      return res.status(404).json({
        error: "Record not found",
        requestId,
      });
    }

    res.json(record);
  } catch (error) {
    logger.error("Failed to retrieve record", {
      requestId,
      recordId,
      error: error.message,
    });

    res.status(500).json({
      error: "Failed to retrieve record",
      requestId,
    });
  }
};

const getAllExtractionRecords = async (req, res) => {
  const requestId = req.requestId;
  const limit = parseInt(req.query.limit) || 100;
  const offset = parseInt(req.query.offset) || 0;

  try {
    const records = await database.getAllExtractionRecords(limit, offset);

    res.json({
      records,
      limit,
      offset,
      count: records.length,
      requestId,
    });
  } catch (error) {
    logger.error("Failed to retrieve records", {
      requestId,
      error: error.message,
    });

    res.status(500).json({
      error: "Failed to retrieve records",
      requestId,
    });
  }
};

module.exports = {
  processExtraction,
  getExtractionRecord,
  getAllExtractionRecords,
};

// Heuristic item type inference if Gemini is unavailable
function inferItemTypeFromHtml(html) {
  try {
    const $ = cheerio.load(html);
    const counts = {
      article: $("article,.article,.post,.entry,.news-item,.story").length,
      product: $(".product,.item,.listing,.card,[data-product],.product-card")
        .length,
      item: $(".item,.card,.listing,li,.entry,[data-item]").length,
    };
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const best = sorted[0];
    if (best && best[1] >= 3) return best[0];
    return null;
  } catch (_) {
    return null;
  }
}
