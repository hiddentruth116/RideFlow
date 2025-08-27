/**
 * Auto-detects the correct public URL for OAuth redirects
 * Supports localhost, Replit, Codespaces, Gitpod, and other cloud IDEs
 */

function detectPublicUrl(req, port = 3000) {
  // If REDIRECT_URI is explicitly set in environment, use it
  if (process.env.REDIRECT_URI) {
    return process.env.REDIRECT_URI;
  }

  // Get the base URL from the request if available
  if (req && req.get('host')) {
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
    const host = req.get('host');
    return `${protocol}://${host}/oauth/upstox/callback`;
  }

  // Auto-detect based on environment variables
  let baseUrl;

  // Replit detection
  if (process.env.REPL_SLUG && process.env.REPL_OWNER) {
    baseUrl = `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;
  }
  // GitHub Codespaces detection
  else if (process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
    baseUrl = `https://${process.env.CODESPACE_NAME}-${port}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`;
  }
  // Gitpod detection
  else if (process.env.GITPOD_WORKSPACE_URL) {
    const workspaceUrl = process.env.GITPOD_WORKSPACE_URL;
    baseUrl = workspaceUrl.replace('https://', `https://${port}-`);
  }
  // Railway detection
  else if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    baseUrl = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  }
  // Render detection
  else if (process.env.RENDER_EXTERNAL_URL) {
    baseUrl = process.env.RENDER_EXTERNAL_URL;
  }
  // Heroku detection
  else if (process.env.DYNO && process.env.APP_NAME) {
    baseUrl = `https://${process.env.APP_NAME}.herokuapp.com`;
  }
  // Vercel detection
  else if (process.env.VERCEL_URL) {
    baseUrl = `https://${process.env.VERCEL_URL}`;
  }
  // Netlify detection
  else if (process.env.NETLIFY && process.env.URL) {
    baseUrl = process.env.URL;
  }
  // Default to localhost
  else {
    baseUrl = `http://localhost:${port}`;
  }

  return `${baseUrl}/oauth/upstox/callback`;
}

function getServerUrl(req, port = 3000) {
  // Get the base URL without the callback path
  const fullRedirectUri = detectPublicUrl(req, port);
  return fullRedirectUri.replace('/oauth/upstox/callback', '');
}

function logDetectedUrls(req, port = 3000) {
  const redirectUri = detectPublicUrl(req, port);
  const serverUrl = getServerUrl(req, port);
  
  console.log('🌐 URL Detection Results:');
  console.log(`   Server URL: ${serverUrl}`);
  console.log(`   OAuth Redirect URI: ${redirectUri}`);
  console.log('');
  
  // Environment detection logs
  if (process.env.REPL_SLUG) {
    console.log('🔧 Environment: Replit');
  } else if (process.env.CODESPACE_NAME) {
    console.log('🔧 Environment: GitHub Codespaces');
  } else if (process.env.GITPOD_WORKSPACE_URL) {
    console.log('🔧 Environment: Gitpod');
  } else if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    console.log('🔧 Environment: Railway');
  } else if (process.env.RENDER_EXTERNAL_URL) {
    console.log('🔧 Environment: Render');
  } else if (process.env.DYNO) {
    console.log('🔧 Environment: Heroku');
  } else if (process.env.VERCEL_URL) {
    console.log('🔧 Environment: Vercel');
  } else if (process.env.NETLIFY) {
    console.log('🔧 Environment: Netlify');
  } else {
    console.log('🔧 Environment: Local development');
  }
  
  console.log('');
  console.log('📝 Instructions:');
  console.log(`   1. Visit: ${serverUrl}/oauth/upstox/login`);
  console.log(`   2. Make sure your Upstox app redirect URI is set to: ${redirectUri}`);
  console.log('');
}

module.exports = {
  detectPublicUrl,
  getServerUrl,
  logDetectedUrls
};