/**
 * Database Migration Runner
 * Runs the security tables migration
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function runMigration() {
  let connection;
  
  try {
    console.log('🔧 Connecting to database...');
    
    // Create connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'attendbox_db',
      multipleStatements: true
    });

    console.log('✅ Connected to database');

    // Read migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'ADD_SECURITY_TABLES.sql');
    console.log('📄 Reading migration file:', migrationPath);
    
    const sql = fs.readFileSync(migrationPath, 'utf8');

    console.log('🚀 Running migration...');
    
    // Execute migration
    await connection.query(sql);

    console.log('✅ Migration completed successfully!');
    console.log('');
    console.log('📊 Tables created:');
    console.log('  - sessions');
    console.log('  - otp_codes');
    console.log('  - security_logs');
    console.log('');
    console.log('🔐 IoT Security database schema is ready!');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Database connection closed');
    }
  }
}

// Run migration
runMigration();
