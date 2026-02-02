# Patient Session Reminder System

Automated email reminder system for therapy sessions. Syncs with Google Calendar, matches events to patients, and sends email reminders at 24 hours and 2 hours before each session.

## Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm

**No local database installation required** - This project uses MongoDB Atlas (cloud database).

### Installation

1. Clone the repository and install dependencies:
```bash
npm install
cd frontend && npm install && cd ..
```

2. The `.env` file is already configured with:
   - MongoDB Atlas cloud connection
   - Google OAuth credentials
   - All necessary API keys

### Running the Application

Start both backend and frontend servers:
```bash
npm run dev
```

This will start:
- Backend API server on `http://localhost:3000`
- Frontend React app on `http://localhost:5173`

### First-Time Setup

1. Open your browser to `http://localhost:5173`
2. Click "Sign in with Google" to authenticate
3. Grant permissions for Calendar and Gmail access
4. Start adding patients and managing sessions

## System Architecture

### Technology Stack

- **Backend:** Node.js + Express + TypeScript
- **Frontend:** React + TypeScript + Vite
- **Database:** MongoDB Atlas (Cloud)
- **APIs:** Google Calendar API, Gmail API, OAuth 2.0
- **Timezone:** Asia/Jerusalem

### Database Configuration

**MongoDB Atlas (Cloud):**
- **Cluster:** cluster0.m8sppug.mongodb.net
- **Database:** patient_reminders
- **User:** ajr2955
- **Password:** ajr112112
- **Connection String:** `mongodb+srv://ajr2955:ajr112112@cluster0.m8sppug.mongodb.net/patient_reminders?retryWrites=true&w=majority&appName=Cluster0`

**Collections:**
- `patients` - Patient information
- `calendar_sessions` - Synced calendar events
- `notifications` - Reminder email tracking
- `google_tokens` - OAuth tokens (single account)

**No migrations required** - Collections and indexes are created automatically on first connection.

**Important: IP Whitelisting**
MongoDB Atlas requires IP whitelisting for security. If you experience connection timeout issues:

1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Log in and select your cluster (cluster0)
3. Click "Network Access" in the left sidebar
4. Click "Add IP Address"
5. Either:
   - Click "Add Current IP Address" (recommended for home use)
   - Click "Allow Access from Anywhere" (`0.0.0.0/0`) for development (less secure)
6. Wait 1-2 minutes for the change to propagate

**Already Configured:** The MongoDB Atlas cluster is set up with the database and user. No additional configuration needed once IP whitelisting is done.

### Google OAuth Configuration

**Credentials (already configured in `.env`):**
- **Client ID:** 34198667734-cbntmichgmqsjfsl98knuki6snalcvab.apps.googleusercontent.com
- **Client Secret:** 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
- **Redirect URI:** http://localhost:3000/api/auth/google/callback
- **Scopes:**
  - `calendar.readonly` - Read calendar events
  - `gmail.send` - Send reminder emails
  - `userinfo.email` - Get authenticated user email

**Authenticated Account:** ajr2955@gmail.com (used for reading calendar and sending emails)

## Features

### Core Functionality
- Automatic calendar sync every 5 minutes
- Patient name extraction from event titles
- Email reminders at 24h and 2h before sessions
- Failed email retry (up to 3 attempts)
- Admin alert emails for permanent failures

### Admin UI
- **Patients Page:** Add, edit, deactivate patients
- **Monitoring Page:**
  - Search patients and view upcoming sessions
  - See reminder delivery status
  - View unmatched calendar events
  - Manual calendar sync trigger
  - Monthly session reports (Excel export + email)

### Monthly Reports
- View patient sessions for current month
- Export to Excel (per patient or bulk)
- Send monthly summary emails (per patient or bulk)

## Project Structure

```
/backend
  /src
    /routes       # API endpoints
    /services     # Business logic (calendar, email, scheduler)
    /utils        # Helper functions (parser, matcher)
    /db           # MongoDB connection
    index.ts      # Server entry point
/frontend
  /src
    /pages        # Main screens
    /components   # Reusable UI components
    App.tsx       # React app entry point
.env              # Environment configuration (configured)
PRD.md            # Complete product requirements
```

## API Endpoints

### Authentication
- `GET /api/auth/status` - Check Google connection status
- `GET /api/auth/google/url` - Get OAuth URL
- `GET /api/auth/google/callback` - OAuth callback handler

### Patients
- `GET /api/patients` - List all patients
- `POST /api/patients` - Create patient
- `PUT /api/patients/:id` - Update patient
- `PATCH /api/patients/:id/deactivate` - Deactivate patient
- `GET /api/patients/search?q=term` - Search patients
- `GET /api/patients/:id/sessions` - Get patient sessions
- `GET /api/patients/:id/sessions?period=current_month` - Monthly sessions
- `GET /api/patients/:id/sessions/export?period=current_month&format=xlsx` - Export to Excel
- `POST /api/patients/:id/email/monthly-summary?period=current_month` - Send monthly email

### Sessions
- `GET /api/sessions/unmatched` - Get unmatched sessions

### Sync
- `POST /api/sync/trigger` - Manual calendar sync

### Reports
- `GET /api/reports/sessions/monthly/export?period=current_month&format=xlsx` - Bulk Excel export
- `POST /api/reports/sessions/monthly/email-all?period=current_month` - Bulk email send

## Background Jobs

The system runs automated background jobs:
- **Calendar Sync:** Every 5 minutes
- **Reminder Scheduler:** Every 5 minutes
- **Email Worker:** Every 1 minute

Jobs start automatically when the backend server runs.

## Configuration

All configuration is in `.env` (already set up):

```bash
# MongoDB Atlas Connection
MONGODB_URI=mongodb+srv://ajr2955:ajr112112@cluster0.m8sppug.mongodb.net/patient_reminders?retryWrites=true&w=majority&appName=Cluster0

# Google OAuth Credentials
GOOGLE_CLIENT_ID=34198667734-cbntmichgmqsjfsl98knuki6snalcvab.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
```

**Important:** The `.env` file contains sensitive credentials and is excluded from git via `.gitignore`.

## Troubleshooting

### "Failed to execute 'json' on 'Response': Unexpected end of JSON input"
- Ensure backend is running on port 3000
- Check that MongoDB Atlas connection is active
- Verify Google OAuth credentials are correct

### "Cannot find package 'concurrently'"
- Run `npm install` in the root directory

### "MongoDB connection failed" or Server hangs at startup
- **Most common cause:** IP not whitelisted in MongoDB Atlas
  - Go to [MongoDB Atlas](https://cloud.mongodb.com/) > Network Access
  - Add your current IP address or allow `0.0.0.0/0` for development
  - Wait 1-2 minutes for changes to apply
- Verify internet connection (MongoDB Atlas is cloud-based)
- Check MongoDB Atlas cluster status at cloud.mongodb.com
- Ensure credentials in `.env` are correct

### Frontend dependencies missing
- Run `cd frontend && npm install`

## Development

### Type Checking
```bash
npm run typecheck
```

### Build
```bash
npm run build
```

## Version Information

**Current Version:** 0 (Single Therapist)
- Single Google account authentication
- All patients belong to ajr2955@gmail.com
- No multi-user support

**Future Version:** 1 (Multi-Therapist Support)
- See `PRD.md` "Future Roadmap" section for detailed plan
- User authentication system
- Multiple Google accounts
- Data isolation per therapist
- Estimated timeline: 4-6 weeks

## Support

For issues or questions, refer to `PRD.md` for complete system documentation.

## License

Private project for ajr2955@gmail.com
