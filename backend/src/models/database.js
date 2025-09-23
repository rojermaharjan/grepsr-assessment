const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const logger = require('../services/logger');

class Database {
  constructor() {
    this.db = null;
    this.dbPath = process.env.DB_PATH || path.join(__dirname, '../../database.sqlite');
  }

  async initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          logger.error('Database connection failed', { error: err.message });
          reject(err);
          return;
        }
        
        logger.info('Connected to SQLite database', { path: this.dbPath });
        this.createTables().then(resolve).catch(reject);
      });
    });
  }

  async createTables() {
    const createExtractionRecordsTable = `
      CREATE TABLE IF NOT EXISTS extraction_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        record_id TEXT UNIQUE NOT NULL,
        url TEXT NOT NULL,
        instruction TEXT NOT NULL,
        parsed_fields TEXT NOT NULL, -- JSON array of field names
        extracted TEXT NOT NULL,     -- JSON object of field:value pairs
        confidence TEXT NOT NULL,    -- JSON object of field:confidence pairs
        html_length INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        request_id TEXT
      )
    `;

    return new Promise((resolve, reject) => {
      this.db.run(createExtractionRecordsTable, (err) => {
        if (err) {
          logger.error('Failed to create tables', { error: err.message });
          reject(err);
          return;
        }
        logger.info('Database tables created successfully');
        resolve();
      });
    });
  }

  async insertExtractionRecord(recordData) {
    const {
      recordId,
      url,
      instruction,
      parsedFields,
      extracted,
      confidence,
      htmlLength,
      requestId
    } = recordData;

    const query = `
      INSERT INTO extraction_records 
      (record_id, url, instruction, parsed_fields, extracted, confidence, html_length, request_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    return new Promise((resolve, reject) => {
      this.db.run(
        query,
        [
          recordId,
          url,
          instruction,
          JSON.stringify(parsedFields),
          JSON.stringify(extracted),
          JSON.stringify(confidence),
          htmlLength,
          requestId
        ],
        function(err) {
          if (err) {
            logger.error('Failed to insert extraction record', { 
              error: err.message,
              recordId,
              requestId 
            });
            reject(err);
            return;
          }
          
          logger.info('Extraction record inserted', { 
            recordId,
            requestId,
            rowId: this.lastID 
          });
          resolve(this.lastID);
        }
      );
    });
  }

  async getExtractionRecord(recordId) {
    const query = 'SELECT * FROM extraction_records WHERE record_id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.get(query, [recordId], (err, row) => {
        if (err) {
          logger.error('Failed to get extraction record', { 
            error: err.message,
            recordId 
          });
          reject(err);
          return;
        }
        
        if (row) {
          // Parse JSON fields
          row.parsed_fields = JSON.parse(row.parsed_fields);
          row.extracted = JSON.parse(row.extracted);
          row.confidence = JSON.parse(row.confidence);
        }
        
        resolve(row);
      });
    });
  }

  async getAllExtractionRecords(limit = 100, offset = 0) {
    const query = `
      SELECT * FROM extraction_records 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(query, [limit, offset], (err, rows) => {
        if (err) {
          logger.error('Failed to get extraction records', { error: err.message });
          reject(err);
          return;
        }
        
        // Parse JSON fields for each row
        const records = rows.map(row => ({
          ...row,
          parsed_fields: JSON.parse(row.parsed_fields),
          extracted: JSON.parse(row.extracted),
          confidence: JSON.parse(row.confidence)
        }));
        
        resolve(records);
      });
    });
  }

  close() {
    if (this.db) {
      this.db.close((err) => {
        if (err) {
          logger.error('Error closing database', { error: err.message });
        } else {
          logger.info('Database connection closed');
        }
      });
    }
  }
}

module.exports = new Database();