# PRD: Patient Session Reminder System (Version 0)

## Introduction

A local system that automatically sends email reminders to patients before their scheduled therapy sessions. The system reads appointments from Google Calendar, matches them to registered patients, and sends reminders at 24 hours and 2 hours before each session via Gmail.

The system runs on a local machine, requires no authentication for the admin UI, and uses a single Google account (ajr2955@gmail.com) for both calendar access and email sending.

## Goals

- Automatically sync calendar events from Google Calendar every 5 minutes
- Extract patient names from event titles using flexible parsing rules
- Match events to registered patients by display name
- Send minimal reminder emails at 24h and 2h before sessions
- Provide admin UI to manage patients and monitor reminder delivery
- Surface unmatched sessions for admin review
- Retry failed emails up to 3 times, then alert admin via email
- Provide a monthly sessions summary feature (per patient and in bulk) driven by the latest Google Calendar sync: patient monthly sessions      view, Excel exports, and admin-triggered monthly summary emails.

## Technical Stack

- **Backend:** Node.js + Express
- **Frontend:** React
- **Database:** PostgreSQL
- **Timezone:** Asia/Jerusalem
- **Deployment:** Local machine (always-on)

## User Stories

---

### US-001: Initialize PostgreSQL database schema

**Description:** As a developer, I want the database schema created so that all system data can be persisted.

**Acceptance Criteria:**
- [x] Create `patients` table with columns: `id` (UUID, PK), `name_display` (VARCHAR, NOT NULL), `phone` (VARCHAR), `email` (VARCHAR, NOT NULL), `hourly_rate` (DECIMAL), `is_active` (BOOLEAN, DEFAULT true), `created_at` (TIMESTAMP), `updated_at` (TIMESTAMP)
- [x] Create `calendar_sessions` table with columns: `id` (UUID, PK), `google_event_id` (VARCHAR, UNIQUE, NOT NULL), `summary` (VARCHAR), `patient_id` (UUID, FK nullable), `start_at` (TIMESTAMP WITH TZ), `end_at` (TIMESTAMP WITH TZ), `status` (ENUM: scheduled/canceled, DEFAULT scheduled), `last_seen_at` (TIMESTAMP)
- [x] Create `notifications` table with columns: `id` (UUID, PK), `session_id` (UUID, FK), `patient_id` (UUID, FK), `type` (ENUM: reminder_24h/reminder_2h), `channel` (ENUM: email), `scheduled_for` (TIMESTAMP WITH TZ), `sent_at` (TIMESTAMP), `status` (ENUM: pending/sent/failed), `error_text` (TEXT), `retry_count` (INTEGER, DEFAULT 0)
- [x] Add unique constraint on `notifications(session_id, type, channel)`
- [x] Migration runs successfully
- [x] Typecheck passes

---

### US-002: Create Google OAuth token storage

**Description:** As a developer, I want OAuth tokens stored securely so the system can access Google APIs persistently.

**Acceptance Criteria:**
- [x] Create `google_tokens` table with columns: `id` (INTEGER, PK), `access_token` (TEXT), `refresh_token` (TEXT), `expiry_date` (BIGINT), `created_at` (TIMESTAMP), `updated_at` (TIMESTAMP)
- [x] Table supports single-row storage pattern (only one Google account)
- [x] Migration runs successfully
- [x] Typecheck passes

---

### US-003: Implement Google OAuth flow endpoint

**Description:** As an admin, I want to authenticate with Google so the system can access my calendar and send emails.

**Acceptance Criteria:**
- [x] `GET /api/auth/google` redirects to Google OAuth consent screen
- [x] Requests scopes: `calendar.readonly`, `gmail.send`
- [x] `GET /api/auth/google/callback` exchanges code for tokens
- [x] Tokens are saved to `google_tokens` table
- [x] Endpoint returns success/failure status
- [x] Typecheck passes

---

### US-004: Implement token refresh utility

**Description:** As a developer, I want tokens auto-refreshed so API calls don't fail due to expiration.

**Acceptance Criteria:**
- [x] Create utility function that checks token expiry before API calls
- [x] If token expired, use refresh_token to obtain new access_token
- [x] Update stored tokens after refresh
- [x] Utility is reusable by Calendar and Gmail services
- [x] Typecheck passes

---

### US-005: Create patient CRUD API endpoints

**Description:** As an admin, I want API endpoints to manage patients so I can add, edit, and deactivate them.

