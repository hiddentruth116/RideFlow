const express = require('express');
const axios = require('axios');
const { detectPublicUrl } = require('../utils/urlDetector');
const { encryptTokens, decryptTokens } = require('../utils/encryption');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// In-memory storage for demo (use a database in production)
const tokenStorage = new Map();

// File-based storage for persistence
const TOKENS_FILE = path.join(__dirname, '..', 'data', 'tokens.json');

/**
 * Load tokens from file
 */
function loadTokensFromFile() {
  try {
    if (fs.existsSync(TOKENS_FILE)) {
      const data = fs.readFileSync(TOKENS_FILE, 'utf8');
      const tokens = JSON.parse(data);
      for (const [userId, encryptedTokens] of Object.entries(tokens)) {
        tokenStorage.set(userId, encryptedTokens);
      }
      console.log('✅ Loaded existing tokens from file');
    }
  } catch (error) {
    console.error('❌ Error loading tokens from file:', error.message);
  }
}

/**
 * Save tokens to file
 */
function saveTokensToFile() {
  try {
    // Ensure data directory exists
    const dataDir = path.dirname(TOKENS_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const tokens = Object.fromEntries(tokenStorage);
    fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
    console.log('✅ Tokens saved to file');
  } catch (error) {
    console.error('❌ Error saving tokens to file:', error.message);
  }
}

// Load existing tokens on startup
loadTokensFromFile();

/**
 * OAuth Login Route - Redirect to Upstox
 */
router.get('/upstox/login', (req, res) => {
  try {
    const apiKey = process.env.UPSTOX_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({
        error: 'UPSTOX_API_KEY not configured in environment variables'
      });
    }

    // Auto-detect the redirect URI
    const redirectUri = detectPublicUrl(req, process.env.PORT || 3000);
    
    // Store state for security (optional but recommended)
    const state = Math.random().toString(36).substring(2, 15);
    req.session = req.session || {};
    req.session.oauthState = state;

    // Construct Upstox OAuth URL
    const upstoxAuthUrl = 'https://api.upstox.com/v2/login/authorization/dialog';
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: apiKey,
      redirect_uri: redirectUri,
      state: state,
      scope: 'NSE|BSE|MCX' // Modify scope as needed
    });

    const authUrl = `${upstoxAuthUrl}?${params.toString()}`;
    
    console.log('🔗 Redirecting to Upstox OAuth:');
    console.log(`   Auth URL: ${authUrl}`);
    console.log(`   Redirect URI: ${redirectUri}`);
    console.log('');

    // Redirect to Upstox for authentication
    res.redirect(authUrl);
    
  } catch (error) {
    console.error('❌ OAuth login error:', error.message);
    res.status(500).json({
      error: 'Failed to initiate OAuth login',
      details: error.message
    });
  }
});

/**
 * OAuth Callback Route - Handle Upstox redirect
 */
