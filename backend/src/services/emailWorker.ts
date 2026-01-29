import { google } from 'googleapis';
import { ObjectId } from 'mongodb';
import { getDb } from '../db/config.js';
import { getAuthenticatedClient } from './googleAuth.js';

const TIMEZONE = 'Asia/Jerusalem';
const MAX_RETRIES = 3;
const ADMIN_EMAIL = 'ajr2955@gmail.com';

interface NotificationWithDetails {
  _id: ObjectId;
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

function formatTimeInTimezone(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TIMEZONE,
  }).format(date);
}

function createEmailBody(type: 'reminder_24h' | 'reminder_2h', sessionStartAt: Date): string {
  const timeStr = formatTimeInTimezone(sessionStartAt);

  if (type === 'reminder_24h') {
    return `Reminder: You have a session tomorrow at ${timeStr}`;
  } else {
    return `Reminder: You have a session in 2 hours at ${timeStr}`;
  }
}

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
  const base64Email = Buffer.from(email).toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return base64Email;
}

async function getPendingNotifications(): Promise<NotificationWithDetails[]> {
  const db = await getDb();

  // Get pending notifications
  const notifications = db.collection('notifications');
  const pendingNotifs = await notifications.find({
    status: 'pending',
    scheduled_for: { $lte: new Date() },
    retry_count: { $lt: MAX_RETRIES },
  }).toArray();

  if (pendingNotifs.length === 0) {
    return [];
  }

  // Get patient and session details
  const patients = db.collection('patients');
  const sessions = db.collection('calendar_sessions');

  const result: NotificationWithDetails[] = [];

  for (const notif of pendingNotifs) {
    const patient = await patients.findOne({ _id: new ObjectId(notif.patient_id) });
    const session = await sessions.findOne({ _id: new ObjectId(notif.session_id) });

    if (patient && session) {
      result.push({
        _id: notif._id,
        session_id: notif.session_id,
        patient_id: notif.patient_id,
        type: notif.type,
        scheduled_for: notif.scheduled_for,
        retry_count: notif.retry_count,
        patient_email: patient.email,
        patient_name: patient.name_display,
        session_start_at: session.start_at,
      });
    }
  }

  return result;
}

async function markNotificationSent(notificationId: ObjectId): Promise<void> {
  const db = await getDb();
  const notifications = db.collection('notifications');

  await notifications.updateOne(
    { _id: notificationId },
    { $set: { status: 'sent', sent_at: new Date() } }
  );
}

async function markNotificationFailed(
  notificationId: ObjectId,
  errorText: string
): Promise<number> {
  const db = await getDb();
  const notifications = db.collection('notifications');

  const result = await notifications.findOneAndUpdate(
    { _id: notificationId },
    { $inc: { retry_count: 1 }, $set: { error_text: errorText } },
    { returnDocument: 'after' }
  );

  return result?.retry_count ?? MAX_RETRIES;
}

async function markNotificationPermanentlyFailed(notificationId: ObjectId): Promise<void> {
  const db = await getDb();
  const notifications = db.collection('notifications');

  await notifications.updateOne(
    { _id: notificationId },
    { $set: { status: 'failed' } }
  );
}

function formatDateTimeInTimezone(date: Date): string {
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TIMEZONE,
  }).format(date);

  const timeStr = formatTimeInTimezone(date);

  return `${dateStr} at ${timeStr}`;
}

async function sendFailureAlertEmail(
  gmail: ReturnType<typeof google.gmail>,
  patientName: string,
  sessionStartAt: Date,
  errorText: string
): Promise<boolean> {
  const subject = `Reminder Failed: ${patientName}`;
  const dateTimeStr = formatDateTimeInTimezone(sessionStartAt);
  const body = `Failed to send reminder for session on ${dateTimeStr}.
Patient: ${patientName}
Error: ${errorText}`;

  try {
    await sendEmail(gmail, ADMIN_EMAIL, subject, body);
    return true;
  } catch (error) {
    console.error(
      'Failed to send failure alert email:',
      error instanceof Error ? error.message : error
    );
    return false;
  }
}

export async function sendEmail(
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
        await markNotificationSent(notification._id);
        emailsSent++;
      } catch (error) {
        const errorText = error instanceof Error ? error.message : 'Unknown error';
        const newRetryCount = await markNotificationFailed(notification._id, errorText);
        emailsFailed++;

        if (newRetryCount >= MAX_RETRIES) {
          await markNotificationPermanentlyFailed(notification._id);
          await sendFailureAlertEmail(
            gmail,
            notification.patient_name,
            new Date(notification.session_start_at),
            errorText
          );
        }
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