**Acceptance Criteria:**
- [x] `POST /api/patients` creates a new patient, returns created patient
- [x] `GET /api/patients` returns all patients (include inactive, sorted by name)
- [x] `GET /api/patients/:id` returns single patient by ID
- [x] `PUT /api/patients/:id` updates patient fields
- [x] `PATCH /api/patients/:id/deactivate` sets `is_active = false`
- [x] Validation: `name_display` and `email` are required
- [x] `updated_at` is set on every update
- [x] Typecheck passes

---

### US-006: Implement event title parser utility

**Description:** As a developer, I want a utility to extract patient names from event titles so sessions can be matched to patients.

**Acceptance Criteria:**
- [x] Function accepts event summary string, returns extracted name
- [x] Tries delimiter split first (delimiters: `-`, `:`, `|`), takes right-hand side
- [x] Falls back to removing known prefixes: "Couples Therapy", "Individual Therapy", "Coaching", "Session"
- [x] Normalizes result: trim whitespace, collapse multiple spaces
- [x] Removes trailing context like `(Zoom)`, `(in-person)`, etc.
- [x] Returns null if no name can be extracted
- [x] Unit tests cover all parsing rules
- [x] Typecheck passes

---

### US-007: Implement patient matching utility

**Description:** As a developer, I want a utility to match extracted names to patients so sessions can be linked.

**Acceptance Criteria:**
- [x] Function accepts extracted name, returns matching patient_id or null
- [x] Performs case-insensitive exact match against `patients.name_display`
- [x] Only matches active patients (`is_active = true`)
- [x] Returns null if no match found
- [x] Typecheck passes

---

### US-008: Implement Calendar Sync Service

**Description:** As a system, I want to sync calendar events periodically so sessions are always up-to-date.

**Acceptance Criteria:**
- [x] Service fetches events from Google Calendar API for next 14 days
- [x] Uses Asia/Jerusalem timezone for all date calculations
- [x] For each event, upserts `calendar_sessions` by `google_event_id`
- [x] Stores `summary`, `start_at`, `end_at`, updates `last_seen_at`
- [x] Extracts patient name using parser utility (US-006)
- [x] Matches to patient using matcher utility (US-007)
- [x] Sets `patient_id` if matched, null otherwise
- [x] Detects canceled events and sets `status = canceled`
- [x] Service can be triggered manually or by scheduler
- [x] Typecheck passes

---

### US-009: Implement Scheduler Service for reminders

**Description:** As a system, I want to create reminder notifications so patients receive timely emails.

**Acceptance Criteria:**
- [x] Service queries sessions where: `status = scheduled`, `start_at > now`, `patient_id IS NOT NULL`
- [x] For each session, calculates: `T1 = start_at - 24 hours`, `T2 = start_at - 2 hours`
- [x] Creates notification records with `status = pending`, `scheduled_for = T1 or T2`
- [x] Uses unique constraint to prevent duplicates (skips if exists)
- [x] Only creates notifications where `scheduled_for > now`
- [x] Service can be triggered manually or by scheduler
- [x] Typecheck passes

---

### US-010: Implement Email Worker Service

**Description:** As a system, I want to send reminder emails so patients are notified before sessions.

**Acceptance Criteria:**
- [x] Service queries notifications where: `status = pending`, `scheduled_for <= now`, `retry_count < 3`
- [x] Sends email via Gmail API from ajr2955@gmail.com
- [x] Email to: patient's email address
- [x] Email subject: "Session Reminder"
- [x] Email body (24h): "Reminder: You have a session tomorrow at [time in HH:MM format, Asia/Jerusalem]"
- [x] Email body (2h): "Reminder: You have a session in 2 hours at [time in HH:MM format, Asia/Jerusalem]"
- [x] On success: set `status = sent`, `sent_at = now`
- [x] On failure: increment `retry_count`, set `error_text`
- [x] Service can be triggered manually or by scheduler
- [x] Typecheck passes

---

### US-011: Implement failure alert email

**Description:** As an admin, I want to receive an email when a reminder permanently fails so I can take action.

**Acceptance Criteria:**
- [x] When notification reaches `retry_count = 3` and still fails, mark `status = failed`
- [x] Send alert email to ajr2955@gmail.com
- [x] Alert subject: "Reminder Failed: [patient name]"
- [x] Alert body includes: patient name, session date/time, error message
- [x] Alert sending failure is logged but does not block worker
- [x] Typecheck passes

---

### US-012: Set up background job scheduler