router.get('/upstox/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;

    // Check for OAuth errors
    if (error) {
      console.error('❌ OAuth Error:', error);
      return res.status(400).json({
        error: 'OAuth authentication failed',
        details: error
      });
    }

    // Verify state (if using sessions)
    if (req.session && req.session.oauthState && req.session.oauthState !== state) {
      console.error('❌ OAuth state mismatch');
      return res.status(400).json({
        error: 'OAuth state mismatch - possible CSRF attack'
      });
    }

    if (!code) {
      return res.status(400).json({
        error: 'No authorization code received'
      });
    }

    console.log('✅ Received OAuth callback with code:', code.substring(0, 10) + '...');

    // Exchange code for access token
    const redirectUri = detectPublicUrl(req, process.env.PORT || 3000);
    const tokenResponse = await exchangeCodeForToken(code, redirectUri);

    // Encrypt and store tokens
    const encryptionKey = process.env.ENCRYPTION_KEY;
    if (!encryptionKey) {
      throw new Error('ENCRYPTION_KEY not configured in environment variables');
    }

    const encryptedTokens = encryptTokens(tokenResponse, encryptionKey);
    
    // Store tokens (using a default user ID for demo)
    const userId = 'default_user';
    tokenStorage.set(userId, encryptedTokens);
    saveTokensToFile();

    console.log('✅ Tokens encrypted and stored successfully');

    // Return success page
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>OAuth Success - RideFlow</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }
          .success { background: #d4edda; color: #155724; padding: 15px; border-radius: 5px; margin: 20px 0; }
          .info { background: #d1ecf1; color: #0c5460; padding: 15px; border-radius: 5px; margin: 20px 0; }
          code { background: #f8f9fa; padding: 2px 5px; border-radius: 3px; }
        </style>
      </head>
      <body>
        <h1>🎉 OAuth Authentication Successful!</h1>
        <div class="success">
          <strong>✅ Success!</strong> Your Upstox account has been connected and tokens are securely stored.
        </div>
        <div class="info">
          <h3>What's Next?</h3>
          <ul>
            <li>Your access tokens are encrypted and stored securely</li>
            <li>You can now make authenticated API calls to Upstox</li>
            <li>Token expires in: <strong>${tokenResponse.expires_in || 'N/A'} seconds</strong></li>
          </ul>
        </div>
        <h3>API Endpoints:</h3>
        <ul>
          <li><code>GET /api/profile</code> - Get user profile</li>
          <li><code>GET /api/holdings</code> - Get holdings</li>
          <li><code>GET /api/positions</code> - Get positions</li>
          <li><code>POST /api/orders</code> - Place orders</li>
        </ul>
        <p><a href="/">← Back to Home</a></p>
      </body>
      </html>
    `);

  } catch (error) {
    console.error('❌ OAuth callback error:', error.message);
    res.status(500).json({
      error: 'Failed to complete OAuth authentication',
      details: error.message
    });
  }
});

/**
 * Get stored tokens (for API calls)
 */
router.get('/tokens', (req, res) => {
  try {
    const userId = req.query.user_id || 'default_user';
    const encryptedTokens = tokenStorage.get(userId);
    
    if (!encryptedTokens) {
      return res.status(404).json({
        error: 'No tokens found for this user',
        message: 'Please complete OAuth authentication first'
      });
    }

    const encryptionKey = process.env.ENCRYPTION_KEY;
    const tokens = decryptTokens(encryptedTokens, encryptionKey);
    
    // Return tokens (remove sensitive data in production)
    res.json({
      success: true,
      tokens: {
        access_token: tokens.access_token ? '***' + tokens.access_token.slice(-4) : null,
        token_type: tokens.token_type,
        expires_in: tokens.expires_in,
        encrypted_at: tokens.encrypted_at
      }
    });
    
  } catch (error) {
    console.error('❌ Token retrieval error:', error.message);
    res.status(500).json({
      error: 'Failed to retrieve tokens',
      details: error.message
    });
  }
});

/**
 * Exchange authorization code for access token
 */
async function exchangeCodeForToken(code, redirectUri) {
  try {
    const tokenUrl = 'https://api.upstox.com/v2/login/authorization/token';
    
    const requestData = {
      code: code,
      client_id: process.env.UPSTOX_API_KEY,
      client_secret: process.env.UPSTOX_API_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    };

    console.log('🔄 Exchanging code for token...');
    console.log(`   Token URL: ${tokenUrl}`);
    console.log(`   Client ID: ${process.env.UPSTOX_API_KEY}`);
    console.log(`   Redirect URI: ${redirectUri}`);

    const response = await axios.post(tokenUrl, requestData, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    console.log('✅ Token exchange successful');
    return response.data;

  } catch (error) {
    console.error('❌ Token exchange failed:', error.response?.data || error.message);
    throw new Error(`Token exchange failed: ${error.response?.data?.message || error.message}`);
  }
}

module.exports = router;