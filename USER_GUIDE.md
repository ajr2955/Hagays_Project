# Patient Session Reminder System - User Guide

## Overview

This system automatically sends email reminders to patients before their scheduled sessions. Reminders are sent:
- **24 hours** before the session
- **2 hours** before the session

Everything is automatic - once set up correctly, you don't need to do anything manually.

---

## Step 1: Add a Patient (Admin Page)

Go to the admin page and add a new patient with the following information:

| Field | Description | Example |
|-------|-------------|---------|
| **Name** | Patient's full name (exactly as you'll use in calendar) | `John Doe` or `יוסי כהן` |
| **Email** | Patient's email address (reminders will be sent here) | `john@example.com` |
| **Phone** | Phone number (optional) | `050-1234567` |
| **Hourly Rate** | Session rate (optional) | `350` |

### Important Notes:
- The **name must match exactly** with how you write it in Google Calendar events
- The match is **case-insensitive** (John Doe = john doe = JOHN DOE)
- Hebrew names are supported

---

## Step 2: Add a Meeting in Google Calendar

Create a calendar event with the patient's name in the title. Use one of these formats:

### Format Option 1: Use a Delimiter (Recommended)

Use `-`, `:`, or `|` to separate the session type from the patient name:

```
Session - John Doe
Therapy: John Doe
Coaching | John Doe
פגישה - יוסי כהן
```

### Format Option 2: Use a Known Prefix

Start with one of these prefixes followed by the patient name:

```
Session John Doe
Individual Therapy John Doe
Couples Therapy John Doe
Coaching John Doe
```

### Adding Extra Context (Optional)

You can add context in parentheses - it will be ignored when matching:

```
Session - John Doe (Zoom)
Therapy: John Doe (in-person)
Session - יוסי כהן (קליניקה)
```

The system will extract `John Doe` or `יוסי כהן` from these titles.

---

## Step 3: Automatic Sync (No Action Required)

The system runs automatically in the background:

| Process | Frequency | What It Does |
|---------|-----------|--------------|
| **Calendar Sync** | Every 5 minutes | Fetches events from Google Calendar and matches them to patients |
| **Reminder Scheduler** | Every 5 minutes | Creates reminder notifications for upcoming sessions |
| **Email Worker** | Every 1 minute | Sends pending reminder emails |

### You don't need to do anything!

Once you:
1. Add the patient in the admin page
2. Create the calendar event with the correct format

The system will automatically:
1. Detect the calendar event
2. Match it to the patient by name
3. Schedule reminders for 24h and 2h before
4. Send the reminder emails at the scheduled times

---

## Troubleshooting

### Patient not receiving reminders?

1. **Check the name matches exactly**
   - Admin page: `John Doe`
   - Calendar event: `Session - John Doe`
   - Both must have the same spelling

2. **Check the patient is active**
   - Inactive patients won't receive reminders

3. **Check the patient's email**
   - Make sure the email address is correct

4. **Check the calendar event format**
   - Must use a delimiter (`-`, `:`, `|`) or known prefix
   - Wrong: `Meeting with John` (no delimiter or prefix)
   - Correct: `Session - John` or `Session John`

### Common Mistakes

| Wrong | Correct | Why |
|-------|---------|-----|
| `Meeting with John Doe` | `Session - John Doe` | No delimiter or prefix |
| `John Doe session` | `Session - John Doe` | Name must come AFTER delimiter |
| `Session - John` (admin has `John Doe`) | `Session - John Doe` | Name must match exactly |

---

## Summary

1. **Add patient** in admin with exact name and email
2. **Create calendar event** with format: `Session - Patient Name`
3. **That's it!** Emails are sent automatically 24h and 2h before the session

The system syncs every 5 minutes, so new calendar events will be detected within 5 minutes of creation.