**Description:** As a system, I want services to run on intervals so the system operates autonomously.

**Acceptance Criteria:**
- [x] Calendar Sync runs every 5 minutes
- [x] Scheduler Service runs every 5 minutes
- [x] Email Worker runs every 1 minute
- [x] Jobs are configured via constants (easy to adjust)
- [x] Jobs run independently (one job's failure doesn't block others)
- [x] Typecheck passes

---

### US-013: Create API endpoint for Google auth status

**Description:** As an admin, I want to check if Google is connected so I know the system is operational.

**Acceptance Criteria:**
- [x] `GET /api/auth/status` returns `{ connected: boolean, email: string | null }`
- [x] Returns `connected: true` if valid tokens exist
- [x] Returns the Google account email if connected
- [x] Typecheck passes

---

### US-014: Create API endpoint for unmatched sessions

**Description:** As an admin, I want to see unmatched sessions so I can add missing patients.

**Acceptance Criteria:**
- [x] `GET /api/sessions/unmatched` returns sessions where `patient_id IS NULL` and `status = scheduled` and `start_at > now`
- [x] Returns: `id`, `summary`, `start_at`, `end_at`
- [x] Sorted by `start_at` ascending
- [x] Typecheck passes

---

### US-015: Create API endpoint for patient sessions with reminders

**Description:** As an admin, I want to see a patient's upcoming sessions and reminder statuses.

**Acceptance Criteria:**
- [x] `GET /api/patients/:id/sessions` returns upcoming sessions for patient
- [x] Filters to `start_at > now` and `status = scheduled`
- [x] Includes nested `notifications` array for each session
- [x] Notification includes: `type`, `status`, `scheduled_for`, `sent_at`, `error_text`
- [x] Sorted by `start_at` ascending
- [x] Typecheck passes

---

### US-016: Create API endpoint to search patients

**Description:** As an admin, I want to search patients by name, email, or phone.

**Acceptance Criteria:**
- [x] `GET /api/patients/search?q=term` searches across `name_display`, `email`, `phone`
- [x] Search is case-insensitive partial match
- [x] Returns matching patients with same fields as `GET /api/patients`
- [x] Returns empty array if no matches
- [x] Typecheck passes

---

### US-017: Create React app shell and routing

**Description:** As a developer, I want the React app structure so admin screens can be built.

**Acceptance Criteria:**
- [x] Create React app with routing (react-router-dom)
- [x] Two routes: `/patients` (Screen A), `/monitoring` (Screen B)
- [x] Navigation between screens via sidebar or header nav
- [x] Default route redirects to `/patients`
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-018: Create Patients list view (Screen A)

**Description:** As an admin, I want to see all patients in a table so I can manage them.

**Acceptance Criteria:**
- [x] Table displays columns: Name, Email, Phone, Hourly Rate, Active
- [x] Active column shows Yes/No or checkmark
- [x] Fetches data from `GET /api/patients` on mount
- [x] Shows loading state while fetching
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-019: Add patient creation form (Screen A)

**Description:** As an admin, I want to add new patients so they can be matched to sessions.

**Acceptance Criteria:**
- [x] "Add Patient" button opens a form (modal or inline)
- [x] Form fields: Name (required), Email (required), Phone, Hourly Rate
- [x] Submit calls `POST /api/patients`
- [x] On success, refreshes patient list and closes form
- [x] Shows validation errors if required fields missing
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-020: Add patient edit functionality (Screen A)

**Description:** As an admin, I want to edit patient details so I can correct mistakes.

**Acceptance Criteria:**
- [x] "Edit" action on each table row opens edit form
- [x] Form pre-populated with current values
- [x] Submit calls `PUT /api/patients/:id`
- [x] On success, refreshes patient list and closes form
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-021: Add patient deactivate functionality (Screen A)

**Description:** As an admin, I want to deactivate patients so they stop receiving reminders.

**Acceptance Criteria:**
- [x] "Deactivate" action on each table row (only for active patients)
- [x] Shows confirmation prompt before deactivating
- [x] Calls `PATCH /api/patients/:id/deactivate`
- [x] On success, refreshes patient list
- [x] Deactivated patients show as inactive in table
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-022: Create patient search UI (Screen B)

**Description:** As an admin, I want to search for patients so I can quickly find who I'm looking for.

**Acceptance Criteria:**
- [x] Search input at top of Screen B
- [x] Search triggers on input (debounced 300ms) or button click
- [x] Calls `GET /api/patients/search?q=term`
- [x] Displays results in a list/table below search
- [x] Shows "No results" message if empty
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-023: Create patient detail view with sessions (Screen B)

