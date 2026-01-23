import { google } from 'googleapis';
import { query } from '../db/config.js';
import { getAuthenticatedClient } from './googleAuth.js';

const TIMEZONE = 'Asia/Jerusalem';
const MAX_RETRIES = 3;

interface NotificationWithPatient {
  id: string;
  session_id: string;
  patient_id: string;
  type: 'reminder_24h' | 'reminder_2h';
  scheduled_for: Date;
  retry_count: number;
  patient_email: string;
  patient_name: string;
  session_start_at: Date;
}

interface EmailWorkerResult {
  success: boolean;
  emailsSent: number;
  emailsFailed: number;
  error?: string;
}

/**
 * Formats a date to HH:MM in Asia/Jerusalem timezone.
 */
function formatTimeInTimezone(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TIMEZONE,
  }).format(date);
}

/**
 * Creates email body based on notification type.
 * 24h: "Reminder: You have a session tomorrow at HH:MM"
 * 2h: "Reminder: You have a session in 2 hours at HH:MM"
 */
function createEmailBody(type: 'reminder_24h' | 'reminder_2h', sessionStartAt: Date): string {
  const timeStr = formatTimeInTimezone(sessionStartAt);

  if (type === 'reminder_24h') {
    return `Reminder: You have a session tomorrow at ${timeStr}`;
  } else {
    return `Reminder: You have a session in 2 hours at ${timeStr}`;
  }
}

/**
 * Encodes email message to base64 URL-safe format for Gmail API.
 */
function createEncodedEmail(to: string, subject: string, body: string): string {
  const emailLines = [
    `To: ${to}`,
    'Content-Type: text/plain; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: ${subject}`,
    '',
    body,
  ];

  const email = emailLines.join('\r\n');
  // Convert to base64 URL-safe format
  const base64Email = Buffer.from(email).toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return base64Email;
}

/**
 * Queries pending notifications that are due to be sent.
 * Criteria:
 * - status = 'pending'
 * - scheduled_for <= now
 * - retry_count < MAX_RETRIES
 * Joins with patients table to get email address.
 * Joins with calendar_sessions to get session start time.
 */
async function getPendingNotifications(): Promise<NotificationWithPatient[]> {
  const notifications = await query<NotificationWithPatient>(
    `SELECT
       n.id,
       n.session_id,
       n.patient_id,
       n.type,
       n.scheduled_for,
       n.retry_count,
       p.email as patient_email,
       p.name_display as patient_name,
       cs.start_at as session_start_at
     FROM notifications n
     JOIN patients p ON n.patient_id = p.id
     JOIN calendar_sessions cs ON n.session_id = cs.id
     WHERE n.status = 'pending'
       AND n.scheduled_for <= NOW()
       AND n.retry_count < $1
     ORDER BY n.scheduled_for ASC`,
    [MAX_RETRIES]
  );

  return notifications;
}

/**
 * Updates notification status after successful send.
 */
async function markNotificationSent(notificationId: string): Promise<void> {
  await query(
    `UPDATE notifications
     SET status = 'sent', sent_at = NOW()
     WHERE id = $1`,
    [notificationId]
  );
}

/**
 * Updates notification after failed send.
 * Increments retry_count and stores error message.
 */
async function markNotificationFailed(
  notificationId: string,
  errorText: string
): Promise<void> {
  await query(
    `UPDATE notifications
     SET retry_count = retry_count + 1, error_text = $1
     WHERE id = $2`,
    [errorText, notificationId]
  );
}

/**
 * Sends a single email via Gmail API.
 */
async function sendEmail(
  gmail: ReturnType<typeof google.gmail>,
  to: string,
  subject: string,
  body: string
): Promise<void> {
  const encodedMessage = createEncodedEmail(to, subject, body);

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedMessage,
    },
  });
}

/**
 * Email Worker Service
 * Queries pending notifications that are due, sends emails via Gmail API,
 * and updates notification status accordingly.
 * Can be triggered manually or by scheduler.
 */
export async function sendPendingEmails(): Promise<EmailWorkerResult> {
  const oauth2Client = await getAuthenticatedClient();

  if (!oauth2Client) {
    return {
      success: false,
      emailsSent: 0,
      emailsFailed: 0,
      error: 'No authenticated Gmail client available. Please authenticate first.',
    };
  }

  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

  let emailsSent = 0;
  let emailsFailed = 0;

  try {
    const notifications = await getPendingNotifications();

    for (const notification of notifications) {
      const subject = 'Session Reminder';
      const body = createEmailBody(notification.type, new Date(notification.session_start_at));

      try {
        await sendEmail(gmail, notification.patient_email, subject, body);
        await markNotificationSent(notification.id);
        emailsSent++;
      } catch (error) {
        const errorText = error instanceof Error ? error.message : 'Unknown error';
        await markNotificationFailed(notification.id, errorText);
        emailsFailed++;
      }
    }

    return {
      success: true,
      emailsSent,
      emailsFailed,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error during email sending';
    return {
      success: false,
      emailsSent,
      emailsFailed,
      error: message,
    };
  }
}
