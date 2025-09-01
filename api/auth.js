const express = require('express');
const authController = require('../lib/controllers/authController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// Public routes
router.post('/register', authController.register.bind(authController));
router.post('/login', authController.login.bind(authController));

// Protected routes
router.post('/refresh', authenticateToken, authController.refreshToken.bind(authController));
router.post('/change-password', authenticateToken, authController.changePassword.bind(authController));
router.get('/profile', authenticateToken, authController.getProfile.bind(authController));

module.exports = router;

// Login user
router.post('/login', validate(userLoginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user by email
  const result = await Database.query(
    'SELECT * FROM users WHERE email = $1 AND is_active = true',
    [email]
  );

  const user = result.rows[0];

  if (!user) {
    return res.status(401).json(error('Invalid email or password'));
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(password, user.password_hash);

  if (!isValidPassword) {
    return res.status(401).json(error('Invalid email or password'));
  }

  // Update last login
  await Database.query(
    'UPDATE users SET last_login_at = NOW() WHERE id = $1',
    [user.id]
  );

  // Generate token
  const token = generateToken(user.id);

  // Return user data (without password)
  const userData = {
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    currencyPreference: user.currency_preference,
    isActive: user.is_active,
    lastLoginAt: user.last_login_at,
    createdAt: user.created_at
  };

  res.json(success({ user: userData, token }, 'Login successful'));
}));

// Refresh token (optional - if you want to implement token refresh)
router.post('/refresh', asyncHandler(async (req, res) => {
  // This would require implementing refresh token logic
  // For now, just return an error
  res.status(501).json(error('Token refresh not implemented'));
}));

// Logout (optional - for token blacklisting if needed)
router.post('/logout', asyncHandler(async (req, res) => {
  // In a stateless JWT setup, logout is typically handled on the client side
  // You could implement token blacklisting here if needed
  res.json(success(null, 'Logged out successfully'));
}));

module.exports = router;