**Description:** As an admin, I want to see a patient's upcoming sessions and reminder statuses.

**Acceptance Criteria:**
- [x] Clicking a patient in search results shows detail view
- [x] Detail view shows patient name and info
- [x] Lists upcoming sessions from `GET /api/patients/:id/sessions`
- [x] Each session shows: date/time, summary
- [x] Each session shows reminder statuses (24h, 2h) with sent/pending/failed indicator
- [x] Failed reminders show error text on hover or expand
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-024: Create unmatched sessions panel (Screen B)

**Description:** As an admin, I want to see unmatched sessions so I know which patients to add.

**Acceptance Criteria:**
- [x] Section titled "Unmatched Sessions" on Screen B
- [x] Fetches from `GET /api/sessions/unmatched`
- [x] Lists each unmatched session with: event title (summary), date/time
- [x] Shows message "No unmatched sessions" if empty
- [x] List refreshes when navigating to Screen B
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-025: Create Google connection status indicator

**Description:** As an admin, I want to see if Google is connected so I know the system is working.

**Acceptance Criteria:**
- [x] Status indicator visible in app header/nav area
- [x] Shows "Connected: ajr2955@gmail.com" with green indicator if connected
- [x] Shows "Not Connected" with red indicator and "Connect" button if not connected
- [x] "Connect" button navigates to `/api/auth/google` to start OAuth flow
- [x] Status fetched from `GET /api/auth/status` on app load
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-026: Create manual sync trigger button

**Description:** As an admin, I want to manually trigger a calendar sync so I can see immediate updates.

**Acceptance Criteria:**
- [x] "Sync Now" button visible on Screen B
- [x] Button calls `POST /api/sync/trigger` endpoint
- [x] Backend endpoint triggers Calendar Sync Service immediately
- [x] Button shows loading state while syncing
- [x] On completion, refreshes unmatched sessions list
- [x] Typecheck passes
- [x] Verify changes work in browser

---

### US-027: Create sync trigger API endpoint

**Description:** As an admin, I want an API to trigger sync manually.

**Acceptance Criteria:**
- [x] `POST /api/sync/trigger` triggers Calendar Sync Service
- [x] Returns `{ success: true, sessionsProcessed: number }`
- [x] Runs synchronously (waits for sync to complete)
- [x] Typecheck passes

---

### US-028: Show monthly sessions for a selected patient in the Admin UI

**Description:** As an admin, I want to view a selected patient’s sessions for the current calendar month so I can review and act on them (export/email).

**Scope/Notes:**
- Google Calendar is the source of truth. This feature uses whatever sessions exist after the latest calendar sync.
- No cancellation-specific logic is required for this feature beyond reflecting what is currently present in the synced data.
- Timezone for date calculations and formatting: Asia/Jerusalem.
- Period definition: current calendar month (from the 1st day 00:00 through the last day 23:59:59).

**Acceptance Criteria:**
- [x] On Screen B (patient search + detail), when an admin selects a patient, the UI shows a section titled "Sessions (This Month)".
- [x] The section lists the patient's sessions in the current month, sorted by start time ascending.
- [x] Each row includes: session date, start time, end time, and calendar title (summary).
- [x] Data is pulled from the backend using the endpoint defined in US-029.
- [x] Typecheck passes.
- [x] Verify changes work in browser.

---

### US-029: Add API endpoint to fetch a patient’s monthly sessions (calendar-driven)

**Description:** As a system, I want an API endpoint to return a patient’s sessions for the current month so the admin UI can display them.

**Acceptance Criteria:**
- [x] `GET /api/patients/:id/sessions?period=current_month` returns the selected patient's sessions for the current month.
- [x] Response includes fields: `id`, `summary`, `start_at`, `end_at`.
- [x] Results are sorted by `start_at` ascending.
- [x] All date calculations use Asia/Jerusalem.
- [x] Data reflects the current synced calendar state (no extra cancellation handling beyond what sync already reflects).
- [x] Typecheck passes.

---

### US-030: Export monthly sessions to Excel (per patient and bulk)

**Description:** As an admin, I want to export monthly sessions to Excel for a single patient or for all patients so I can keep records and share reports.

**Acceptance Criteria (Per Patient):**
- [x] A button "Download Excel" is visible in the patient detail "Sessions (This Month)" section (Screen B).
- [x] Clicking it downloads an `.xlsx` file generated by:
  - `GET /api/patients/:id/sessions/export?period=current_month&format=xlsx`
