import { query } from '../db/config.js';

const TIMEZONE = 'Asia/Jerusalem';

interface CalendarSession {
  id: string;
  google_event_id: string;
  summary: string | null;
  patient_id: string;
  start_at: Date;
  end_at: Date;
  status: 'scheduled' | 'canceled';
}

interface Notification {
  id: string;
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

/**
 * Calculates the scheduled time for a reminder.
 * T1 = start_at - 24 hours
 * T2 = start_at - 2 hours
 */
function calculateReminderTime(startAt: Date, type: 'reminder_24h' | 'reminder_2h'): Date {
  const reminderTime = new Date(startAt);
  if (type === 'reminder_24h') {
    reminderTime.setHours(reminderTime.getHours() - 24);
  } else {
    reminderTime.setHours(reminderTime.getHours() - 2);
  }
  return reminderTime;
}

/**
 * Creates a notification record if it doesn't already exist.
 * Uses unique constraint on (session_id, type, channel) to prevent duplicates.
 * Only creates notifications where scheduled_for > now.
 * Returns true if notification was created, false if skipped (already exists or in past).
 */
async function createNotificationIfNotExists(
  sessionId: string,
  patientId: string,
  type: 'reminder_24h' | 'reminder_2h',
  scheduledFor: Date
): Promise<boolean> {
  const now = new Date();

  // Only create notifications where scheduled_for > now
  if (scheduledFor <= now) {
    return false;
  }

  try {
    const result = await query<Notification>(
      `INSERT INTO notifications (session_id, patient_id, type, channel, scheduled_for, status)
       VALUES ($1, $2, $3, 'email', $4, 'pending')
       ON CONFLICT (session_id, type, channel) DO NOTHING
       RETURNING *`,
      [sessionId, patientId, type, scheduledFor]
    );

    // If result has a row, the notification was created
    return result.length > 0;
  } catch (error) {
    // Log error but don't throw - we want to continue processing other notifications
    console.error(`Error creating notification for session ${sessionId}, type ${type}:`, error);
    return false;
  }
}

/**
 * Queries sessions that need reminders scheduled.
 * Criteria:
 * - status = 'scheduled'
 * - start_at > now (future sessions)
 * - patient_id IS NOT NULL (matched to a patient)
 */
async function getSessionsNeedingReminders(): Promise<CalendarSession[]> {
  const sessions = await query<CalendarSession>(
    `SELECT id, google_event_id, summary, patient_id, start_at, end_at, status
     FROM calendar_sessions
     WHERE status = 'scheduled'
       AND start_at > NOW()
       AND patient_id IS NOT NULL
     ORDER BY start_at ASC`
  );

  return sessions;
}

/**
 * Scheduler Service for Reminders
 * Creates reminder notification records for upcoming sessions.
 * For each session, calculates T1 (24h before) and T2 (2h before).
 * Uses unique constraint to prevent duplicate notifications.
 * Can be triggered manually or by scheduler.
 */
export async function scheduleReminders(): Promise<SchedulerResult> {
  try {
    const sessions = await getSessionsNeedingReminders();
    let notificationsCreated = 0;

    for (const session of sessions) {
      const startAt = new Date(session.start_at);
      const patientId = session.patient_id;

      // Calculate reminder times
      const t1 = calculateReminderTime(startAt, 'reminder_24h');
      const t2 = calculateReminderTime(startAt, 'reminder_2h');

      // Create 24h reminder notification
      const created24h = await createNotificationIfNotExists(
        session.id,
        patientId,
        'reminder_24h',
        t1
      );
      if (created24h) {
        notificationsCreated++;
      }

      // Create 2h reminder notification
      const created2h = await createNotificationIfNotExists(
        session.id,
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
