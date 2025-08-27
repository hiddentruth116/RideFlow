# 🚗 RideFlow

A Node.js application with **auto-detecting Upstox OAuth integration** that works seamlessly across different environments (localhost, Replit, Codespaces, Gitpod, Railway, Heroku, etc.).

## ✨ Features

- 🌐 **Auto URL Detection**: Automatically detects the correct public URL for OAuth redirects
- 🔐 **Secure Token Storage**: Encrypts and stores access tokens securely
- 🚀 **Multi-Environment Support**: Works on localhost, Replit, Codespaces, Gitpod, and more
- 📱 **Ready-to-Use API Endpoints**: Pre-built endpoints for common Upstox operations
- 🎯 **Zero Configuration**: Minimal setup required, auto-generates encryption keys

## 🚀 Quick Start

### 1. Environment Setup

Copy the environment template:
```bash
cp .env.example .env
```

Fill in your Upstox credentials in `.env`:
```env
UPSTOX_API_KEY=your_upstox_api_key_here
UPSTOX_API_SECRET=your_upstox_api_secret_here
ENCRYPTION_KEY=your_32_character_encryption_key_here
```

> **Generate an encryption key:**
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Upstox App

1. Log into your [Upstox Developer Console](https://upstox.com/developer)
2. Create a new app or edit existing one
3. Set the **Redirect URI** to: `[YOUR_APP_URL]/oauth/upstox/callback`

The app will auto-detect your URL and display it when you start the server.

### 4. Start the Server

```bash
npm start
```

### 5. Authenticate

1. Open your browser and go to the displayed server URL
2. Click "Connect Upstox Account"
3. Complete the OAuth flow

## 🌐 Environment Auto-Detection

The app automatically detects the correct URLs for various platforms:

| Platform | Detection Method | Example URL |
|----------|------------------|-------------|
| **Localhost** | `http://localhost:3000` | `http://localhost:3000` |
| **Replit** | `REPL_SLUG` + `REPL_OWNER` | `https://myapp.username.repl.co` |
| **Codespaces** | `CODESPACE_NAME` + port | `https://myspace-3000.githubpreview.dev` |
| **Gitpod** | `GITPOD_WORKSPACE_URL` | `https://3000-myworkspace.gitpod.io` |
| **Railway** | `RAILWAY_PUBLIC_DOMAIN` | `https://myapp.railway.app` |
| **Heroku** | `APP_NAME` | `https://myapp.herokuapp.com` |
| **Render** | `RENDER_EXTERNAL_URL` | `https://myapp.onrender.com` |

## 📡 API Endpoints

### OAuth Endpoints
- `GET /oauth/upstox/login` - Start OAuth flow
- `GET /oauth/upstox/callback` - OAuth callback handler
- `GET /oauth/tokens` - View token status

### Trading API Endpoints
- `GET /api/profile` - Get user profile
- `GET /api/holdings` - Get portfolio holdings
- `GET /api/positions` - Get current positions

### Utility Endpoints
- `GET /health` - Health check
- `GET /` - Home page with setup instructions

## 🔧 Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `UPSTOX_API_KEY` | ✅ | Your Upstox API key |
| `UPSTOX_API_SECRET` | ✅ | Your Upstox API secret |
| `ENCRYPTION_KEY` | ✅ | 32-character hex string for token encryption |
| `PORT` | ❌ | Server port (default: 3000) |
| `REDIRECT_URI` | ❌ | Override auto-detection |
| `NODE_ENV` | ❌ | Environment mode |

### Manual Override

If auto-detection doesn't work for your setup, manually set the redirect URI:

```env
REDIRECT_URI=https://yourdomain.com/oauth/upstox/callback
```

## 🔐 Security Features

- **Token Encryption**: All access tokens are encrypted using AES-256-GCM
- **Secure Storage**: Tokens are stored encrypted both in memory and on disk
- **State Validation**: OAuth state parameter validation prevents CSRF attacks
- **Environment Isolation**: Different encryption keys per environment

## 🛠️ Development

### Project Structure

```
rideflow/
├── server.js              # Main server file
├── routes/
│   └── oauth.js           # OAuth routes
├── utils/
│   ├── urlDetector.js     # URL auto-detection logic
│   └── encryption.js      # Token encryption utilities
├── data/                  # Token storage (auto-created)
├── package.json
├── .env.example
└── README.md
```

### Adding New API Endpoints

```javascript
app.get('/api/orders', getAccessToken, async (req, res) => {
  try {
    const response = await axios.get('https://api.upstox.com/v2/order/retrieve-all', {
      headers: {
        'Authorization': `Bearer ${req.accessToken}`,
        'Accept': 'application/json'
      }
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});
```

## 🐛 Troubleshooting

### Common Issues

**❌ "UPSTOX_API_KEY not configured"**
- Make sure your `.env` file exists and contains your API credentials

**❌ "OAuth state mismatch"**
- Clear your browser cookies and try again
- Ensure your system clock is correct

**❌ "Token exchange failed"**
- Verify your API secret is correct
- Check that the redirect URI in Upstox matches exactly

**❌ "Failed to decrypt data"**
- The encryption key may have changed
- Delete the `data/tokens.json` file and re-authenticate

### Debug Mode

Enable detailed logging:
```bash
NODE_ENV=development npm start
```

## 📚 Upstox API Documentation

- [Upstox API v2 Documentation](https://upstox.com/developer/documentation)
- [OAuth 2.0 Flow](https://upstox.com/developer/documentation/v2/oauth)
- [Available Endpoints](https://upstox.com/developer/documentation/v2)

## 📄 License

MIT License - feel free to use this in your projects!

---

**🎯 Ready to trade programmatically? Start your server and visit the home page for step-by-step instructions!**