- [x] The Excel file contains the selected patient's monthly sessions sorted by `start_at` ascending.
- [x] Columns: Patient Name, Date, Start Time, End Time, Summary.
- [x] Date/time formatting is Asia/Jerusalem.
- [x] Typecheck passes.

**Acceptance Criteria (Bulk):**
- [x] On Screen A (/patients), add a button "Download Monthly Excel (All Patients)".
- [x] Clicking it downloads an `.xlsx` file generated by:
  - `GET /api/reports/sessions/monthly/export?period=current_month&format=xlsx`
- [x] The Excel file contains all patients' monthly sessions, grouped/sorted by patient (patient name, then start_at).
- [x] Columns: Patient Name, Date, Start Time, End Time, Summary.
- [x] Date/time formatting is Asia/Jerusalem.
- [x] Typecheck passes.

---

### US-031: Send monthly summary email (per patient and bulk)

**Description:** As an admin, I want to send a monthly summary email listing the patient’s session dates/times for the current month, either per patient or for all patients in bulk.


**Acceptance Criteria (Per Patient):**
- [x] In patient detail (Screen B), add a button "Send Monthly Email".
- [x] Clicking it triggers:
- `POST /api/patients/:id/email/monthly-summary?period=current_month`
- [x] The system sends exactly one email to the patient's stored email address with the session list for the current month (Asia/Jerusalem formatting).
- [x] If the patient has zero sessions in the current month, the API returns a clear result indicating "skipped" (no email sent).
- [x] Typecheck passes.

**Acceptance Criteria (Bulk):**
- [x] On Screen A (/patients), add a button "Send Monthly Emails (All Patients)".
- [x] Clicking it shows a confirmation prompt before sending.
- [x] On confirmation, it triggers:
- `POST /api/reports/sessions/monthly/email-all?period=current_month`
- [x] The backend sends one email per active patient who has at least one session in the current month.
- [x] Patients with zero sessions are skipped (no email sent).
- [x] The API returns a summary object:
- `{ sentCount, skippedCount, failedCount, failures: [{ patientId, name, error }] }`
- [x] Errors for one patient do not stop processing the rest; failures are collected and returned.
- [x] Date/time formatting is Asia/Jerusalem.
- [x] Typecheck passes.
- [x] Verify changes work in browser.


**Email Template (Hebrew, minimal):**
- **Subject:** `סיכום מפגשים חודשי`
- **Body:**

---

## Non-Goals (Out of Scope for Version 0)

- Payments, checkout, or receipt generation
- Multiple Google account support
- Admin authentication or user management
- SMS notifications (email only)
- Custom email templates (fixed minimal format)
- Session editing or manual session creation
- Calendar write operations (read-only)
- Patient self-service portal
- Mobile app
- Multi-language support
- Recurring session patterns (each event treated individually)

## Technical Notes

### Configuration Constants

```javascript
const CONFIG = {
  timezone: 'Asia/Jerusalem',
  syncWindowDays: 14,
  calendarSyncIntervalMinutes: 5,
  schedulerIntervalMinutes: 5,
  emailWorkerIntervalMinutes: 1,
  reminderOffsets: ['24h', '2h'],
  maxEmailRetries: 3,
  adminEmail: 'ajr2955@gmail.com'
};
```

### Event Title Parsing Examples

| Event Title | Extracted Name |
|-------------|----------------|
| `Couples Therapy - Hali and Moshe` | `Hali and Moshe` |
| `Coaching: Shlomo` | `Shlomo` |
| `Individual Therapy Shani` | `Shani` |
| `Session | David` | `David` |
| `Therapy - John (Zoom)` | `John` |

### Email Templates

**24-hour reminder:**
```
Subject: Session Reminder
Body: Reminder: You have a session tomorrow at 14:30
```

**2-hour reminder:**
```
Subject: Session Reminder
Body: Reminder: You have a session in 2 hours at 14:30
```

**Failure alert (to admin):**
```
Subject: Reminder Failed: Hali and Moshe
Body: Failed to send reminder for session on 2024-01-15 at 14:30.
Patient: Hali and Moshe
Error: [error message]
```

### Folder Structure (Suggested)

```
/backend
  /src
    /routes
    /services
    /utils
    /db
    index.js
/frontend
  /src
    /components
    /pages
    /api
    App.jsx
/migrations
package.json
```
