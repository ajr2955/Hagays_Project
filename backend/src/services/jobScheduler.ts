import { syncCalendar } from './calendarSync.js';
import { scheduleReminders } from './reminderScheduler.js';
import { sendPendingEmails } from './emailWorker.js';

/**
 * Configuration constants for job intervals (in minutes).
 * Can be overridden via environment variables.
 */
const CONFIG = {
  calendarSyncIntervalMinutes: Number(process.env.CALENDAR_SYNC_INTERVAL_MINUTES) || 2,
  schedulerIntervalMinutes: Number(process.env.SCHEDULER_INTERVAL_MINUTES) || 2,
  emailWorkerIntervalMinutes: Number(process.env.EMAIL_WORKER_INTERVAL_MINUTES) || 1,
};

// Convert minutes to milliseconds
const CALENDAR_SYNC_INTERVAL = CONFIG.calendarSyncIntervalMinutes * 60 * 1000;
const SCHEDULER_INTERVAL = CONFIG.schedulerIntervalMinutes * 60 * 1000;
const EMAIL_WORKER_INTERVAL = CONFIG.emailWorkerIntervalMinutes * 60 * 1000;

// Store interval IDs for cleanup if needed
let calendarSyncIntervalId: ReturnType<typeof setInterval> | null = null;
let schedulerIntervalId: ReturnType<typeof setInterval> | null = null;
let emailWorkerIntervalId: ReturnType<typeof setInterval> | null = null;

/**
 * Runs calendar sync job.
 * Logs results and errors but does not throw.
 */
async function runCalendarSync(): Promise<void> {
  console.log('[Calendar Sync] Starting...');
  try {
    const result = await syncCalendar();
    if (result.success) {
      console.log(`[Calendar Sync] Completed. Sessions processed: ${result.sessionsProcessed}`);
    } else {
      console.error(`[Calendar Sync] Failed: ${result.error}`);
    }
  } catch (error) {
    console.error('[Calendar Sync] Unexpected error:', error instanceof Error ? error.message : error);
  }
}

/**
 * Runs reminder scheduler job.
 * Logs results and errors but does not throw.
 */
async function runReminderScheduler(): Promise<void> {
  console.log('[Reminder Scheduler] Starting...');
  try {
    const result = await scheduleReminders();
    if (result.success) {
      console.log(`[Reminder Scheduler] Completed. Notifications created: ${result.notificationsCreated}`);
    } else {
      console.error(`[Reminder Scheduler] Failed: ${result.error}`);
    }
  } catch (error) {
    console.error('[Reminder Scheduler] Unexpected error:', error instanceof Error ? error.message : error);
  }
}

/**
 * Runs email worker job.
 * Logs results and errors but does not throw.
 */
async function runEmailWorker(): Promise<void> {
  console.log('[Email Worker] Starting...');
  try {
    const result = await sendPendingEmails();
    if (result.success) {
      console.log(`[Email Worker] Completed. Sent: ${result.emailsSent}, Failed: ${result.emailsFailed}`);
    } else {
      console.error(`[Email Worker] Failed: ${result.error}`);
    }
  } catch (error) {
    console.error('[Email Worker] Unexpected error:', error instanceof Error ? error.message : error);
  }
}

/**
 * Starts all background jobs.
 * Each job runs on its own interval, independently of others.
 * One job's failure does not block or affect other jobs.
 */
export function startJobScheduler(): void {
  console.log('[Job Scheduler] Starting background jobs...');
  console.log(`[Job Scheduler] Calendar Sync: every ${CONFIG.calendarSyncIntervalMinutes} minutes`);
  console.log(`[Job Scheduler] Reminder Scheduler: every ${CONFIG.schedulerIntervalMinutes} minutes`);
  console.log(`[Job Scheduler] Email Worker: every ${CONFIG.emailWorkerIntervalMinutes} minute(s)`);

  // Run all jobs immediately on startup
  runCalendarSync();
  runReminderScheduler();
  runEmailWorker();

  // Schedule recurring jobs
  calendarSyncIntervalId = setInterval(() => {
    runCalendarSync();
  }, CALENDAR_SYNC_INTERVAL);

  schedulerIntervalId = setInterval(() => {
    runReminderScheduler();
  }, SCHEDULER_INTERVAL);

  emailWorkerIntervalId = setInterval(() => {
    runEmailWorker();
  }, EMAIL_WORKER_INTERVAL);

  console.log('[Job Scheduler] All jobs scheduled successfully.');
}

/**
 * Stops all background jobs.
 * Useful for graceful shutdown or testing.
 */
export function stopJobScheduler(): void {
  console.log('[Job Scheduler] Stopping background jobs...');

  if (calendarSyncIntervalId) {
    clearInterval(calendarSyncIntervalId);
    calendarSyncIntervalId = null;
  }

  if (schedulerIntervalId) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
  }

  if (emailWorkerIntervalId) {
    clearInterval(emailWorkerIntervalId);
    emailWorkerIntervalId = null;
  }

  console.log('[Job Scheduler] All jobs stopped.');
}
