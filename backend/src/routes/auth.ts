import { Router, Request, Response } from 'express';
import { getAuthUrl, exchangeCodeForTokens, getAuthStatus } from '../services/googleAuth.js';

const router = Router();

// GET /api/auth/status - Check Google auth connection status
router.get('/status', async (_req: Request, res: Response) => {
  const status = await getAuthStatus();
  res.json(status);
});

// GET /api/auth/google/url - Get OAuth URL for popup flow
router.get('/google/url', (_req: Request, res: Response) => {
  const authUrl = getAuthUrl();
  res.json({ url: authUrl });
});

// GET /api/auth/google - Redirect to Google OAuth consent screen (legacy)
router.get('/google', (_req: Request, res: Response) => {
  const authUrl = getAuthUrl();
  res.redirect(authUrl);
});

// GET /api/auth/google/callback - Handle OAuth callback
// Returns HTML that closes the popup and notifies the parent window
router.get('/google/callback', async (req: Request, res: Response) => {
  const code = req.query.code as string;

  if (!code) {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>Authentication Failed</title></head>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'GOOGLE_AUTH_ERROR', error: 'Missing authorization code' }, '*');
              window.close();
            } else {
              document.body.innerHTML = '<h2>Error: Missing authorization code</h2><p>Please close this window and try again.</p>';
            }
          </script>
        </body>
      </html>
    `);
    return;
  }

  const result = await exchangeCodeForTokens(code);

  if (result.success) {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>Authentication Successful</title></head>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS' }, '*');
              window.close();
            } else {
              document.body.innerHTML = '<h2>Successfully connected to Google!</h2><p>You can close this window.</p>';
            }
          </script>
        </body>
      </html>
    `);
  } else {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>Authentication Failed</title></head>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'GOOGLE_AUTH_ERROR', error: '${result.error?.replace(/'/g, "\\'")}' }, '*');
              window.close();
            } else {
              document.body.innerHTML = '<h2>Authentication Failed</h2><p>${result.error}</p><p>Please close this window and try again.</p>';
            }
          </script>
        </body>
      </html>
    `);
  }
});

export default router;
