import { ObjectId } from 'mongodb';
import { getDb } from '../db/config.js';

interface CalendarSession {
  _id: ObjectId;
  google_event_id: string;
  summary: string | null;
  patient_id: string | null;
  start_at: Date;
  end_at: Date;
  status: 'scheduled' | 'canceled';
}

interface Notification {
  _id?: ObjectId;
  session_id: string;
  patient_id: string;
  type: 'reminder_24h' | 'reminder_2h';
  channel: 'email';
  scheduled_for: Date;
  sent_at: Date | null;
  status: 'pending' | 'sent' | 'failed';
  error_text: string | null;
  retry_count: number;
}

interface SchedulerResult {
  success: boolean;
  notificationsCreated: number;
  error?: string;
}

function calculateReminderTime(startAt: Date, type: 'reminder_24h' | 'reminder_2h'): Date {
  const reminderTime = new Date(startAt);
  if (type === 'reminder_24h') {
    reminderTime.setHours(reminderTime.getHours() - 24);
  } else {
    reminderTime.setHours(reminderTime.getHours() - 2);
  }
  return reminderTime;
}

async function createNotificationIfNotExists(
  sessionId: string,
  patientId: string,
  type: 'reminder_24h' | 'reminder_2h',
  scheduledFor: Date
): Promise<boolean> {
  const now = new Date();

  if (scheduledFor <= now) {
    return false;
  }

  const db = await getDb();
  const notifications = db.collection<Notification>('notifications');

  try {
    // Try to insert, will fail if duplicate exists due to unique index
    await notifications.insertOne({
      session_id: sessionId,
      patient_id: patientId,
      type,
      channel: 'email',
      scheduled_for: scheduledFor,
      sent_at: null,
      status: 'pending',
      error_text: null,
      retry_count: 0,
    });
    return true;
  } catch (error: unknown) {
    // Duplicate key error means notification already exists
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      return false;
    }
    console.error(`Error creating notification for session ${sessionId}, type ${type}:`, error);
    return false;
  }
}

async function getSessionsNeedingReminders(): Promise<CalendarSession[]> {
  const db = await getDb();
  const sessions = db.collection('calendar_sessions');

  const now = new Date();
  const result = await sessions.find({
    status: 'scheduled',
    start_at: { $gt: now },
    patient_id: { $exists: true, $ne: null },
  }).sort({ start_at: 1 }).toArray();

  return result as unknown as CalendarSession[];
}

export async function scheduleReminders(): Promise<SchedulerResult> {
  try {
    const sessions = await getSessionsNeedingReminders();
    let notificationsCreated = 0;

    for (const session of sessions) {
      const patientId = session.patient_id;
      if (!patientId) continue; // Skip sessions without patient

      const startAt = new Date(session.start_at);
      const sessionId = session._id.toString();

      const t1 = calculateReminderTime(startAt, 'reminder_24h');
      const t2 = calculateReminderTime(startAt, 'reminder_2h');

      const created24h = await createNotificationIfNotExists(
        sessionId,
        patientId,
        'reminder_24h',
        t1
      );
      if (created24h) {
        notificationsCreated++;
      }

      const created2h = await createNotificationIfNotExists(
        sessionId,
        patientId,
        'reminder_2h',
        t2
      );
      if (created2h) {
        notificationsCreated++;
      }
    }

    return {
      success: true,
      notificationsCreated,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error during reminder scheduling';
    return {
      success: false,
      notificationsCreated: 0,
      error: message,
    };
  }
}
