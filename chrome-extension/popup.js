class ExtensionPopup {
    constructor() {
        this.apiUrl = 'http://localhost:3000';
        this.initializeElements();
        this.setupEventListeners();
        this.loadSettings();
    }

    initializeElements() {
        this.instructionInput = document.getElementById('instructionInput');
        this.sendButton = document.getElementById('sendButton');
        this.btnText = document.querySelector('.btn-text');
        this.btnLoading = document.querySelector('.btn-loading');
        this.statusMessage = document.getElementById('statusMessage');
        this.results = document.getElementById('results');
        this.resultsTitle = document.getElementById('resultsTitle');
        this.extractionInfo = document.getElementById('extractionInfo');
        this.extractedData = document.getElementById('extractedData');
        this.parsedFields = document.getElementById('parsedFields');
        this.confidenceScores = document.getElementById('confidenceScores');
        this.recordId = document.getElementById('recordId');
        this.apiUrlInput = document.getElementById('apiUrl');
    }

    setupEventListeners() {
        this.sendButton.addEventListener('click', () => this.handleExtraction());
        
        this.instructionInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                this.handleExtraction();
            }
        });

        this.apiUrlInput.addEventListener('change', () => {
            this.apiUrl = this.apiUrlInput.value.trim();
            this.saveSettings();
        });

        // Auto-focus on instruction input
        this.instructionInput.focus();
    }

        loadSettings() {
        try {
                // Load API URL from sync storage
                chrome.storage.sync.get(['apiUrl'], (result) => {
                if (chrome.runtime.lastError) {
                    console.error('Storage error:', chrome.runtime.lastError);
                    return;
                }
                if (result.apiUrl) {
                    this.apiUrl = result.apiUrl;
                    this.apiUrlInput.value = this.apiUrl;
                }
                    // Load last instruction + results from local storage
                    chrome.storage.local.get(['lastInstruction','lastResponse'], (localRes) => {
                        if (chrome.runtime.lastError) {
                            console.error('Local storage error:', chrome.runtime.lastError);
                            return;
                        }
                        if (localRes.lastInstruction) {
                            this.instructionInput.value = localRes.lastInstruction;
                        }
                        if (localRes.lastResponse && typeof localRes.lastResponse === 'object') {
                            try {
                                this.displayResults(localRes.lastResponse);
                                this.showStatus('Showing last extracted results', 'info');
                            } catch (e) {
                                console.warn('Failed to restore last results:', e);
                            }
                        }
                    });
            });
        } catch (error) {
            console.error('Failed to load settings:', error);
            // Fallback to default API URL
            this.apiUrl = 'http://localhost:3000';
            this.apiUrlInput.value = this.apiUrl;
        }
    }

    saveSettings() {
        try {
            chrome.storage.sync.set({ apiUrl: this.apiUrl }, () => {
                if (chrome.runtime.lastError) {
                    console.error('Failed to save settings:', chrome.runtime.lastError);
                }
            });
        } catch (error) {
            console.error('Failed to save settings:', error);
        }
    }

    async handleExtraction() {
        const instruction = this.instructionInput.value.trim();
        
        if (!instruction) {
            this.showStatus('Please enter an instruction', 'error');
            return;
        }

        this.setLoading(true);
        this.hideResults();

        try {
            // Get current tab info and HTML content
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab) {
                throw new Error('No active tab found');
            }

            this.showStatus('Capturing page content...', 'info');

            // Inject content script and get HTML
            const [{ result: pageData }] = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                function: capturePageContent
            });
            
            if (!pageData || !pageData.html) {
                throw new Error('Failed to capture page content');
            }

            this.showStatus('Processing extraction request...', 'info');

            // Send to backend
                    const response = await this.sendToBackend({
                url: pageData.url,
                html: pageData.html,
                instruction: instruction
            });

            // Show success message with extraction details
              if (Array.isArray(response.extracted)) {
                const itemCount = response.extracted.length;
                const itemType = response.item_type || 'items';
                 this.showStatus(`Extracted ${itemCount} ${itemType}`, 'success');
            } else {
                 this.showStatus('Data extracted', 'success');
            }
            
                    this.displayResults(response);
                            // Persist last successful extraction in local storage
                            try {
                                chrome.storage.local.set({ lastInstruction: instruction, lastResponse: response });
                            } catch (e) {
                                console.warn('Failed to persist last results:', e);
                            }

        } catch (error) {
            console.error('Extraction failed:', error);
            this.showStatus(`Error: ${error.message}`, 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    // Removed bulk detection; always treat as items list

    async sendToBackend(data) {
        const response = await fetch(`${this.apiUrl}/ingest`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    displayResults(data) {
        // Clear previous results
        this.extractedData.innerHTML = '';
        this.extractionInfo.innerHTML = '';
        
        // Debug: Log the response structure
        console.log('Response data:', data);
        console.log('Extraction info:', data.extraction_info);
        
    // Always-array contract; display listing of items
    const isBulkExtraction = Array.isArray(data.extracted);
        
        // Update results title and extraction info
        if (isBulkExtraction) {
            const itemCount = data.extracted.length;
            const itemType = data.item_type || 'items';
            this.resultsTitle.textContent = `Extracted ${itemCount} ${itemType}:`;
            
            // Show extraction method and additional info
            if (data.extraction_info) {
                const method = data.extraction_info.method || 'unknown';
                const reasoning = data.extraction_info.reasoning || '';
                const itemCount = data.extraction_info.item_count || data.extracted.length;
                
                this.extractionInfo.innerHTML = `
                    <div class="extraction-method">Method: ${method} (${itemCount} items)</div>
                    ${reasoning ? `<div class="extraction-reasoning">${reasoning}</div>` : ''}
                `;
                this.extractionInfo.style.display = 'block';
            } else {
                // Fallback display if extraction_info is missing
                this.extractionInfo.innerHTML = `
                    <div class="extraction-method">Extraction completed - No method info available</div>
                `;
                this.extractionInfo.style.display = 'block';
                console.warn('extraction_info missing from response:', data);
            }
            
            this.displayItemsResults(data.extracted, data.parsed_fields);
        } else {
            // Fallback safe-guard; should not occur
            this.resultsTitle.textContent = 'Extracted Data:';
            this.displaySingleResult(data.extracted);
        }

        // Display parsed fields
        this.displayParsedFields(data.parsed_fields);
        
        // Display confidence scores
    this.displayConfidenceScores(data.confidence, isBulkExtraction, data.field_confidence);
        
        // Display record ID
        this.recordId.textContent = data.record_id || 'N/A';

        // Show results section
        this.results.style.display = 'block';
    }
    
    displayItemsResults(extractedArray, parsedFields) {
        if (!extractedArray || extractedArray.length === 0) {
            this.extractedData.innerHTML = '<div style="color: #6c757d; font-style: italic;">No items found</div>';
            return;
        }
        
        extractedArray.forEach((item, index) => {
            const itemContainer = document.createElement('div');
            itemContainer.className = 'items-item';
            
            // Item header
            const itemHeader = document.createElement('div');
            itemHeader.className = 'items-item-header';
            itemHeader.textContent = `Item ${index + 1}`;
            itemContainer.appendChild(itemHeader);
            
            // Item data
            const itemData = document.createElement('div');
            itemData.className = 'items-item-data';
            
            if (item && Object.keys(item).length > 0) {
                Object.entries(item).forEach(([field, value]) => {
                    const fieldItem = document.createElement('div');
                    fieldItem.className = 'data-item';
                    
                    const label = document.createElement('div');
                    label.className = 'data-label';
                    label.textContent = field + ':';
                    
                    const valueDiv = document.createElement('div');
                    valueDiv.className = 'data-value';
                    valueDiv.textContent = value || '(not found)';
                    
                    fieldItem.appendChild(label);
                    fieldItem.appendChild(valueDiv);
                    itemData.appendChild(fieldItem);
                });
            } else {
                itemData.innerHTML = '<div style="color: #6c757d; font-style: italic;">No data found for this item</div>';
            }
            
            itemContainer.appendChild(itemData);
            this.extractedData.appendChild(itemContainer);
        });
    }
    
    displaySingleResult(extracted) {
        if (extracted && Object.keys(extracted).length > 0) {
            Object.entries(extracted).forEach(([field, value]) => {
                const item = document.createElement('div');
                item.className = 'data-item';
                
                const label = document.createElement('div');
                label.className = 'data-label';
                label.textContent = field + ':';
                
                const valueDiv = document.createElement('div');
                valueDiv.className = 'data-value';
                valueDiv.textContent = value || '(not found)';
                
                item.appendChild(label);
                item.appendChild(valueDiv);
                this.extractedData.appendChild(item);
            });
        } else {
            this.extractedData.innerHTML = '<div style="color: #6c757d; font-style: italic;">No data extracted</div>';
        }
    }
    
    displayParsedFields(parsedFields) {
        this.parsedFields.innerHTML = '';
        if (parsedFields && parsedFields.length > 0) {
            parsedFields.forEach(field => {
                const tag = document.createElement('span');
                tag.className = 'field-tag';
                tag.textContent = field;
                this.parsedFields.appendChild(tag);
            });
        }
    }
    
    displayConfidenceScores(confidence, isBulkExtraction, fieldConfidence) {
        this.confidenceScores.innerHTML = '';
        // Overall numeric confidence is always provided
        if (typeof confidence === 'number') {
            const confidenceDiv = document.createElement('div');
            confidenceDiv.className = 'confidence-overall';
            confidenceDiv.textContent = `${Math.round(confidence * 100)}% overall`;
            this.confidenceScores.appendChild(confidenceDiv);
        }

        // Optional field-level confidence
        const perField = fieldConfidence && typeof fieldConfidence === 'object' ? fieldConfidence : null;
        if (perField) {
            Object.entries(perField).forEach(([field, conf]) => {
                this.createConfidenceBar(field, conf);
            });
        }
    }
    
    createConfidenceBar(field, confidence) {
        const item = document.createElement('div');
        item.className = 'confidence-item';
        
        const label = document.createElement('span');
        label.textContent = field;
        
        const barContainer = document.createElement('div');
        barContainer.className = 'confidence-bar';
        
        const bar = document.createElement('div');
        bar.className = 'confidence-fill';
        bar.style.width = `${confidence * 100}%`;
        
        barContainer.appendChild(bar);
        item.appendChild(label);
        item.appendChild(barContainer);
        
        // Add percentage text
        const percentage = document.createElement('span');
        percentage.textContent = `${Math.round(confidence * 100)}%`;
        percentage.style.fontSize = '11px';
        percentage.style.marginLeft = '8px';
        item.appendChild(percentage);
        
        this.confidenceScores.appendChild(item);
    }

    setLoading(loading) {
        this.sendButton.disabled = loading;
        this.instructionInput.disabled = loading;
        
        if (loading) {
            this.btnText.style.display = 'none';
            this.btnLoading.style.display = 'flex';
        } else {
            this.btnText.style.display = 'inline';
            this.btnLoading.style.display = 'none';
        }
    }

    showStatus(message, type = 'info') {
        this.statusMessage.textContent = message;
        this.statusMessage.className = `status-message ${type}`;
        this.statusMessage.style.display = 'block';
        
        // Auto-hide success messages after 3 seconds
            if (type === 'success') {
            setTimeout(() => {
                if (this.statusMessage.classList.contains('success')) {
                    this.statusMessage.style.display = 'none';
                }
            }, 3000);
        }
    }

    hideResults() {
        this.results.style.display = 'none';
    }
}

// This function will be injected into the page
function capturePageContent() {
    return {
        url: window.location.href,
        html: document.documentElement.outerHTML,
        title: document.title
    };
}

// Initialize the popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    try {
        new ExtensionPopup();
    } catch (error) {
        console.error('Failed to initialize extension popup:', error);
        // Show error in the UI if possible
        const container = document.querySelector('.container');
        if (container) {
            container.innerHTML = `
                <div style="padding: 20px; color: red;">
                    <h3>Extension Error</h3>
                    <p>Failed to initialize: ${error.message}</p>
                    <p>Please check the browser console for details.</p>
                </div>
            `;
        }
    }
});