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
- [ ] Function accepts event summary string, returns extracted name
- [ ] Tries delimiter split first (delimiters: `-`, `:`, `|`), takes right-hand side
- [ ] Falls back to removing known prefixes: "Couples Therapy", "Individual Therapy", "Coaching", "Session"
- [ ] Normalizes result: trim whitespace, collapse multiple spaces
- [ ] Removes trailing context like `(Zoom)`, `(in-person)`, etc.
- [ ] Returns null if no name can be extracted
- [ ] Unit tests cover all parsing rules
- [ ] Typecheck passes

---

### US-007: Implement patient matching utility

**Description:** As a developer, I want a utility to match extracted names to patients so sessions can be linked.

**Acceptance Criteria:**
- [ ] Function accepts extracted name, returns matching patient_id or null
- [ ] Performs case-insensitive exact match against `patients.name_display`
- [ ] Only matches active patients (`is_active = true`)
- [ ] Returns null if no match found
- [ ] Typecheck passes

---

### US-008: Implement Calendar Sync Service

**Description:** As a system, I want to sync calendar events periodically so sessions are always up-to-date.

**Acceptance Criteria:**
- [ ] Service fetches events from Google Calendar API for next 14 days
- [ ] Uses Asia/Jerusalem timezone for all date calculations
- [ ] For each event, upserts `calendar_sessions` by `google_event_id`
- [ ] Stores `summary`, `start_at`, `end_at`, updates `last_seen_at`
- [ ] Extracts patient name using parser utility (US-006)
- [ ] Matches to patient using matcher utility (US-007)
- [ ] Sets `patient_id` if matched, null otherwise
- [ ] Detects canceled events and sets `status = canceled`
- [ ] Service can be triggered manually or by scheduler
- [ ] Typecheck passes

---

### US-009: Implement Scheduler Service for reminders

**Description:** As a system, I want to create reminder notifications so patients receive timely emails.

**Acceptance Criteria:**
- [ ] Service queries sessions where: `status = scheduled`, `start_at > now`, `patient_id IS NOT NULL`
- [ ] For each session, calculates: `T1 = start_at - 24 hours`, `T2 = start_at - 2 hours`
- [ ] Creates notification records with `status = pending`, `scheduled_for = T1 or T2`
- [ ] Uses unique constraint to prevent duplicates (skips if exists)
- [ ] Only creates notifications where `scheduled_for > now`
- [ ] Service can be triggered manually or by scheduler
- [ ] Typecheck passes

---

### US-010: Implement Email Worker Service

**Description:** As a system, I want to send reminder emails so patients are notified before sessions.

**Acceptance Criteria:**
- [ ] Service queries notifications where: `status = pending`, `scheduled_for <= now`, `retry_count < 3`
- [ ] Sends email via Gmail API from ajr2955@gmail.com
- [ ] Email to: patient's email address
- [ ] Email subject: "Session Reminder"
- [ ] Email body (24h): "Reminder: You have a session tomorrow at [time in HH:MM format, Asia/Jerusalem]"
- [ ] Email body (2h): "Reminder: You have a session in 2 hours at [time in HH:MM format, Asia/Jerusalem]"
- [ ] On success: set `status = sent`, `sent_at = now`
- [ ] On failure: increment `retry_count`, set `error_text`
- [ ] Service can be triggered manually or by scheduler
- [ ] Typecheck passes

---

### US-011: Implement failure alert email

**Description:** As an admin, I want to receive an email when a reminder permanently fails so I can take action.

**Acceptance Criteria:**
- [ ] When notification reaches `retry_count = 3` and still fails, mark `status = failed`
- [ ] Send alert email to ajr2955@gmail.com
- [ ] Alert subject: "Reminder Failed: [patient name]"
- [ ] Alert body includes: patient name, session date/time, error message
- [ ] Alert sending failure is logged but does not block worker
- [ ] Typecheck passes

---

### US-012: Set up background job scheduler

**Description:** As a system, I want services to run on intervals so the system operates autonomously.

**Acceptance Criteria:**
- [ ] Calendar Sync runs every 5 minutes
- [ ] Scheduler Service runs every 5 minutes
- [ ] Email Worker runs every 1 minute
- [ ] Jobs are configured via constants (easy to adjust)
- [ ] Jobs run independently (one job's failure doesn't block others)
- [ ] Typecheck passes

---

### US-013: Create API endpoint for Google auth status

**Description:** As an admin, I want to check if Google is connected so I know the system is operational.

**Acceptance Criteria:**
- [ ] `GET /api/auth/status` returns `{ connected: boolean, email: string | null }`
- [ ] Returns `connected: true` if valid tokens exist
- [ ] Returns the Google account email if connected
- [ ] Typecheck passes

---

### US-014: Create API endpoint for unmatched sessions

**Description:** As an admin, I want to see unmatched sessions so I can add missing patients.

**Acceptance Criteria:**
- [ ] `GET /api/sessions/unmatched` returns sessions where `patient_id IS NULL` and `status = scheduled` and `start_at > now`
- [ ] Returns: `id`, `summary`, `start_at`, `end_at`
- [ ] Sorted by `start_at` ascending
- [ ] Typecheck passes

---

### US-015: Create API endpoint for patient sessions with reminders

**Description:** As an admin, I want to see a patient's upcoming sessions and reminder statuses.

