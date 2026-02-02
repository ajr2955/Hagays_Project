import { Router, Request, Response } from 'express';
import { syncCalendar } from '../services/calendarSync.js';
import { scheduleReminders } from '../services/reminderScheduler.js';
import { sendPendingEmails } from '../services/emailWorker.js';

const router = Router();

// POST /api/sync/calendar - Trigger calendar sync manually
router.post('/calendar', async (_req: Request, res: Response) => {
  try {
    const result = await syncCalendar();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to sync calendar' });
  }
});

// POST /api/sync/reminders - Trigger reminder scheduling manually
router.post('/reminders', async (_req: Request, res: Response) => {
  try {
    const result = await scheduleReminders();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to schedule reminders' });
  }
});

// POST /api/sync/emails - Trigger email sending manually
router.post('/emails', async (_req: Request, res: Response) => {
  try {
    const result = await sendPendingEmails();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to send emails' });
  }
});

// POST /api/sync/all - Trigger full sync (calendar + reminders + emails)
router.post('/all', async (_req: Request, res: Response) => {
  try {
    const calendarResult = await syncCalendar();
    const reminderResult = await scheduleReminders();
    const emailResult = await sendPendingEmails();

    res.json({
      success: calendarResult.success && reminderResult.success && emailResult.success,
      calendar: calendarResult,
      reminders: reminderResult,
      emails: emailResult,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to run full sync' });
  }
});

export default router;
