import { google } from 'googleapis';
import { getDb } from '../db/config.js';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
];

interface GoogleToken {
  _id?: string;
  access_token: string;
  refresh_token: string;
  expiry_date: number | null;
  created_at: Date;
  updated_at: Date;
}

export function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

export async function exchangeCodeForTokens(code: string): Promise<{ success: boolean; error?: string }> {
  const oauth2Client = getOAuth2Client();

  try {
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token || !tokens.refresh_token) {
      return { success: false, error: 'Missing tokens in response' };
    }

    await saveTokens(
      tokens.access_token,
      tokens.refresh_token,
      tokens.expiry_date || null
    );

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: message };
  }
}

export async function saveTokens(
  accessToken: string,
  refreshToken: string,
  expiryDate: number | null
): Promise<void> {
  const db = await getDb();
  const tokens = db.collection<GoogleToken>('google_tokens');

  const now = new Date();
  await tokens.updateOne(
    { _id: 'main' },
    {
      $set: {
        access_token: accessToken,
        refresh_token: refreshToken,
        expiry_date: expiryDate,
        updated_at: now,
      },
      $setOnInsert: {
        created_at: now,
      },
    },
    { upsert: true }
  );
}

export async function getStoredTokens(): Promise<GoogleToken | null> {
  const db = await getDb();
  const tokens = db.collection<GoogleToken>('google_tokens');

  const result = await tokens.findOne({ _id: 'main' as unknown as undefined });
  return result;
}

export async function hasValidTokens(): Promise<boolean> {
  const tokens = await getStoredTokens();
  return tokens !== null && tokens.access_token !== null;
}

export interface AuthStatus {
  connected: boolean;
  email: string | null;
}

export async function getAuthStatus(): Promise<AuthStatus> {
  const client = await getAuthenticatedClient();

  if (!client) {
    return { connected: false, email: null };
  }

  try {
    const oauth2 = google.oauth2({ version: 'v2', auth: client });
    const userInfo = await oauth2.userinfo.get();

    return {
      connected: true,
      email: userInfo.data.email || null,
    };
  } catch (error) {
    return { connected: false, email: null };
  }
}

export async function getAuthenticatedClient(): Promise<ReturnType<typeof getOAuth2Client> | null> {
  const tokens = await getStoredTokens();

  if (!tokens || !tokens.access_token || !tokens.refresh_token) {
    return null;
  }

  const oauth2Client = getOAuth2Client();

  oauth2Client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date || undefined,
  });

  const expiryDate = tokens.expiry_date;
  const bufferMs = 5 * 60 * 1000;
  const isExpired = expiryDate !== null && Date.now() >= expiryDate - bufferMs;

  if (isExpired) {
    try {
      const { credentials } = await oauth2Client.refreshAccessToken();

      if (!credentials.access_token) {
        return null;
      }

      await saveTokens(
        credentials.access_token,
        credentials.refresh_token || tokens.refresh_token,
        credentials.expiry_date || null
      );

      oauth2Client.setCredentials(credentials);
    } catch (error) {
      return null;
    }
  }

  return oauth2Client;
}
