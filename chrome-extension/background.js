// Background script for Chrome Extension MV3
// Handles extension lifecycle and communication

// Extension installation and startup
chrome.runtime.onInstalled.addListener((details) => {
    console.log('Web Data Extractor installed:', details.reason);
    
    if (details.reason === 'install') {
        // Set default settings
        chrome.storage.sync.set({
            apiUrl: 'http://localhost:3000'
        });
        
        // Open welcome page or show notification
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icon.png',
            title: 'Web Data Extractor',
            message: 'Extension installed successfully! Click the extension icon to start extracting data.'
        });
    }
});

// Handle messages from content scripts or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Background received message:', request);
    
    switch (request.action) {
        case 'captureHTML':
            handleHTMLCapture(request, sender, sendResponse);
            return true; // Keep channel open for async response
            
        case 'getTabInfo':
            handleGetTabInfo(request, sender, sendResponse);
            return true;
            
        default:
            console.warn('Unknown action:', request.action);
            sendResponse({ error: 'Unknown action' });
    }
});

// Handle HTML capture requests
async function handleHTMLCapture(request, sender, sendResponse) {
    try {
        if (!sender.tab) {
            throw new Error('No tab information available');
        }
        
        // Execute script in the active tab to get HTML content
        const [result] = await chrome.scripting.executeScript({
            target: { tabId: sender.tab.id },
            function: () => {
                return {
                    html: document.documentElement.outerHTML,
                    url: window.location.href,
                    title: document.title,
                    timestamp: new Date().toISOString()
                };
            }
        });
        
        sendResponse({ 
            success: true, 
            data: result.result 
        });
        
    } catch (error) {
        console.error('HTML capture failed:', error);
        sendResponse({ 
            success: false, 
            error: error.message 
        });
    }
}

// Handle tab info requests
async function handleGetTabInfo(request, sender, sendResponse) {
    try {
        const [activeTab] = await chrome.tabs.query({ 
            active: true, 
            currentWindow: true 
        });
        
        if (!activeTab) {
            throw new Error('No active tab found');
        }
        
        sendResponse({
            success: true,
            data: {
                id: activeTab.id,
                url: activeTab.url,
                title: activeTab.title,
                favIconUrl: activeTab.favIconUrl
            }
        });
        
    } catch (error) {
        console.error('Get tab info failed:', error);
        sendResponse({
            success: false,
            error: error.message
        });
    }
}

// Handle extension errors
chrome.runtime.onSuspend.addListener(() => {
    console.log('Extension is being suspended');
});

// Context menu setup (optional enhancement)
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: 'extractData',
        title: 'Extract data from this page',
        contexts: ['page']
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'extractData') {
        // Open popup or trigger extraction
        chrome.action.openPopup();
    }
});

// Handle tab updates to refresh extension state if needed
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
        // Tab has finished loading, extension is ready to capture content
        console.log('Tab updated:', tab.url);
    }
});

// Error handling for unhandled rejections
self.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection in background script:', event.reason);
});

console.log('Web Data Extractor background script loaded');