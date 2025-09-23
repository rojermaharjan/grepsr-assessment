const cheerio = require('cheerio');
const logger = require('./logger');

class HTMLExtractor {
  constructor() {
    this.selectors = {
      title: [
        'h1', 'h2', 'h3', 'h4', 'h1 span', '.title', '#title', '[data-testid*="title"]',
        '.product-title', '.item-title', '.page-title',
        '[class*="title"]', '[id*="title"]',
        'title', 'meta[property="og:title"]', 'meta[name="twitter:title"]', 'meta[name="title"]'
      ],
      price: [
        '.price', '.cost', '.amount', '[data-testid*="price"]',
        '.price-current', '.price-now', '.sale-price', '.regular-price',
        '*[class*="price"]', '*[id*="price"]', '[aria-label*="price" i]'
      ],
      rating: [
        '.rating', '.stars', '.score', '[data-testid*="rating"]',
        '.review-score', '.star-rating', '*[class*="rating"]', '*[class*="star"]', '[aria-label*="rating" i]'
      ],
      description: [
        '.description', '.summary', '.details', '[data-testid*="description"]',
        '.product-description', '.item-description', 'meta[name="description"]',
        'meta[property="og:description"]', 'meta[name="twitter:description"]'
      ],
      image: [
        'img', '.image', '.photo', '.picture', '[data-testid*="image"]',
        '.product-image', '.item-image', '.main-image', 'meta[property="og:image"]', 'meta[name="twitter:image"]'
      ],
      link: [
        'a[href]', '.link', '[data-testid*="link"]', 'link[rel="canonical"]', 'meta[property="og:url"]'
      ],
      date: [
        '.date', '.time', '.published', '[data-testid*="date"]',
        'time', '[datetime]', '.timestamp', 'meta[property="article:published_time"]'
      ],
      author: [
        '.author', '.creator', '.writer', '[data-testid*="author"]',
        '.byline', '.by-author', '[rel="author"]', '[itemprop="author"]'
      ],
      category: [
        '.category', '.type', '.genre', '[data-testid*="category"]',
        '.breadcrumb', '.nav-category', '[itemprop="category"]'
      ],
      availability: [
        '.availability', '.stock', '.inventory', '[data-testid*="stock"]',
        '.in-stock', '.out-of-stock', '*[class*="availability"]', '[aria-label*="stock" i]'
      ]
    };
  }

  extractItemsByCss(html, parsedFields, itemType = 'item') {
    const $ = cheerio.load(html);
    const items = [];
    
    // Define selectors to find item containers based on type
    const containerSelectors = {
      article: [
        'article', '.article', '.post', '.entry', '.news-item', '.story',
        '.article-card', '.news-card', '.story-card', '.post-card', '.post-item',
        '[itemtype*="Article" i]', '[typeof*="Article" i]', '[data-article]'
      ],
      product: [
        '.product', '.item', '.listing', '.card', '[data-product]', '.product-card',
        '.product-item', '.product-tile', '.sku-item', '.search-result', '.search-item',
        '.grid-item', '.plp-item', '.ais-Hits-item',
        '[itemtype*="Product" i]', '[typeof*="Product" i]', '[data-sku]', '[data-product-id]', '[data-asin]'
      ],
      item: [
        '.item', '.card', '.listing', 'li', '.entry', '[data-item]', '.result', '.search-result',
        '.search-item', '.list-item', '.media', '.media-item', '.card-item'
      ]
    };
    
    const selectors = containerSelectors[itemType] || containerSelectors.item;

    // Find all potential item containers by direct CSS selectors
    let itemContainers = $();
    selectors.forEach(selector => {
      itemContainers = itemContainers.add($(selector));
    });
    const cssMatchCount = itemContainers.length;

    // Also find containers by regex on class/id and data-* attributes
    const regexMap = {
      article: [/(article|post|entry|story|news|card|list-?item|headline|byline)/i],
      product: [/(product|prod|sku|item|listing|card|result|grid|tile|price|title)/i],
      item: [/(item|card|listing|list-?item|result|grid|tile|entry|title|media)/i]
    };
    const regexPatterns = regexMap[itemType] || regexMap.item;

    let regexContainers = $();
    $('div, article, li, section').each((i, elem) => {
      const cls = (elem.attribs && elem.attribs.class) ? String(elem.attribs.class).toLowerCase() : '';
      const id = (elem.attribs && elem.attribs.id) ? String(elem.attribs.id).toLowerCase() : '';
      const signature = (cls + ' ' + id).trim();
      let dataAttrMatch = false;
      if (elem.attribs) {
        const keys = Object.keys(elem.attribs);
        dataAttrMatch = keys.some(k => /^data-(product|item|listing|sku|asin|product-id|pid)/i.test(k));
      }
      if (dataAttrMatch || (signature && regexPatterns.some(rx => rx.test(signature)))) {
        regexContainers = regexContainers.add(elem);
      }
    });
    const regexMatchCount = regexContainers.length;

    // Merge and dedupe
  itemContainers = itemContainers.add(regexContainers);
    const seen = new Set();
    const uniqueElems = [];
    itemContainers.each((i, el) => { if (!seen.has(el)) { seen.add(el); uniqueElems.push(el); } });
    itemContainers = $(uniqueElems);
  const mergedUniqueCount = itemContainers.length;
    
    // If no specific containers found, try to find repeated structures by class signature
    let fallbackSelectorUsed = null;
    if (itemContainers.length === 0) {
      const classGroups = {};
      $('div, article, li, section').each((i, elem) => {
        const cls = (elem.attribs && elem.attribs.class) ? elem.attribs.class.trim() : '';
        if (!cls) return;
        classGroups[cls] = classGroups[cls] ? classGroups[cls] + 1 : 1;
      });
      const repeatedClasses = Object.entries(classGroups)
        .filter(([_, count]) => count >= 3 && _ && _.length < 80)
        .sort((a,b) => b[1]-a[1])
        .map(([cls]) => '.' + cls.split(/\s+/).join('.'));
      repeatedClasses.some(selector => {
        const found = $(selector);
        if (found.length >= 3) { itemContainers = found; fallbackSelectorUsed = selector; return true; }
        return false;
      });
    }

    // Debug logging for discovery phase
    logger.info('Item container discovery', {
      itemType,
      cssMatchCount,
      regexMatchCount,
      mergedUniqueCount,
      fallbackApplied: !!fallbackSelectorUsed,
      fallbackSelector: fallbackSelectorUsed || null,
      selectors: selectors.join(', ')
    });
    
    // Limit to reasonable number of items to avoid overprocessing
    const maxItems = Math.min(itemContainers.length, 50);
    
    logger.info(`Found ${itemContainers.length} potential ${itemType} containers, processing ${maxItems}`, {
      itemType,
      selectors: selectors.join(', ')
    });
    
    // Extract data from each container
    for (let i = 0; i < maxItems; i++) {
      const container = itemContainers.eq(i);
      const itemData = {};
      const itemConfidence = {};
      let hasValidData = false;
      
      parsedFields.forEach(field => {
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
          confidence: itemConfidence
        });
      }
    }
    
