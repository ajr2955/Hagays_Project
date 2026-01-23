import { google, calendar_v3 } from 'googleapis';
import { query } from '../db/config.js';
import { getAuthenticatedClient } from './googleAuth.js';
import { extractPatientName } from '../utils/eventTitleParser.js';
import { matchPatientByName } from '../utils/patientMatcher.js';

const TIMEZONE = 'Asia/Jerusalem';
const SYNC_WINDOW_DAYS = 14;

interface CalendarSession {
  id: string;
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

/**
 * Calculates the time range for calendar sync.
 * Fetches events from now until SYNC_WINDOW_DAYS in the future.
 */
function getSyncTimeRange(): { timeMin: string; timeMax: string } {
  const now = new Date();
  const futureDate = new Date(now);
  futureDate.setDate(futureDate.getDate() + SYNC_WINDOW_DAYS);

  return {
    timeMin: now.toISOString(),
    timeMax: futureDate.toISOString(),
  };
}

/**
 * Determines if a Google Calendar event is canceled.
 * Events are canceled if their status is 'cancelled'.
 */
function isEventCanceled(event: calendar_v3.Schema$Event): boolean {
  return event.status === 'cancelled';
}

/**
 * Upserts a calendar session into the database.
 * Uses ON CONFLICT to update existing records by google_event_id.
 */
async function upsertSession(
  googleEventId: string,
  summary: string | null,
  patientId: string | null,
  startAt: Date,
  endAt: Date,
  status: 'scheduled' | 'canceled'
): Promise<CalendarSession> {
  const result = await query<CalendarSession>(
    `INSERT INTO calendar_sessions (google_event_id, summary, patient_id, start_at, end_at, status, last_seen_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (google_event_id) DO UPDATE SET
       summary = $2,
       patient_id = $3,
       start_at = $4,
       end_at = $5,
       status = $6,
       last_seen_at = NOW()
     RETURNING *`,
    [googleEventId, summary, patientId, startAt, endAt, status]
  );

  return result[0];
}

/**
 * Processes a single Google Calendar event.
 * Extracts patient name, matches to patient, and upserts the session.
 */
async function processEvent(event: calendar_v3.Schema$Event): Promise<void> {
  const googleEventId = event.id;
  if (!googleEventId) {
    return; // Skip events without ID
  }

  const summary = event.summary || null;
  const status = isEventCanceled(event) ? 'canceled' : 'scheduled';

  // Parse start and end times
  // Events can have dateTime (specific time) or date (all-day events)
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
    return; // Skip events without valid times
  }

  // Extract patient name from summary and match to patient
  let patientId: string | null = null;
  if (summary && status === 'scheduled') {
    const extractedName = extractPatientName(summary);
    if (extractedName) {
      patientId = await matchPatientByName(extractedName);
    }
  }

  await upsertSession(googleEventId, summary, patientId, startAt, endAt, status);
}

/**
 * Calendar Sync Service
 * Fetches events from Google Calendar API for the next 14 days,
 * extracts patient names, matches to patients, and upserts sessions.
 * Can be triggered manually or by scheduler.
 */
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
    // Fetch all events using pagination
    do {
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin,
        timeMax,
        timeZone: TIMEZONE,
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250, // Max allowed per request
        pageToken,
        showDeleted: true, // Include canceled events to update their status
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
