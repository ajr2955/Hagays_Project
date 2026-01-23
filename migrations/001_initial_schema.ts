import { Pool } from 'pg';

export async function up(pool: Pool): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Create ENUM types
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE session_status AS ENUM ('scheduled', 'canceled');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE notification_type AS ENUM ('reminder_24h', 'reminder_2h');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE notification_channel AS ENUM ('email');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'failed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Create patients table (US-001)
    await client.query(`
      CREATE TABLE IF NOT EXISTS patients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name_display VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        email VARCHAR(255) NOT NULL,
        hourly_rate DECIMAL(10, 2),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create calendar_sessions table (US-001)
    await client.query(`
      CREATE TABLE IF NOT EXISTS calendar_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        google_event_id VARCHAR(255) UNIQUE NOT NULL,
        summary VARCHAR(500),
        patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
        start_at TIMESTAMP WITH TIME ZONE,
        end_at TIMESTAMP WITH TIME ZONE,
        status session_status DEFAULT 'scheduled',
        last_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create notifications table (US-001)
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        session_id UUID REFERENCES calendar_sessions(id) ON DELETE CASCADE,
        patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
        type notification_type NOT NULL,
        channel notification_channel NOT NULL,
        scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
        sent_at TIMESTAMP,
        status notification_status DEFAULT 'pending',
        error_text TEXT,
        retry_count INTEGER DEFAULT 0,
        CONSTRAINT unique_notification UNIQUE (session_id, type, channel)
      );
    `);

    // Create migrations tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function down(pool: Pool): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query('DROP TABLE IF EXISTS notifications CASCADE');
    await client.query('DROP TABLE IF EXISTS calendar_sessions CASCADE');
    await client.query('DROP TABLE IF EXISTS patients CASCADE');
    await client.query('DROP TABLE IF EXISTS migrations CASCADE');

    await client.query('DROP TYPE IF EXISTS notification_status');
    await client.query('DROP TYPE IF EXISTS notification_channel');
    await client.query('DROP TYPE IF EXISTS notification_type');
    await client.query('DROP TYPE IF EXISTS session_status');

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
