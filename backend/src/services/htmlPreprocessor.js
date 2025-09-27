const cheerio = require("cheerio");
const logger = require("./logger");

class HTMLPreprocessor {
  constructor() {
    // Class regex patterns to remove common noise (ads, promos, navs, cookies)
    this.classRemovalPatterns = [
      /(^|\s)(ad|ads?|ad-|advert|advertisement|promo|promotions?|sponsor|banner)(-|\s|$)/i,
      /(^|\s)(cookie|consent)(-|\s|$)/i,
      /(^|\s)(nav|navigation|menu)(-|\s|$)/i,
    ];
  }

  preprocess(html, fields = [], instruction = "", options = {}) {
    try {
      const startTime = Date.now();
      const originalSize = html.length;
      const aggressive = !!options.aggressive;

      logger.info("Starting HTML preprocessing", {
        originalSize,
        fields,
        instructionLength: instruction.length,
        aggressive,
      });

      let processedHtml = html;

      // Step 1: Remove scripts, styles, and stylesheet links
      processedHtml = this.removeScriptsAndStyles(processedHtml);

      // Step 2: Remove navs and common noise by class regex
      processedHtml = this.removeNoise(processedHtml, { aggressive });

      // Step 3: Normalize whitespace
      processedHtml = this.finalCleanup(processedHtml);

      const endTime = Date.now();
      const finalSize = processedHtml.length;
      const reduction = (
        ((originalSize - finalSize) / originalSize) *
        100
      ).toFixed(1);

      logger.info("HTML preprocessing completed", {
        originalSize,
        finalSize,
        reductionPercentage: reduction,
        processingTime: endTime - startTime,
        fields,
      });

      return {
        html: processedHtml,
        originalSize,
        finalSize,
        reduction: parseFloat(reduction),
      };
    } catch (error) {
      logger.error("HTML preprocessing failed", {
        error: error.message,
        originalSize: html.length,
      });

      // Return minimal cleanup as fallback
      return {
        html: this.finalCleanup(
          this.removeNoise(this.removeScriptsAndStyles(html), {
            aggressive: false,
          })
        ),
        originalSize: html.length,
        finalSize: this.finalCleanup(
          this.removeNoise(this.removeScriptsAndStyles(html), {
            aggressive: false,
          })
        ).length,
        reduction: 0,
        error: error.message,
      };
    }
  }

  removeScriptsAndStyles(html) {
    const $ = cheerio.load(html, { decodeEntities: false });
    // Remove comments
    $("*")
      .contents()
      .filter(function () {
        return this.type === "comment";
      })
      .remove();
    // Remove script/style/noscript and stylesheet links
    $('script, style, noscript, link[rel="stylesheet"]').remove();
    // Remove resource-hint links
    $(
      'link[rel="preload"], link[rel="prefetch"], link[rel="preconnect"], link[rel="dns-prefetch"], link[rel="modulepreload"]'
    ).remove();
    return $.html();
  }

  removeNoise(html, { aggressive = false } = {}) {
    const $ = cheerio.load(html, { decodeEntities: false });
    // Remove nav elements directly
    $("nav").remove();
    // Remove safe structural noise tags
    $(
      "aside, footer, iframe, canvas, template, dialog, object, embed, portal"
    ).remove();
    // Remove by ARIA roles
    $(
      '[role="navigation"], [role="search"], [role="complementary"], [role="banner"]'
    ).remove();
    // Remove hidden/invisible elements
    $('[hidden], [aria-hidden="true"]').remove();
    $(
      '[style*="display:none" i], [style*="visibility:hidden" i], [style*="opacity:0" i]'
    ).remove();

    // Remove elements by core class regex patterns
    $("*").each((i, el) => {
      const cls = ($(el).attr("class") || "").toString();
      if (!cls) return;
      for (const pattern of this.classRemovalPatterns) {
        if (pattern.test(cls)) {
          $(el).remove();
          return; // moved on
        }
      }
    });

    // Remove elements by extra safe class patterns
    if (this.extraNoiseClassPatterns) {
      $("*").each((i, el) => {
        const cls = ($(el).attr("class") || "").toString();
        if (!cls) return;
        for (const pattern of this.extraNoiseClassPatterns) {
          if (pattern.test(cls)) {
            $(el).remove();
            return;
          }
        }
      });
    }

    // Tracking pixels
    $('img[width="1"][height="1"], img[src*="pixel"]').remove();

    if (aggressive) {
      // Aggressive class/id patterns
      $("*").each((i, el) => {
        const cls = ($(el).attr("class") || "").toString();
        const id = ($(el).attr("id") || "").toString();
        const signature = (cls + " " + id).trim();
        if (!signature) return;
        for (const pattern of this.aggressiveClassPatterns || []) {
          if (pattern.test(signature)) {
            $(el).remove();
            return;
          }
        }
      });
      // Search forms
      $('form[action*="search" i]').remove();
      $('input[type="search"]').remove();
      // Fixed/sticky positioned overlays via inline style
      $('[style*="position:fixed" i], [style*="position: sticky" i]').remove();
    }
    return $.html();
  }

  finalCleanup(html) {
    // Normalize whitespace without breaking attribute spacing
    return html
      .replace(/\t|\r/g, "")
      .replace(/\n{2,}/g, "\n")
      .replace(/>\s+</g, "><")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
}

module.exports = {
  HTMLPreprocessor,
};
