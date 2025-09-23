// Content script for Web Data Extractor Chrome Extension
// Runs in the context of web pages to capture content

(function() {
    'use strict';
    
    // Avoid running multiple times on the same page
    if (window.webDataExtractorInjected) {
        return;
    }
    window.webDataExtractorInjected = true;

    console.log('Web Data Extractor content script loaded on:', window.location.href);

    // Enhanced HTML capture function that preserves more context
    function captureEnhancedHTML() {
        const html = document.documentElement.outerHTML;
        const computedStyles = captureComputedStyles();
        
        return {
            html: html,
            url: window.location.href,
            title: document.title,
            meta: captureMetadata(),
            styles: computedStyles,
            timestamp: new Date().toISOString(),
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            }
        };
    }

    // Capture metadata from the page
    function captureMetadata() {
        const metadata = {};
        
        // Get meta tags
        const metaTags = document.querySelectorAll('meta');
        metaTags.forEach(meta => {
            const name = meta.getAttribute('name') || meta.getAttribute('property');
            const content = meta.getAttribute('content');
            if (name && content) {
                metadata[name] = content;
            }
        });

        // Get structured data (JSON-LD)
        const jsonLdScripts = document.querySelectorAll('script[type="application/ld+json"]');
        const structuredData = [];
        jsonLdScripts.forEach(script => {
            try {
                const data = JSON.parse(script.textContent);
                structuredData.push(data);
            } catch (e) {
                console.warn('Failed to parse JSON-LD:', e);
            }
        });
        
        if (structuredData.length > 0) {
            metadata.structuredData = structuredData;
        }

        return metadata;
    }

    // Capture relevant computed styles for better data extraction
    function captureComputedStyles() {
        const styleInfo = {};
        
        // Common selectors that might contain important data
        const selectors = [
            'h1', 'h2', 'h3', '.title', '.price', '.rating', 
            '.description', '.summary', '[data-testid]'
        ];
        
        selectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
                styleInfo[selector] = {
                    count: elements.length,
                    visible: Array.from(elements).filter(el => isElementVisible(el)).length
                };
            }
        });
        
        return styleInfo;
    }

    // Check if element is visible
    function isElementVisible(element) {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        
        return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            style.display !== 'none' &&
            style.opacity !== '0'
        );
    }

    // Listen for messages from popup or background script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        console.log('Content script received message:', request);
        
        switch (request.action) {
            case 'captureHTML':
                try {
                    const data = captureEnhancedHTML();
                    sendResponse({ success: true, data });
                } catch (error) {
                    console.error('Failed to capture HTML:', error);
                    sendResponse({ success: false, error: error.message });
                }
                return true;
                
            case 'ping':
                sendResponse({ success: true, message: 'Content script is active' });
                return true;
                
            default:
                sendResponse({ success: false, error: 'Unknown action' });
        }
    });

    // Notify background script that content script is ready
    chrome.runtime.sendMessage({
        action: 'contentScriptReady',
        url: window.location.href,
        title: document.title
    }).catch(error => {
        console.log('Background script not available:', error.message);
    });

    // Monitor page changes for SPAs
    let lastUrl = window.location.href;
    const observer = new MutationObserver(() => {
        if (window.location.href !== lastUrl) {
            lastUrl = window.location.href;
            console.log('Page navigation detected:', lastUrl);
            
            // Notify background of URL change
            chrome.runtime.sendMessage({
                action: 'urlChanged',
                url: lastUrl,
                title: document.title
            }).catch(() => {
                // Ignore errors if background script is not available
            });
        }
    });

    // Start observing
    observer.observe(document, {
        childList: true,
        subtree: true
    });

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        observer.disconnect();
    });

    console.log('Web Data Extractor content script initialized');
})();