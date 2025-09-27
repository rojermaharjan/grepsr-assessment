const cheerio = require("cheerio");
const logger = require("./logger");

class HTMLExtractor {
  constructor() {
    // Enhanced selectors with priority weighting (higher index = higher priority)
    this.selectors = {
      title: [
        // Generic selectors (lower priority)
        "h1",
        "h2",
        "h3",
        "h4",
        "h1 span",
        ".title",
        "#title",
        '[class*="title"]',
        '[id*="title"]',
        "title",
        // E-commerce specific (medium priority)
        ".product-title",
        ".item-title",
        ".page-title",
        ".post-title",
        ".article-title",
        ".listing-title",
        ".card-title",
        // Test ID and semantic (high priority)
        '[data-testid*="title" i]',
        "[data-title]",
        '[itemprop="name"]',
        'h1[class*="title" i]',
        'h1[id*="title" i]',
        // Meta fallbacks (fallback priority)
        'meta[property="og:title"]',
        'meta[name="twitter:title"]',
        'meta[name="title"]',
      ],
      price: [
        // Generic price patterns (lower priority)
        ".price",
        ".cost",
        ".amount",
        '*[class*="price"]',
        '*[id*="price"]',
        // Specific price types (medium priority)
        ".price-current",
        ".price-now",
        ".sale-price",
        ".regular-price",
        ".current-price",
        ".final-price",
        ".list-price",
        ".retail-price",
        // Semantic and test IDs (high priority)
        '[data-testid*="price" i]',
        "[data-price]",
        '[itemprop="price"]',
        '[aria-label*="price" i]',
        ".price-box .price",
        ".product-price .price",
        // Currency patterns (highest priority)
        '*:contains("Rs.")',
        '*:contains("$")',
        '*:contains("€")',
        '*:contains("£")',
        '*:contains("¥")',
      ],
      rating: [
        // Basic rating selectors (lower priority)
        ".rating",
        ".stars",
        ".score",
        '*[class*="rating"]',
        '*[class*="star"]',
        // Specific rating components (medium priority)
        ".review-score",
        ".star-rating",
        ".rating-value",
        ".score-value",
        ".stars-container",
        ".rating-stars",
        ".customer-rating",
        // Semantic and test IDs (high priority)
        '[data-testid*="rating" i]',
        "[data-rating]",
        '[itemprop="ratingValue"]',
        '[aria-label*="rating" i]',
        '[aria-label*="star" i]',
      ],
      description: [
        // Generic description selectors (lower priority)
        ".description",
        ".summary",
        ".details",
        '*[class*="description"]',
        // Specific description types (medium priority)
        ".product-description",
        ".item-description",
        ".product-details",
        ".item-summary",
        ".product-summary",
        ".content-description",
        // Semantic and test IDs (high priority)
        '[data-testid*="description" i]',
        "[data-description]",
        '[itemprop="description"]',
        ".description-text",
        "p.description",
        // Meta fallbacks (fallback priority)
        'meta[name="description"]',
        'meta[property="og:description"]',
        'meta[name="twitter:description"]',
      ],
      image: [
        // Basic image selectors (lower priority)
        "img",
        ".image",
        ".photo",
        ".picture",
        // E-commerce specific (medium priority)
        ".product-image",
        ".item-image",
        ".main-image",
        ".hero-image",
        ".listing-image",
        ".card-image",
        'img[class*="product" i]',
        // Semantic and test IDs (high priority)
        '[data-testid*="image" i]',
        "[data-image]",
        'img[itemprop="image"]',
        "picture img",
        ".image-container img",
        "figure img",
        // Meta fallbacks (fallback priority)
        'meta[property="og:image"]',
        'meta[name="twitter:image"]',
      ],
      link: [
        // Generic link selectors (lower priority)
        "a[href]",
        ".link",
        '*[class*="link"]',
        // Specific link types (medium priority)
        ".product-link",
        ".item-link",
        ".details-link",
        ".view-more",
        ".read-more",
        "a.title",
        "a.product-title",
        "h1 a",
        "h2 a",
        // Semantic and test IDs (high priority)
        '[data-testid*="link" i]',
        "[data-link]",
        "[data-href]",
        'a[itemprop="url"]',
        'a[rel="bookmark"]',
        // Meta fallbacks (fallback priority)
        'link[rel="canonical"]',
        'meta[property="og:url"]',
      ],
      date: [
        // Basic date selectors (lower priority)
        ".date",
        ".time",
        ".published",
        '*[class*="date"]',
        '*[class*="time"]',
        // Specific date types (medium priority)
        ".publish-date",
        ".created-date",
        ".updated-date",
        ".post-date",
        ".article-date",
        ".timestamp",
        ".datetime",
        // Semantic and test IDs (high priority)
        '[data-testid*="date" i]',
        "[data-date]",
        "time[datetime]",
        '[itemprop="datePublished"]',
        '[itemprop="dateCreated"]',
        // Meta fallbacks (fallback priority)
        'meta[property="article:published_time"]',
        'meta[name="date"]',
      ],
      author: [
        // Basic author selectors (lower priority)
        ".author",
        ".creator",
        ".writer",
        '*[class*="author"]',
        // Specific author types (medium priority)
        ".byline",
        ".by-author",
        ".article-author",
        ".post-author",
        ".author-name",
        ".writer-name",
        ".created-by",
        // Semantic and test IDs (high priority)
        '[data-testid*="author" i]',
        "[data-author]",
        '[rel="author"]',
        '[itemprop="author"]',
        "address.author",
        ".author-info",
      ],
      category: [
        // Basic category selectors (lower priority)
        ".category",
        ".type",
        ".genre",
        '*[class*="category"]',
        // Specific category types (medium priority)
        ".breadcrumb",
        ".nav-category",
        ".product-category",
        ".item-category",
        ".tag",
        ".tags",
        ".label",
        // Semantic and test IDs (high priority)
        '[data-testid*="category" i]',
        "[data-category]",
        '[itemprop="category"]',
        ".breadcrumb li:last-child",
      ],
      availability: [
        // Basic availability selectors (lower priority)
        ".availability",
        ".stock",
        ".inventory",
        '*[class*="availability"]',
        // Specific availability states (medium priority)
        ".in-stock",
        ".out-of-stock",
        ".stock-status",
        ".inventory-status",
        ".available",
        ".unavailable",
        ".sold-out",
        // Semantic and test IDs (high priority)
        '[data-testid*="stock" i]',
        "[data-stock]",
        "[data-availability]",
        '[aria-label*="stock" i]',
        '[itemprop="availability"]',
      ],
    };

    // Enhanced field-specific extraction patterns
    this.fieldPatterns = {
      price: {
        regex:
          /[\$€£¥₹₩¢]\s*[\d,]+\.?\d*|[\d,]+\.?\d*\s*(NPR|USD|EUR|GBP|JPY|INR|KRW|CNY|CAD|AUD)/i,
        cleanupRegex: /[^\d.,€£¥₹₩¢$]/g,
        validationRegex: /[\d.,]+/,
      },
      rating: {
        regex:
          /(\d+(?:\.\d+)?)\s*(?:\/|\s+out\s+of|\s+of)\s*(\d+)|(\d+(?:\.\d+)?)\s*star|★+|⭐+/i,
        validationRegex: /^[0-5](?:\.[0-9])?$/,
      },
      date: {
        regex:
          /\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}-\d{1,2}-\d{4}/,
        iso8601Regex: /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      },
      image: {
        validExtensions: /\.(jpg|jpeg|png|gif|webp|svg)$/i,
        srcAttributes: ["src", "data-src", "data-lazy-src", "srcset"],
      },
    };
  }

  extractItemsByCss(html, parsedFields, itemType = "item") {
    const $ = cheerio.load(html);
    const items = [];

    // Define selectors to find item containers based on type
    const containerSelectors = {
      article: [
        "article",
        ".article",
        ".post",
        ".entry",
        ".news-item",
        ".story",
        ".article-card",
        ".news-card",
        ".story-card",
        ".post-card",
        ".post-item",
        '[itemtype*="Article" i]',
        '[typeof*="Article" i]',
        "[data-article]",
      ],
      product: [
        ".product",
        ".item",
        ".listing",
        ".card",
        "[data-product]",
        ".product-card",
        ".product-item",
        ".product-tile",
        ".sku-item",
        ".search-result",
        ".search-item",
        ".grid-item",
        ".plp-item",
        ".ais-Hits-item",
        '[itemtype*="Product" i]',
        '[typeof*="Product" i]',
        "[data-sku]",
        "[data-product-id]",
        "[data-asin]",
      ],
      item: [
        ".item",
        ".card",
        ".listing",
        "li",
        ".entry",
        "[data-item]",
        ".result",
        ".search-result",
        ".search-item",
        ".list-item",
        ".media",
        ".media-item",
        ".card-item",
      ],
    };

    const selectors = containerSelectors[itemType] || containerSelectors.item;

    // Enhanced container discovery with multiple fallback strategies
    let itemContainers = $();
    let discoveryMethod = "";

    // Strategy 1: Direct CSS selectors (highest confidence)
    selectors.forEach((selector) => {
      itemContainers = itemContainers.add($(selector));
    });
    const cssMatchCount = itemContainers.length;
    if (cssMatchCount > 0) discoveryMethod = "direct-css";

    // Strategy 2: Enhanced regex matching with semantic context
    const regexMap = {
      article: [
        /(article|post|entry|story|news|blog|content|headline|byline)/i,
        /(press|release|announcement|update|publication)/i,
      ],
      product: [
        /(product|prod|sku|item|listing|catalog|shop|store)/i,
        /(price|cart|buy|purchase|add-to|sale|deal)/i,
        /(result|grid|tile|card|media|thumb)/i,
      ],
      item: [
        /(item|card|listing|result|entry|media|content)/i,
        /(grid|tile|box|panel|block|unit)/i,
        /(list-?item|search-?result|search-?item)/i,
      ],
    };
    const regexPatterns = regexMap[itemType] || regexMap.item;

    let regexContainers = $();
    $("div, article, li, section, figure, aside").each((i, elem) => {
      const cls =
        elem.attribs && elem.attribs.class
          ? String(elem.attribs.class).toLowerCase()
          : "";
      const id =
        elem.attribs && elem.attribs.id
          ? String(elem.attribs.id).toLowerCase()
          : "";
      const tagName = elem.name ? elem.name.toLowerCase() : "";

      // Enhanced signature includes tag name for better matching
      const signature = (tagName + " " + cls + " " + id).trim();

      // Check data attributes for semantic hints
      let dataAttrMatch = false;
      if (elem.attribs) {
        const keys = Object.keys(elem.attribs);
        dataAttrMatch = keys.some(
          (k) =>
            /^data-(product|item|listing|sku|asin|product-id|pid|entry|post|article)/i.test(
              k
            ) || /^(itemtype|typeof|itemscope)/i.test(k)
        );
      }

      // Check for structured data attributes
      const structuredDataMatch =
        elem.attribs &&
        (elem.attribs.itemtype ||
          elem.attribs.typeof ||
          elem.attribs.itemscope);

      if (
        dataAttrMatch ||
        structuredDataMatch ||
        (signature && regexPatterns.some((rx) => rx.test(signature)))
      ) {
        regexContainers = regexContainers.add(elem);
      }
    });
    const regexMatchCount = regexContainers.length;

    // Strategy 3: Merge and dedupe with preference for semantic containers
    itemContainers = itemContainers.add(regexContainers);
    const seen = new Set();
    const uniqueElems = [];
    itemContainers.each((i, el) => {
      if (!seen.has(el)) {
        seen.add(el);
        uniqueElems.push(el);
      }
    });
    itemContainers = $(uniqueElems);
    const mergedUniqueCount = itemContainers.length;

    // Strategy 4: Enhanced fallback for repeated structures
    let fallbackSelectorUsed = null;
    if (itemContainers.length === 0) {
      // 4a: Look for repeated class patterns with better scoring
      const classGroups = {};
      const tagClassGroups = {};

      $("div, article, li, section, figure, aside").each((i, elem) => {
        const cls =
          elem.attribs && elem.attribs.class ? elem.attribs.class.trim() : "";
        const tagName = elem.name || "";

        if (cls) {
          classGroups[cls] = (classGroups[cls] || 0) + 1;
          tagClassGroups[tagName + "." + cls] =
            (tagClassGroups[tagName + "." + cls] || 0) + 1;
        }
      });

      // Prioritize tag+class combinations and longer, more specific class names
      const allPatterns = [
        ...Object.entries(tagClassGroups).map(([pattern, count]) => ({
          pattern,
          count,
          type: "tag-class",
        })),
        ...Object.entries(classGroups).map(([pattern, count]) => ({
          pattern: "." + pattern.split(/\s+/).join("."),
          count,
          type: "class",
        })),
      ];

      const scoredPatterns = allPatterns
        .filter(
          ({ pattern, count }) =>
            count >= 2 && pattern && pattern.length > 3 && pattern.length < 100
        )
        .map(({ pattern, count, type }) => {
          let score = count;
          // Boost score for semantic patterns
          if (
            /(product|item|card|list|grid|result|entry|post|article)/i.test(
              pattern
            )
          )
            score += 5;
          // Boost tag-class combinations
          if (type === "tag-class") score += 3;
          // Penalize overly generic patterns
          if (/(div|span|container|wrapper)/i.test(pattern)) score -= 2;
          return { pattern, count, score, type };
        })
        .sort((a, b) => b.score - a.score);

      // Try patterns in order of score
      scoredPatterns.some(({ pattern }) => {
        const found = $(pattern);
        if (found.length >= 2) {
          itemContainers = found;
          fallbackSelectorUsed = pattern;
          discoveryMethod = "fallback-pattern";
          return true;
        }
        return false;
      });
    }

    // Strategy 5: Ultimate fallback - structural analysis
    if (itemContainers.length === 0) {
      // Look for common list patterns
      const listPatterns = [
        "ul > li",
        "ol > li",
        ".list > .item",
        '[class*="list"] > *',
        "tbody > tr",
      ];
      listPatterns.some((pattern) => {
        const found = $(pattern);
        if (found.length >= 2) {
          itemContainers = found;
          fallbackSelectorUsed = pattern;
          discoveryMethod = "structural-fallback";
          return true;
        }
        return false;
      });
    }

    // Strategy 6: Content-based discovery for specific fields
    if (itemContainers.length === 0 && parsedFields.includes("price")) {
      // Look for elements containing currency symbols
      const priceElements = $("*")
        .filter(function () {
          const text = $(this).text();
          return (
            /[\$€£¥₹]\s*[\d,]+/.test(text) && $(this).children().length === 0
          );
        })
        .parent();

      if (priceElements.length >= 2) {
        itemContainers = priceElements;
        fallbackSelectorUsed = "price-content-based";
        discoveryMethod = "content-based";
      }
    }

    // Enhanced debug logging for discovery phase
    logger.info("Enhanced item container discovery", {
      itemType,
      discoveryMethod,
      cssMatchCount,
      regexMatchCount,
      mergedUniqueCount,
      finalCount: itemContainers.length,
      fallbackApplied: !!fallbackSelectorUsed,
      fallbackSelector: fallbackSelectorUsed || null,
      primarySelectors: selectors.slice(0, 3).join(", "),
      totalSelectors: selectors.length,
    });

    // Limit to reasonable number of items to avoid overprocessing
    const maxItems = Math.min(itemContainers.length, 50);

    logger.info(
      `Found ${itemContainers.length} potential ${itemType} containers, processing ${maxItems}`,
      {
        itemType,
        selectors: selectors.join(", "),
      }
    );

    // Extract data from each container
    for (let i = 0; i < maxItems; i++) {
      const container = itemContainers.eq(i);
      const itemData = {};
      const itemConfidence = {};
      let hasValidData = false;

      parsedFields.forEach((field) => {
        const result = this.extractFieldFromContainer(container, field, $);
        itemData[field] = result.value;
        itemConfidence[field] = result.confidence;

        if (result.value && result.value.trim().length > 0) {
          hasValidData = true;
        }
      });

      // Only include items that have at least some valid data
      if (hasValidData) {
        items.push({
          data: itemData,
          confidence: itemConfidence,
        });
      }
    }

    // Calculate overall confidence and field confidence
    let fieldConfidenceMap = {};
    if (items.length > 0) {
      // Initialize field confidence map with all fields
      parsedFields.forEach((field) => {
        fieldConfidenceMap[field] = 0;
      });

      // Calculate average confidence for each field across all items
      items.forEach((item) => {
        parsedFields.forEach((field) => {
          if (item.confidence[field] !== undefined) {
            fieldConfidenceMap[field] += item.confidence[field];
          }
        });
      });

      // Average the confidence scores
      Object.keys(fieldConfidenceMap).forEach((field) => {
        fieldConfidenceMap[field] = fieldConfidenceMap[field] / items.length;
      });
    }

    const avgConfidence =
      items.length > 0
        ? items.reduce((sum, item) => {
            const fieldConfidences = Object.values(item.confidence);
            const itemAvg =
              fieldConfidences.reduce((a, b) => a + b, 0) /
              fieldConfidences.length;
            return sum + itemAvg;
          }, 0) / items.length
        : 0;

    return {
      extracted: items.map((item) => item.data),
      confidence: avgConfidence,
      field_confidence: fieldConfidenceMap,
      itemCount: items.length,
    };
  }

  extractFieldFromContainer(container, fieldName, $) {
    const selectors = this.selectors[fieldName] || [];
    let bestMatch = { value: null, confidence: 0 };

    // Enhanced field extraction with priority weighting and semantic analysis
    selectors.forEach((selector, index) => {
      try {
        const elements = container.find(selector);

        if (elements.length > 0) {
          elements.each((i, element) => {
            const $el = $(element);
            let text = "";
            let semanticBoost = 0;

            // Enhanced element processing with field-specific logic
            switch (fieldName) {
              case "image":
                // Try multiple src attributes in order of preference
                const srcAttrs = this.fieldPatterns.image.srcAttributes;
                for (const attr of srcAttrs) {
                  text = $el.attr(attr) || $el.attr("content");
                  if (text) break;
                }
                // Handle srcset - take first image
                if (text && text.includes(",")) {
                  text = text.split(",")[0].trim().split(" ")[0];
                }
                // Validate image extension
                if (
                  text &&
                  this.fieldPatterns.image.validExtensions.test(text)
                ) {
                  semanticBoost += 0.3;
                }
                break;

              case "link":
                text =
                  $el.attr("content") ||
                  $el.attr("href") ||
                  $el.attr("data-href");
                // Prefer absolute URLs
                if (
                  text &&
                  (text.startsWith("http") || text.startsWith("//"))
                ) {
                  semanticBoost += 0.2;
                }
                break;

              case "date":
                text =
                  $el.attr("content") || $el.attr("datetime") || $el.text();
                // Check for ISO 8601 format
                if (text && this.fieldPatterns.date.iso8601Regex.test(text)) {
                  semanticBoost += 0.4;
                } else if (text && this.fieldPatterns.date.regex.test(text)) {
                  semanticBoost += 0.2;
                }
                break;

              case "price":
                text = $el.text().replace(/\s+/g, " ").trim();

                // Enhanced price extraction with multiple patterns
                let priceMatch = text.match(this.fieldPatterns.price.regex);
                if (!priceMatch) {
                  // Fallback patterns for edge cases
                  priceMatch =
                    text.match(/[\d,]+\.?\d*\s*(?:dollars?|cents?|€|£|¥)/i) ||
                    text.match(
                      /(?:USD|EUR|GBP|JPY|INR|KRW|CNY)\s*[\d,]+\.?\d*/i
                    ) ||
                    text.match(/[\d,]+\.?\d*/);
                }

                if (priceMatch) {
                  text = priceMatch[0];
                  semanticBoost += 0.3;

                  // Additional boost for well-formatted prices
                  if (/[\$€£¥₹₩¢][\d,]+\.?\d{2}$/.test(text)) {
                    semanticBoost += 0.2;
                  }
                }
                break;

              case "rating":
                text = $el.text().replace(/\s+/g, " ").trim();

                // Enhanced rating extraction
                const ratingMatch = text.match(this.fieldPatterns.rating.regex);
                if (ratingMatch) {
                  // Extract numeric rating value
                  if (ratingMatch[1] && ratingMatch[2]) {
                    // Format: "4.5 / 5" or "4.5 out of 5"
                    text = `${ratingMatch[1]}/${ratingMatch[2]}`;
                  } else if (ratingMatch[3]) {
                    // Format: "4.5 star"
                    text = ratingMatch[3];
                  }
                  semanticBoost += 0.3;
                } else {
                  // Count stars (★ or ⭐)
                  const starCount =
                    (text.match(/★/g) || []).length ||
                    (text.match(/⭐/g) || []).length;
                  if (starCount > 0) {
                    text = starCount.toString();
                    semanticBoost += 0.2;
                  }
                }

                // Validate rating range
                if (
                  text &&
                  this.fieldPatterns.rating.validationRegex.test(
                    text.split("/")[0]
                  )
                ) {
                  semanticBoost += 0.2;
                }
                break;

              case "title":
                text = $el.text().replace(/\s+/g, " ").trim();
                // Boost for heading tags
                if (/^h[1-6]$/i.test($el[0].tagName)) {
                  semanticBoost += 0.3;
                }
                // Penalize overly long titles (likely not actual titles)
                if (text.length > 200) {
                  semanticBoost -= 0.3;
                }
                break;

              case "description":
                text = $el.text().replace(/\s+/g, " ").trim();
                // Prefer longer descriptions but penalize extremely long ones
                if (text.length > 50 && text.length < 1000) {
                  semanticBoost += 0.1;
                } else if (text.length > 1000) {
                  semanticBoost -= 0.2;
                }
                break;

              default:
                text = $el.text().replace(/\s+/g, " ").trim();
            }

            // Enhanced confidence calculation with multiple factors
            if (text && text.length > 0) {
              // Base confidence based on selector priority (later selectors are higher priority)
              let elementConfidence = Math.max(
                0.1,
                0.3 + (index / selectors.length) * 0.4
              );

              // Semantic attribute matching
              const elementClasses = ($el.attr("class") || "").toLowerCase();
              const elementId = ($el.attr("id") || "").toLowerCase();
              const combinedAttributes = elementClasses + " " + elementId;

              // Field name matching in attributes
              if (combinedAttributes.includes(fieldName)) {
                elementConfidence += 0.25;
              }

              // Specific semantic patterns per field
              const semanticPatterns = {
                title: /(title|name|heading)/,
                price: /(price|cost|amount|money)/,
                rating: /(rating|stars?|score)/,
                description: /(description|summary|details|content)/,
                image: /(image|img|photo|picture)/,
                link: /(link|url|href)/,
                date: /(date|time|published|created)/,
                author: /(author|creator|writer|by)/,
                category: /(category|type|genre|tag)/,
                availability: /(stock|available|inventory)/,
              };

              if (
                semanticPatterns[fieldName] &&
                semanticPatterns[fieldName].test(combinedAttributes)
              ) {
                elementConfidence += 0.2;
              }

              // Data attributes boost
              const dataAttrs = Object.keys($el[0].attribs || {}).filter(
                (attr) =>
                  attr.startsWith("data-") ||
                  attr === "itemprop" ||
                  attr === "itemtype"
              );
              if (dataAttrs.some((attr) => attr.includes(fieldName))) {
                elementConfidence += 0.3;
              }

              // Content quality assessment
              if (text.length > 3) {
                elementConfidence += 0.1;
              }
              if (text.length > 10) {
                elementConfidence += 0.05;
              }

              // Apply semantic boost from field-specific analysis
              elementConfidence += semanticBoost;

              // Position-based adjustment (prefer elements closer to beginning)
              if (i === 0) {
                elementConfidence += 0.1;
              }

              // Ensure confidence stays within bounds
              elementConfidence = Math.min(
                1.0,
                Math.max(0.0, elementConfidence)
              );

              if (elementConfidence > bestMatch.confidence) {
                bestMatch = { value: text, confidence: elementConfidence };
              }

              return false; // Stop after first good match per selector
            }
          });
        }
      } catch (error) {
        logger.error("Error extracting field from container", {
          field: fieldName,
          selector,
          error: error.message,
        });
      }
    });

    // Enhanced meta fallback with higher confidence for semantic fields
    if (!bestMatch.value || bestMatch.confidence < 0.3) {
      if (
        ["title", "description", "image", "link", "date"].includes(fieldName)
      ) {
        try {
          const metaVal = this.metaFallback($, fieldName);
          if (metaVal && metaVal.trim()) {
            const metaConfidence = fieldName === "title" ? 0.8 : 0.7; // Higher confidence for title meta tags
            if (metaConfidence > bestMatch.confidence) {
              return { value: metaVal.trim(), confidence: metaConfidence };
            }
          }
        } catch (error) {
          logger.debug("Meta fallback failed", {
            field: fieldName,
            error: error.message,
          });
        }
      }
    }

    // Return result or empty fallback
    return bestMatch.value ? bestMatch : { value: "", confidence: 0 };
  }

  metaFallback($, fieldName) {
    switch (fieldName) {
      case "title":
        return (
          $('meta[property="og:title"]').attr("content") ||
          $('meta[name="twitter:title"]').attr("content") ||
          $('meta[name="title"]').attr("content") ||
          $("title").text() ||
          ""
        );
      case "description":
        return (
          $('meta[property="og:description"]').attr("content") ||
          $('meta[name="twitter:description"]').attr("content") ||
          $('meta[name="description"]').attr("content") ||
          ""
        );
      case "image":
        return (
          $('meta[property="og:image"]').attr("content") ||
          $('meta[name="twitter:image"]').attr("content") ||
          ""
        );
      case "link":
        return (
          $('link[rel="canonical"]').attr("href") ||
          $('meta[property="og:url"]').attr("content") ||
          ""
        );
      case "date":
        return (
          $('meta[property="article:published_time"]').attr("content") ||
          $('meta[property="article:modified_time"]').attr("content") ||
          $("time").first().attr("datetime") ||
          ""
        );
      default:
        return "";
    }
  }

  /**
   * Advanced method to generate dynamic selectors based on page structure analysis
   * This helps when standard selectors fail by analyzing common patterns in the DOM
   */
  generateDynamicSelectors($, fieldName, existingContainers) {
    const dynamicSelectors = [];

    try {
      // Analyze successful extractions to infer patterns
      if (existingContainers && existingContainers.length > 0) {
        const patternAnalysis = {};

        existingContainers.each((i, container) => {
          const $container = $(container);

          // Look for elements within containers that might contain the field
          const candidates = $container.find("*").filter(function () {
            const text = $(this).text();
            const classes = ($(this).attr("class") || "").toLowerCase();
            const id = ($(this).attr("id") || "").toLowerCase();

            // Field-specific heuristics
            switch (fieldName) {
              case "price":
                return (
                  /[\$€£¥₹]\s*[\d,]+/.test(text) ||
                  /price|cost|amount/.test(classes + " " + id)
                );
              case "rating":
                return (
                  /\d+\.?\d*\s*\/\s*\d+|★+|⭐+/.test(text) ||
                  /rating|star|score/.test(classes + " " + id)
                );
              case "title":
                return (
                  text.length > 10 &&
                  text.length < 100 &&
                  (/title|name|heading/.test(classes + " " + id) ||
                    /^h[1-6]$/i.test(this.tagName))
                );
              case "date":
                return (
                  /\d{4}[-\/]\d{2}[-\/]\d{2}|\d{1,2}[-\/]\d{1,2}[-\/]\d{4}/.test(
                    text
                  ) || /date|time|published/.test(classes + " " + id)
                );
              default:
                return false;
            }
          });

          // Analyze patterns in successful matches
          candidates.each((j, candidate) => {
            const $cand = $(candidate);
            const tagName = candidate.tagName.toLowerCase();
            const classes = ($cand.attr("class") || "")
              .split(/\s+/)
              .filter((c) => c.length > 0);
            const id = $cand.attr("id");

            // Build pattern signatures
            classes.forEach((cls) => {
              const pattern = `.${cls}`;
              patternAnalysis[pattern] = (patternAnalysis[pattern] || 0) + 1;
            });

            if (id) {
              const pattern = `#${id}`;
              patternAnalysis[pattern] = (patternAnalysis[pattern] || 0) + 1;
            }

            const tagPattern = tagName;
            patternAnalysis[tagPattern] =
              (patternAnalysis[tagPattern] || 0) + 1;
          });
        });

        // Extract high-confidence patterns
        Object.entries(patternAnalysis)
          .filter(([pattern, count]) => count >= 2)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .forEach(([pattern]) => {
            dynamicSelectors.push(pattern);
          });
      }

      // Add content-based selectors for specific fields
      switch (fieldName) {
        case "price":
          dynamicSelectors.push(
            '*:contains("$")',
            '*:contains("€")',
            '*:contains("£")',
            '[class*="price" i]',
            '[id*="price" i]'
          );
          break;
        case "rating":
          dynamicSelectors.push(
            '*:contains("★")',
            '*:contains("⭐")',
            '*:contains("/5")',
            '[class*="rating" i]',
            '[class*="star" i]'
          );
          break;
        case "date":
          dynamicSelectors.push(
            "time",
            "[datetime]",
            '[class*="date" i]',
            '[class*="time" i]'
          );
          break;
      }
    } catch (error) {
      logger.debug("Dynamic selector generation failed", {
        fieldName,
        error: error.message,
      });
    }

    return dynamicSelectors;
  }
}

module.exports = {
  HTMLExtractor,
};
