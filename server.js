require('dotenv').config();
const express = require('express');
const axios = require('axios');
const { logDetectedUrls, getServerUrl } = require('./utils/urlDetector');
const { generateEncryptionKey, decryptTokens } = require('./utils/encryption');
const oauthRoutes = require('./routes/oauth');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple session middleware (use express-session in production)
app.use((req, res, next) => {
  req.session = req.session || {};
  next();
});

// Routes
app.use('/oauth', oauthRoutes);

/**
 * Home Route
 */
app.get('/', (req, res) => {
  const serverUrl = getServerUrl(req, PORT);
  
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>RideFlow - Upstox OAuth Integration</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
        .card { background: #f8f9fa; border: 1px solid #dee2e6; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .btn { display: inline-block; background: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 5px 10px 0; }
        .btn:hover { background: #0056b3; }
        .btn-secondary { background: #6c757d; }
        .btn-secondary:hover { background: #545b62; }
        .alert { padding: 12px; border-radius: 5px; margin: 15px 0; }
        .alert-info { background: #d1ecf1; color: #0c5460; border: 1px solid #bee5eb; }
        .alert-warning { background: #fff3cd; color: #856404; border: 1px solid #ffeaa7; }
        code { background: #f8f9fa; padding: 2px 5px; border-radius: 3px; font-family: monospace; }
        .url-display { background: #e9ecef; padding: 10px; border-radius: 5px; font-family: monospace; word-break: break-all; }
      </style>
    </head>
    <body>
      <h1>🚗 RideFlow - Upstox OAuth Integration</h1>
      
      <div class="card">
        <h2>🔐 OAuth Authentication</h2>
        <p>Connect your Upstox account to access trading APIs with auto-detected URLs for any environment.</p>
        <a href="/oauth/upstox/login" class="btn">🔗 Connect Upstox Account</a>
        <a href="/oauth/tokens" class="btn btn-secondary">📋 View Token Status</a>
      </div>

      <div class="card">
        <h3>🌐 Detected URLs</h3>
        <p><strong>Server URL:</strong></p>
        <div class="url-display">${serverUrl}</div>
        <p><strong>OAuth Login URL:</strong></p>
        <div class="url-display">${serverUrl}/oauth/upstox/login</div>
      </div>

      <div class="alert alert-info">
        <h4>📝 Setup Instructions:</h4>
        <ol>
          <li>Copy your <strong>API Key</strong> and <strong>API Secret</strong> from your Upstox app</li>
          <li>Create a <code>.env</code> file based on <code>.env.example</code></li>
          <li>Set your Upstox app's redirect URI to: <code>${serverUrl}/oauth/upstox/callback</code></li>
          <li>Click "Connect Upstox Account" above</li>
        </ol>
      </div>

      <div class="alert alert-warning">
        <h4>⚠️ Environment Setup:</h4>
        <p>Make sure your <code>.env</code> file contains:</p>
        <ul>
          <li><code>UPSTOX_API_KEY</code> - Your Upstox API key</li>
          <li><code>UPSTOX_API_SECRET</code> - Your Upstox API secret</li>
          <li><code>ENCRYPTION_KEY</code> - 32-character encryption key</li>
        </ul>
      </div>

      <div class="card">
        <h3>🛠️ API Endpoints</h3>
        <ul>
          <li><code>GET /oauth/upstox/login</code> - Start OAuth flow</li>
          <li><code>GET /oauth/upstox/callback</code> - OAuth callback</li>
          <li><code>GET /oauth/tokens</code> - View token status</li>
          <li><code>GET /api/profile</code> - Get user profile</li>
          <li><code>GET /api/holdings</code> - Get holdings</li>
          <li><code>GET /api/positions</code> - Get positions</li>
        </ul>
      </div>
    </body>
    </html>
  `);
});

/**
 * API Routes with authentication
 */

// Middleware to get access token
async function getAccessToken(req, res, next) {
  try {
    const userId = req.query.user_id || 'default_user';
    
    // Check if we have tokens stored
    const tokenStorage = req.app.locals.tokenStorage || new Map();
    const encryptedTokens = tokenStorage.get(userId);
    
    if (!encryptedTokens) {
      return res.status(401).json({
        error: 'No access token found',
        message: 'Please complete OAuth authentication first',
        oauth_url: `${getServerUrl(req, PORT)}/oauth/upstox/login`
      });
    }

    // Decrypt tokens
    const encryptionKey = process.env.ENCRYPTION_KEY;
    const tokens = decryptTokens(encryptedTokens, encryptionKey);
    
    req.accessToken = tokens.access_token;
    next();
    
  } catch (error) {
    console.error('❌ Token retrieval error:', error.message);
    res.status(500).json({
      error: 'Failed to retrieve access token',
      details: error.message
    });
  }
}

/**
 * Get User Profile
 */
app.get('/api/profile', getAccessToken, async (req, res) => {
  try {
    const response = await axios.get('https://api.upstox.com/v2/user/profile', {
      headers: {
        'Authorization': `Bearer ${req.accessToken}`,
        'Accept': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ Profile API error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: 'Failed to fetch profile',
      details: error.response?.data || error.message
    });
  }
});

/**
 * Get Holdings
 */
app.get('/api/holdings', getAccessToken, async (req, res) => {
  try {
    const response = await axios.get('https://api.upstox.com/v2/portfolio/long-term-holdings', {
      headers: {
        'Authorization': `Bearer ${req.accessToken}`,
        'Accept': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ Holdings API error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: 'Failed to fetch holdings',
      details: error.response?.data || error.message
    });
  }
});

/**
 * Get Positions
 */
app.get('/api/positions', getAccessToken, async (req, res) => {
  try {
    const response = await axios.get('https://api.upstox.com/v2/portfolio/short-term-positions', {
      headers: {
        'Authorization': `Bearer ${req.accessToken}`,
        'Accept': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ Positions API error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: 'Failed to fetch positions',
      details: error.response?.data || error.message
    });
  }
});

/**
 * Health Check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime()
  });
});

/**
 * Startup validation
 */
function validateEnvironment() {
  const required = ['UPSTOX_API_KEY', 'UPSTOX_API_SECRET'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error('❌ Missing required environment variables:', missing.join(', '));
    console.log('');
    console.log('📝 Create a .env file with:');
    missing.forEach(key => {
      console.log(`   ${key}=your_${key.toLowerCase()}_here`);
    });
    console.log('');
    process.exit(1);
  }

  // Generate encryption key if not provided
  if (!process.env.ENCRYPTION_KEY) {
    const newKey = generateEncryptionKey();
    console.log('⚠️  No ENCRYPTION_KEY found. Generated new key:');
    console.log(`   ENCRYPTION_KEY=${newKey}`);
    console.log('   Add this to your .env file!');
    console.log('');
    process.env.ENCRYPTION_KEY = newKey;
  }
}

/**
 * Start Server
 */
app.listen(PORT, () => {
  console.log('🚀 RideFlow Server Starting...');
  console.log('');
  
  // Validate environment
  validateEnvironment();
  
  // Log detected URLs
  logDetectedUrls(null, PORT);
  
  console.log(`🎉 Server running on port ${PORT}`);
  console.log('📱 Ready for OAuth authentication!');
  console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('👋 Server shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('👋 Server shutting down gracefully...');
  process.exit(0);
});