import { Router, Request, Response } from 'express';
import { getAuthUrl, exchangeCodeForTokens } from '../services/googleAuth.js';

const router = Router();

// GET /api/auth/google - Redirect to Google OAuth consent screen
router.get('/google', (_req: Request, res: Response) => {
  const authUrl = getAuthUrl();
  res.redirect(authUrl);
});

// GET /api/auth/google/callback - Handle OAuth callback
router.get('/google/callback', async (req: Request, res: Response) => {
  const code = req.query.code as string;

  if (!code) {
    res.status(400).json({ success: false, error: 'Missing authorization code' });
    return;
  }

  const result = await exchangeCodeForTokens(code);

  if (result.success) {
    res.json({ success: true, message: 'Google authentication successful' });
  } else {
    res.status(500).json({ success: false, error: result.error });
  }
});

export default router;