**Acceptance Criteria:**
- [ ] `GET /api/patients/:id/sessions` returns upcoming sessions for patient
- [ ] Filters to `start_at > now` and `status = scheduled`
- [ ] Includes nested `notifications` array for each session
- [ ] Notification includes: `type`, `status`, `scheduled_for`, `sent_at`, `error_text`
- [ ] Sorted by `start_at` ascending
- [ ] Typecheck passes

---

### US-016: Create API endpoint to search patients

**Description:** As an admin, I want to search patients by name, email, or phone.

**Acceptance Criteria:**
- [ ] `GET /api/patients/search?q=term` searches across `name_display`, `email`, `phone`
- [ ] Search is case-insensitive partial match
- [ ] Returns matching patients with same fields as `GET /api/patients`
- [ ] Returns empty array if no matches
- [ ] Typecheck passes

---

### US-017: Create React app shell and routing

**Description:** As a developer, I want the React app structure so admin screens can be built.

**Acceptance Criteria:**
- [ ] Create React app with routing (react-router-dom)
- [ ] Two routes: `/patients` (Screen A), `/monitoring` (Screen B)
- [ ] Navigation between screens via sidebar or header nav
- [ ] Default route redirects to `/patients`
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-018: Create Patients list view (Screen A)

**Description:** As an admin, I want to see all patients in a table so I can manage them.

**Acceptance Criteria:**
- [ ] Table displays columns: Name, Email, Phone, Hourly Rate, Active
- [ ] Active column shows Yes/No or checkmark
- [ ] Fetches data from `GET /api/patients` on mount
- [ ] Shows loading state while fetching
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-019: Add patient creation form (Screen A)

**Description:** As an admin, I want to add new patients so they can be matched to sessions.

**Acceptance Criteria:**
- [ ] "Add Patient" button opens a form (modal or inline)
- [ ] Form fields: Name (required), Email (required), Phone, Hourly Rate
- [ ] Submit calls `POST /api/patients`
- [ ] On success, refreshes patient list and closes form
- [ ] Shows validation errors if required fields missing
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-020: Add patient edit functionality (Screen A)

**Description:** As an admin, I want to edit patient details so I can correct mistakes.

**Acceptance Criteria:**
- [ ] "Edit" action on each table row opens edit form
- [ ] Form pre-populated with current values
- [ ] Submit calls `PUT /api/patients/:id`
- [ ] On success, refreshes patient list and closes form
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-021: Add patient deactivate functionality (Screen A)

**Description:** As an admin, I want to deactivate patients so they stop receiving reminders.

**Acceptance Criteria:**
- [ ] "Deactivate" action on each table row (only for active patients)
- [ ] Shows confirmation prompt before deactivating
- [ ] Calls `PATCH /api/patients/:id/deactivate`
- [ ] On success, refreshes patient list
- [ ] Deactivated patients show as inactive in table
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-022: Create patient search UI (Screen B)

**Description:** As an admin, I want to search for patients so I can quickly find who I'm looking for.

**Acceptance Criteria:**
- [ ] Search input at top of Screen B
- [ ] Search triggers on input (debounced 300ms) or button click
- [ ] Calls `GET /api/patients/search?q=term`
- [ ] Displays results in a list/table below search
- [ ] Shows "No results" message if empty
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-023: Create patient detail view with sessions (Screen B)

**Description:** As an admin, I want to see a patient's upcoming sessions and reminder statuses.

**Acceptance Criteria:**
- [ ] Clicking a patient in search results shows detail view
- [ ] Detail view shows patient name and info
- [ ] Lists upcoming sessions from `GET /api/patients/:id/sessions`
- [ ] Each session shows: date/time, summary
- [ ] Each session shows reminder statuses (24h, 2h) with sent/pending/failed indicator
- [ ] Failed reminders show error text on hover or expand
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-024: Create unmatched sessions panel (Screen B)

**Description:** As an admin, I want to see unmatched sessions so I know which patients to add.

**Acceptance Criteria:**
- [ ] Section titled "Unmatched Sessions" on Screen B
- [ ] Fetches from `GET /api/sessions/unmatched`
- [ ] Lists each unmatched session with: event title (summary), date/time
- [ ] Shows message "No unmatched sessions" if empty
- [ ] List refreshes when navigating to Screen B
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-025: Create Google connection status indicator

**Description:** As an admin, I want to see if Google is connected so I know the system is working.

**Acceptance Criteria:**
- [ ] Status indicator visible in app header/nav area
- [ ] Shows "Connected: ajr2955@gmail.com" with green indicator if connected
- [ ] Shows "Not Connected" with red indicator and "Connect" button if not connected
- [ ] "Connect" button navigates to `/api/auth/google` to start OAuth flow
- [ ] Status fetched from `GET /api/auth/status` on app load
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-026: Create manual sync trigger button

**Description:** As an admin, I want to manually trigger a calendar sync so I can see immediate updates.

**Acceptance Criteria:**
- [ ] "Sync Now" button visible on Screen B
- [ ] Button calls `POST /api/sync/trigger` endpoint
- [ ] Backend endpoint triggers Calendar Sync Service immediately
- [ ] Button shows loading state while syncing
- [ ] On completion, refreshes unmatched sessions list
- [ ] Typecheck passes
- [ ] Verify changes work in browser

---

### US-027: Create sync trigger API endpoint

**Description:** As an admin, I want an API to trigger sync manually.

**Acceptance Criteria:**
- [ ] `POST /api/sync/trigger` triggers Calendar Sync Service
- [ ] Returns `{ success: true, sessionsProcessed: number }`
- [ ] Runs synchronously (waits for sync to complete)
- [ ] Typecheck passes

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
