const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class AuthService {
  async register(userData) {
    const { email, password, display_name, currency_preference = 'THB' } = userData;
    
    // Check if user already exists
    const existingUser = await db.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    
    if (existingUser.rows.length > 0) {
      throw new Error('User already exists');
    }
    
    // Hash password
    const password_hash = await bcrypt.hash(password, 12);
    
    // Insert new user
    const result = await db.query(
      `INSERT INTO users (id, email, password_hash, display_name, currency_preference)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, display_name, currency_preference, created_at`,
      [uuidv4(), email, password_hash, display_name, currency_preference]
    );
    
    const user = result.rows[0];
    const token = this.generateToken(user.id);
    
    return { user, token };
  }

  async login(credentials) {
    const { email, password } = credentials;
    
    // Find user
    const result = await db.query(
      `SELECT id, email, password_hash, display_name, currency_preference, is_active
       FROM users WHERE email = $1`,
      [email]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Invalid credentials');
    }
    
    const user = result.rows[0];
    
    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }
    
    // Verify password
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      throw new Error('Invalid credentials');
    }
    
    // Update last login
    await db.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );
    
    const token = this.generateToken(user.id);
    
    // Remove password_hash from response
    delete user.password_hash;
    
    return { user, token };
  }

  async refreshToken(userId) {
    const result = await db.query(
      'SELECT id, email, display_name, currency_preference FROM users WHERE id = $1 AND is_active = true',
      [userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }
    
    const user = result.rows[0];
    const token = this.generateToken(user.id);
    
    return { user, token };
  }

  generateToken(userId) {
    return jwt.sign(
      { userId },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
  }

  verifyToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  async changePassword(userId, oldPassword, newPassword) {
    // Get current password
    const result = await db.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }
    
    const user = result.rows[0];
    
    // Verify old password
    const isValid = await bcrypt.compare(oldPassword, user.password_hash);
    if (!isValid) {
      throw new Error('Current password is incorrect');
    }
    
    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 12);
    
    // Update password
    await db.query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [newPasswordHash, userId]
    );
    
    return { message: 'Password changed successfully' };
  }
}

module.exports = new AuthService();
