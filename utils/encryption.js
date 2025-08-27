const crypto = require('crypto');

// Encryption configuration
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16; // 128 bits
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

/**
 * Generate a secure encryption key from a password/secret
 */
function deriveKey(secret, salt) {
  return crypto.pbkdf2Sync(secret, salt, 100000, KEY_LENGTH, 'sha512');
}

/**
 * Encrypt sensitive data (like access tokens)
 */
function encrypt(text, secret) {
  try {
    if (!text || !secret) {
      throw new Error('Text and secret are required for encryption');
    }

    // Generate random salt and IV
    const salt = crypto.randomBytes(SALT_LENGTH);
    const iv = crypto.randomBytes(IV_LENGTH);
    
    // Derive key from secret
    const key = deriveKey(secret, salt);
    
    // Create cipher
    const cipher = crypto.createCipher(ALGORITHM, key, { iv });
    
    // Encrypt the text
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Get the authentication tag
    const tag = cipher.getAuthTag();
    
    // Combine salt, iv, tag, and encrypted data
    const result = {
      salt: salt.toString('hex'),
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      encrypted: encrypted
    };
    
    return JSON.stringify(result);
  } catch (error) {
    console.error('Encryption error:', error.message);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypt sensitive data
 */
function decrypt(encryptedData, secret) {
  try {
    if (!encryptedData || !secret) {
      throw new Error('Encrypted data and secret are required for decryption');
    }

    // Parse the encrypted data
    const data = JSON.parse(encryptedData);
    const { salt, iv, tag, encrypted } = data;
    
    // Convert from hex
    const saltBuffer = Buffer.from(salt, 'hex');
    const ivBuffer = Buffer.from(iv, 'hex');
    const tagBuffer = Buffer.from(tag, 'hex');
    
    // Derive key from secret
    const key = deriveKey(secret, saltBuffer);
    
    // Create decipher
    const decipher = crypto.createDecipher(ALGORITHM, key, { iv: ivBuffer });
    decipher.setAuthTag(tagBuffer);
    
    // Decrypt the data
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error.message);
    throw new Error('Failed to decrypt data');
  }
}

/**
 * Generate a secure random encryption key
 */
function generateEncryptionKey() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Encrypt Upstox tokens for secure storage
 */
function encryptTokens(tokens, secret) {
  const tokenData = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token || null,
    expires_in: tokens.expires_in || null,
    token_type: tokens.token_type || 'Bearer',
    encrypted_at: new Date().toISOString()
  };
  
  return encrypt(JSON.stringify(tokenData), secret);
}

/**
 * Decrypt Upstox tokens from storage
 */
function decryptTokens(encryptedTokens, secret) {
  const decryptedData = decrypt(encryptedTokens, secret);
  return JSON.parse(decryptedData);
}

module.exports = {
  encrypt,
  decrypt,
  generateEncryptionKey,
  encryptTokens,
  decryptTokens
};