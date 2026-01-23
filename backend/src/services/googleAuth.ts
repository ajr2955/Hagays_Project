import { google } from 'googleapis';
import { query } from '../db/config.js';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.send',
];

interface GoogleToken {
  id: number;
  access_token: string;
  refresh_token: string;
  expiry_date: string;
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
  await query(
    `INSERT INTO google_tokens (id, access_token, refresh_token, expiry_date, created_at, updated_at)
     VALUES (1, $1, $2, $3, NOW(), NOW())
     ON CONFLICT (id) DO UPDATE SET
       access_token = $1,
       refresh_token = $2,
       expiry_date = $3,
       updated_at = NOW()`,
    [accessToken, refreshToken, expiryDate]
  );
}

export async function getStoredTokens(): Promise<GoogleToken | null> {
  const results = await query<GoogleToken>(
    'SELECT * FROM google_tokens WHERE id = 1'
  );
  return results[0] || null;
}

export async function hasValidTokens(): Promise<boolean> {
  const tokens = await getStoredTokens();
  return tokens !== null && tokens.access_token !== null;
}

/**
 * Token refresh utility - checks expiry and refreshes if needed.
 * Returns an authenticated OAuth2 client ready for API calls.
 * This is reusable by Calendar and Gmail services.
 */
export async function getAuthenticatedClient(): Promise<ReturnType<typeof getOAuth2Client> | null> {
  const tokens = await getStoredTokens();

  if (!tokens || !tokens.access_token || !tokens.refresh_token) {
    return null;
  }

  const oauth2Client = getOAuth2Client();

  // Set credentials on the client
  oauth2Client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date ? Number(tokens.expiry_date) : undefined,
  });

  // Check if token is expired or will expire in the next 5 minutes
  const expiryDate = tokens.expiry_date ? Number(tokens.expiry_date) : null;
  const bufferMs = 5 * 60 * 1000; // 5 minutes buffer
  const isExpired = expiryDate !== null && Date.now() >= expiryDate - bufferMs;

  if (isExpired) {
    try {
      // Use refresh_token to obtain new access_token
      const { credentials } = await oauth2Client.refreshAccessToken();

      if (!credentials.access_token) {
        return null;
      }

      // Update stored tokens after refresh
      await saveTokens(
        credentials.access_token,
        credentials.refresh_token || tokens.refresh_token, // Keep existing refresh token if not provided
        credentials.expiry_date || null
      );

      // Update client with new credentials
      oauth2Client.setCredentials(credentials);
    } catch (error) {
      // Refresh failed - token may be revoked
      return null;
    }
  }

  return oauth2Client;
}
