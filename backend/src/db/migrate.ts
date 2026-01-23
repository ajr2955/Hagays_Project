import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'patient_reminders',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

interface Migration {
  up: (pool: Pool) => Promise<void>;
  down: (pool: Pool) => Promise<void>;
}

async function runMigrations(): Promise<void> {
  console.log('Starting migrations...');

  // Ensure migrations table exists
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Get list of applied migrations
  const result = await pool.query<{ name: string }>('SELECT name FROM migrations');
  const appliedMigrations = new Set(result.rows.map(row => row.name));

  // Import and run migrations
  const migrationFiles = ['001_initial_schema', '002_google_tokens'];

  for (const migrationName of migrationFiles) {
    if (appliedMigrations.has(migrationName)) {
      console.log(`Skipping ${migrationName} (already applied)`);
      continue;
    }

    console.log(`Running migration: ${migrationName}`);

    try {
      const migration: Migration = await import(`../../../migrations/${migrationName}.js`);
      await migration.up(pool);

      await pool.query('INSERT INTO migrations (name) VALUES ($1)', [migrationName]);
      console.log(`Migration ${migrationName} applied successfully`);
    } catch (error) {
      console.error(`Migration ${migrationName} failed:`, error);
      throw error;
    }
  }

  console.log('All migrations completed');
  await pool.end();
}

runMigrations().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