    // Calculate overall confidence
    const avgConfidence = items.length > 0 
      ? items.reduce((sum, item) => {
          const fieldConfidences = Object.values(item.confidence);
          const itemAvg = fieldConfidences.reduce((a, b) => a + b, 0) / fieldConfidences.length;
          return sum + itemAvg;
        }, 0) / items.length
      : 0;
    
    return {
      extracted: items.map(item => item.data),
      confidence: avgConfidence,
      itemCount: items.length
    };
  }

  extractFieldFromContainer(container, fieldName, $) {
    const selectors = this.selectors[fieldName] || [];
    let bestMatch = { value: null, confidence: 0 };
    
    // First try to find the field within the container
    selectors.forEach((selector, index) => {
      try {
        const elements = container.find(selector);
        
        if (elements.length > 0) {
          elements.each((i, element) => {
            const $el = $(element);
            let text = '';
            
            // Handle different element types (same as regular extractField)
            switch (fieldName) {
              case 'image':
                text = $el.attr('content') || $el.attr('src') || $el.attr('data-src') || $el.attr('srcset');
                break;
              case 'link':
                text = $el.attr('content') || $el.attr('href');
                break;
              case 'date':
                text = $el.attr('content') || $el.attr('datetime') || $el.text();
                break;
              case 'price':
                text = $el.text().replace(/\s+/g, ' ').trim();
                let priceMatch = text.match(/[\$€£¥₹]\s*[\d.,]+|[\d.,]+\s*(USD|EUR|GBP|JPY|INR)/i);
                if (!priceMatch) priceMatch = text.match(/[\$€£¥₹]?[\d,]+\.?\d*/);
                if (priceMatch) {
                  text = priceMatch[0];
                }
                break;
              default:
                text = $el.text().replace(/\s+/g, ' ').trim();
            }
            
            if (text && text.length > 0) {
              let elementConfidence = Math.max(0.1, 1 - (index * 0.1));
              
              const elementClasses = ($el.attr('class') || '').toLowerCase();
              const elementId = ($el.attr('id') || '').toLowerCase();
              const combinedAttributes = elementClasses + ' ' + elementId;
              
              if (combinedAttributes.includes(fieldName)) {
                elementConfidence += 0.2;
              }
              if (fieldName === 'title' && (/^h[1-6]$/.test($el[0].tagName) || /title/.test(combinedAttributes))) {
                elementConfidence += 0.2;
              }
              
              if (text.length > 3) {
                elementConfidence += 0.1;
              }
              
              elementConfidence = Math.min(1.0, elementConfidence);
              
              if (elementConfidence > bestMatch.confidence) {
                bestMatch = { value: text, confidence: elementConfidence };
              }
              
              return false; // Stop after first good match
            }
          });
        }
      } catch (error) {
        logger.error('Error extracting field from container', { 
          field: fieldName, 
          selector, 
          error: error.message 
        });
      }
    });
    
    // If no match found in container, try meta fallbacks
    if (!bestMatch.value) {
      if (['title','description','image','link','date'].includes(fieldName)) {
        try {
          const metaVal = this.metaFallback($, fieldName);
          if (metaVal) return { value: metaVal, confidence: 0.6 };
        } catch (_) {}
      }
      bestMatch = { value: '', confidence: 0 };
    }
    
    return bestMatch;
  }

  metaFallback($, fieldName) {
    switch (fieldName) {
      case 'title':
        return (
          $('meta[property="og:title"]').attr('content') ||
          $('meta[name="twitter:title"]').attr('content') ||
          $('meta[name="title"]').attr('content') ||
          $('title').text()
        ) || '';
      case 'description':
        return (
          $('meta[property="og:description"]').attr('content') ||
          $('meta[name="twitter:description"]').attr('content') ||
          $('meta[name="description"]').attr('content')
        ) || '';
      case 'image':
        return (
          $('meta[property="og:image"]').attr('content') ||
          $('meta[name="twitter:image"]').attr('content')
        ) || '';
      case 'link':
        return (
          $('link[rel="canonical"]').attr('href') ||
          $('meta[property="og:url"]').attr('content')
        ) || '';
      case 'date':
        return (
          $('meta[property="article:published_time"]').attr('content') ||
          $('time').attr('datetime')
        ) || '';
      default:
        return '';
    }
  }
}

module.exports = {
  HTMLExtractor
};