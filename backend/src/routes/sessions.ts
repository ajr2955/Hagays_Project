import { Router, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db/config.js';

const router = Router();

/**
 * Get the UTC Date for midnight (00:00) in a given timezone on a given date string (YYYY-MM-DD).
 */
function getStartOfDayInTimezone(dateStr: string, timeZone: string): Date {
  // Start with a rough estimate: parse as UTC noon to avoid date boundary issues
  const [y, m, d] = dateStr.split('-').map(Number);
  const rough = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  // Get the local date parts in the target timezone
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(rough);
  const localHour = parseInt(parts.find(p => p.type === 'hour')!.value);
  const localMinute = parseInt(parts.find(p => p.type === 'minute')!.value);

  // The offset from UTC is: localTime - UTCtime
  // rough is at 12:00 UTC. Local time is localHour:localMinute.
  // offset in ms = (localHour * 60 + localMinute - 12 * 60) * 60000
  const offsetMs = (localHour * 60 + localMinute - 12 * 60) * 60000;

  // Midnight local = Date.UTC(y, m-1, d) - offsetMs
  return new Date(Date.UTC(y, m - 1, d) - offsetMs);
}

// GET /api/sessions/unmatched - Get sessions without matched patients
router.get('/unmatched', async (_req: Request, res: Response) => {
  try {
    const db = await getDb();
    const sessions = db.collection('calendar_sessions');

    const result = await sessions.find({
      patient_id: null,
      status: 'scheduled',
      start_at: { $gt: new Date() },
    }).sort({ start_at: 1 }).toArray();

    const formatted = result.map(s => ({
      id: s._id.toString(),
      summary: s.summary,
      start_at: s.start_at,
      end_at: s.end_at,
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch unmatched sessions' });
  }
});

// GET /api/sessions/patient/:patientId - Get sessions for a patient with notifications
router.get('/patient/:patientId', async (req: Request, res: Response) => {
  const patientId = req.params.patientId as string;

  try {
    const db = await getDb();
    const sessionsCol = db.collection('calendar_sessions');
    const notificationsCol = db.collection('notifications');

    // Get sessions for this patient
    const sessions = await sessionsCol.find({
      patient_id: patientId,
      status: 'scheduled',
      start_at: { $gt: new Date() },
    }).sort({ start_at: 1 }).toArray();

    // Get session IDs
    const sessionIds = sessions.map(s => s._id.toString());

    // Get notifications for these sessions
    const notifications = sessionIds.length > 0
      ? await notificationsCol.find({
          session_id: { $in: sessionIds },
        }).toArray()
      : [];

    // Map notifications to sessions
    const result = sessions.map(session => ({
      id: session._id.toString(),
      google_event_id: session.google_event_id,
      summary: session.summary,
      start_at: session.start_at,
      end_at: session.end_at,
      status: session.status,
      notifications: notifications
        .filter(n => n.session_id === session._id.toString())
        .map(n => ({
          type: n.type,
          status: n.status,
          scheduled_for: n.scheduled_for,
          sent_at: n.sent_at,
          error_text: n.error_text,
        })),
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch patient sessions' });
  }
});

// GET /api/sessions/patient/:patientId/monthly - Get patient's sessions for current month
router.get('/patient/:patientId/monthly', async (req: Request, res: Response) => {
  const patientId = req.params.patientId as string;

  try {
    const db = await getDb();
    const sessions = db.collection('calendar_sessions');

    // Calculate current month boundaries in Asia/Jerusalem
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jerusalem',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const year = parseInt(parts.find(p => p.type === 'year')!.value);
    const month = parseInt(parts.find(p => p.type === 'month')!.value);

    // Build month boundaries using UTC dates adjusted for Asia/Jerusalem
    // We find the UTC offset for midnight on the 1st of the month by creating a date
    // and checking its local representation
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonthStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;

    // Use a helper to find UTC time for midnight Asia/Jerusalem on a given date
    // by binary-searching or using known offsets. Simpler: create date at noon UTC
    // and use formatter to find the date, then adjust.
    // Safest approach: iterate to find the right UTC instant for midnight local time.
    // For simplicity, use the fact that Asia/Jerusalem is UTC+2 or UTC+3.
    // Create candidate at UTC-3h (covers both cases), then check.
    const monthStart = getStartOfDayInTimezone(`${monthStr}-01`, 'Asia/Jerusalem');
    const monthEnd = getStartOfDayInTimezone(`${nextMonthStr}-01`, 'Asia/Jerusalem');

    const result = await sessions.find({
      patient_id: patientId,
      start_at: { $gte: monthStart, $lt: monthEnd },
    }).sort({ start_at: 1 }).toArray();

    const formatted = result.map(s => ({
      id: s._id.toString(),
      summary: s.summary,
      start_at: s.start_at,
      end_at: s.end_at,
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch monthly sessions' });
  }
});

// GET /api/sessions/all - Get all sessions (for monitoring)
router.get('/all', async (_req: Request, res: Response) => {
  try {
    const db = await getDb();
    const sessionsCol = db.collection('calendar_sessions');
    const patientsCol = db.collection('patients');

    const sessions = await sessionsCol.find({
      start_at: { $gt: new Date() },
    }).sort({ start_at: 1 }).limit(50).toArray();

    // Get patient names
    const patientIds = sessions
      .filter(s => s.patient_id)
      .map(s => new ObjectId(s.patient_id));

    const patients = patientIds.length > 0
      ? await patientsCol.find({ _id: { $in: patientIds } }).toArray()
      : [];

    const patientMap = new Map(patients.map(p => [p._id.toString(), p.name_display]));

    const result = sessions.map(s => ({
      id: s._id.toString(),
      summary: s.summary,
      patient_id: s.patient_id,
      patient_name: s.patient_id ? patientMap.get(s.patient_id) || null : null,
      start_at: s.start_at,
      end_at: s.end_at,
      status: s.status,
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch sessions' });
  }
});

export default router;
