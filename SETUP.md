# Quick Setup Guide

## First-Time Setup (5 minutes)

### 1. Install Dependencies

```bash
npm install
cd frontend && npm install && cd ..
```

### 2. MongoDB Atlas IP Whitelisting

**IMPORTANT:** MongoDB Atlas requires your IP to be whitelisted.

1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Log in (credentials: ajr2955@gmail.com)
3. Select cluster: **cluster0**
4. Click "Network Access" (left sidebar)
5. Click "Add IP Address"
6. Click "Allow Access from Anywhere" (0.0.0.0/0) for development
7. Click "Confirm"
8. **Wait 1-2 minutes** for the change to apply

### 3. Start the Application

```bash
npm run dev
```

This starts:
- Backend: http://localhost:3000
- Frontend: http://localhost:5173

### 4. Authenticate with Google

1. Open browser to http://localhost:5173
2. Click "Sign in with Google"
3. Select **ajr2955@gmail.com**
4. Grant permissions for Calendar and Gmail
5. You're ready!

## Environment Configuration

The `.env` file is already configured with:

```bash
# MongoDB Atlas Connection
MONGODB_URI=mongodb+srv://ajr2955:ajr112112@cluster0.m8sppug.mongodb.net/patient_reminders?retryWrites=true&w=majority&appName=Cluster0

# Google OAuth Credentials
GOOGLE_CLIENT_ID=34198667734-cbntmichgmqsjfsl98knuki6snalcvab.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
```

**No changes needed** - Everything is pre-configured.

## MongoDB Atlas Details

- **Cluster:** cluster0.m8sppug.mongodb.net
- **Database:** patient_reminders
- **Username:** ajr2955
- **Password:** ajr112112
- **Connection:** Cloud-based (no local installation)

**Collections** (created automatically):
- `patients`
- `calendar_sessions`
- `notifications`
- `google_tokens`

## Google OAuth Details

- **Account:** ajr2955@gmail.com
- **Scopes:**
  - Read Google Calendar
  - Send emails via Gmail
  - Get user email
- **Client ID:** 34198667734-cbntmichgmqsjfsl98knuki6snalcvab.apps.googleusercontent.com

## Common Issues

### Server won't start or hangs

**Problem:** IP not whitelisted in MongoDB Atlas

**Solution:**
1. Go to [MongoDB Atlas Network Access](https://cloud.mongodb.com/)
2. Add your IP or allow 0.0.0.0/0
3. Wait 1-2 minutes
4. Restart server: `npm run dev`

### "concurrently not found"

**Solution:**
```bash
npm install
```

### Frontend won't load

**Solution:**
```bash
cd frontend
npm install
cd ..
npm run dev
```

### OAuth fails or redirects incorrectly

**Solution:**
- Ensure both servers are running (backend on 3000, frontend on 5173)
- Check redirect URI in Google Console matches: http://localhost:3000/api/auth/google/callback
- Clear browser cookies and try again

## Project Structure

```
/
├── .env                    # Environment config (configured)
├── package.json            # Root dependencies
├── backend/
│   └── src/
│       ├── routes/         # API endpoints
│       ├── services/       # Business logic
│       ├── utils/          # Helper functions
│       └── db/             # MongoDB connection
├── frontend/
│   ├── package.json        # Frontend dependencies
│   └── src/
│       ├── pages/          # Main screens
│       └── App.tsx         # React entry point
├── README.md               # Full documentation
├── PRD.md                  # Product requirements
└── SETUP.md                # This file
```

## What's Already Done

- MongoDB Atlas cluster created and configured
- Database and user credentials set up
- Google OAuth app created and configured
- .env file configured with all credentials
- All npm dependencies listed in package.json
- Frontend and backend code complete

## What You Need to Do

1. Whitelist your IP in MongoDB Atlas (see step 2 above)
2. Run `npm install` (one time)
3. Run `npm run dev`
4. Sign in with Google

That's it!

## Need Help?

- See `README.md` for complete documentation
- See `PRD.md` for system architecture and features
- Check MongoDB Atlas dashboard for cluster status
- Verify Google OAuth settings in Google Cloud Console
