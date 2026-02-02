import { MongoClient, Db, Collection, Document } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/patient_reminders';

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectToDatabase(): Promise<Db> {
  if (db) {
    return db;
  }

  client = new MongoClient(MONGODB_URI);
  await client.connect();
  db = client.db();

  console.log('Connected to MongoDB');

  // Create indexes for better performance
  await createIndexes(db);

  return db;
}

async function createIndexes(database: Db): Promise<void> {
  // Patients indexes
  const patients = database.collection('patients');
  await patients.createIndex({ name_display: 1 });
  await patients.createIndex({ email: 1 });
  await patients.createIndex({ is_active: 1 });

  // Calendar sessions indexes
  const sessions = database.collection('calendar_sessions');
  await sessions.createIndex({ google_event_id: 1 }, { unique: true });
  await sessions.createIndex({ patient_id: 1 });
  await sessions.createIndex({ start_at: 1 });
  await sessions.createIndex({ status: 1 });

  // Notifications indexes
  const notifications = database.collection('notifications');
  await notifications.createIndex({ session_id: 1, type: 1, channel: 1 }, { unique: true });
  await notifications.createIndex({ status: 1, scheduled_for: 1 });
  await notifications.createIndex({ patient_id: 1 });
}

export async function getDb(): Promise<Db> {
  if (!db) {
    return connectToDatabase();
  }
  return db;
}

export async function getCollection<T extends Document>(name: string): Promise<Collection<T>> {
  const database = await getDb();
  return database.collection<T>(name);
}

export async function closeConnection(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}
