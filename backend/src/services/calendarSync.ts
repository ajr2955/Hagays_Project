import { google, calendar_v3 } from 'googleapis';
import { ObjectId } from 'mongodb';
import { getDb } from '../db/config.js';
import { getAuthenticatedClient } from './googleAuth.js';
import { extractPatientName } from '../utils/eventTitleParser.js';
import { matchPatientByName } from '../utils/patientMatcher.js';

const TIMEZONE = 'Asia/Jerusalem';
const SYNC_WINDOW_DAYS = 14;

interface CalendarSession {
  _id?: ObjectId;
  google_event_id: string;
  summary: string | null;
  patient_id: string | null;
  start_at: Date;
  end_at: Date;
  status: 'scheduled' | 'canceled';
  last_seen_at: Date;
}

interface SyncResult {
  success: boolean;
  sessionsProcessed: number;
  error?: string;
}

function getSyncTimeRange(): { timeMin: string; timeMax: string } {
  const now = new Date();
  const futureDate = new Date(now);
  futureDate.setDate(futureDate.getDate() + SYNC_WINDOW_DAYS);

  return {
    timeMin: now.toISOString(),
    timeMax: futureDate.toISOString(),
  };
}

function isEventCanceled(event: calendar_v3.Schema$Event): boolean {
  return event.status === 'cancelled';
}

async function upsertSession(
  googleEventId: string,
  summary: string | null,
  patientId: string | null,
  startAt: Date,
  endAt: Date,
  status: 'scheduled' | 'canceled'
): Promise<void> {
  const db = await getDb();
  const sessions = db.collection<CalendarSession>('calendar_sessions');

  await sessions.updateOne(
    { google_event_id: googleEventId },
    {
      $set: {
        summary,
        patient_id: patientId,
        start_at: startAt,
        end_at: endAt,
        status,
        last_seen_at: new Date(),
      },
      $setOnInsert: {
        google_event_id: googleEventId,
      },
    },
    { upsert: true }
  );
}

async function processEvent(event: calendar_v3.Schema$Event): Promise<void> {
  const googleEventId = event.id;
  if (!googleEventId) {
    return;
  }

  const summary = event.summary || null;
  const status = isEventCanceled(event) ? 'canceled' : 'scheduled';

  const startAt = event.start?.dateTime
    ? new Date(event.start.dateTime)
    : event.start?.date
      ? new Date(event.start.date)
      : null;

  const endAt = event.end?.dateTime
    ? new Date(event.end.dateTime)
    : event.end?.date
      ? new Date(event.end.date)
      : null;

  if (!startAt || !endAt) {
    return;
  }

  let patientId: string | null = null;
  if (summary && status === 'scheduled') {
    const extractedName = extractPatientName(summary);
    if (extractedName) {
      patientId = await matchPatientByName(extractedName);
    }
  }

  await upsertSession(googleEventId, summary, patientId, startAt, endAt, status);
}

export async function syncCalendar(): Promise<SyncResult> {
  const oauth2Client = await getAuthenticatedClient();

  if (!oauth2Client) {
    return {
      success: false,
      sessionsProcessed: 0,
      error: 'No authenticated Google client available. Please authenticate first.',
    };
  }

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  const { timeMin, timeMax } = getSyncTimeRange();

  let sessionsProcessed = 0;
  let pageToken: string | undefined;

  try {
    do {
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin,
        timeMax,
        timeZone: TIMEZONE,
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250,
        pageToken,
        showDeleted: true,
      });

      const events = response.data.items || [];

      for (const event of events) {
        await processEvent(event);
        sessionsProcessed++;
      }

      pageToken = response.data.nextPageToken || undefined;
    } while (pageToken);

    return {
      success: true,
      sessionsProcessed,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error during calendar sync';
    return {
      success: false,
      sessionsProcessed,
      error: message,
    };
  }
}
