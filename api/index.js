const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { errorHandler, notFound, corsOptions } = require('../lib/utils/middleware');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API Routes
app.use('/api/auth', require('./auth'));
app.use('/api/users', require('./users'));
app.use('/api/accounts', require('./accounts'));
app.use('/api/categories', require('./categories'));
app.use('/api/transactions', require('./transactions'));
app.use('/api/budgets', require('./budgets'));
app.use('/api/dashboard', require('./dashboard'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Savvy Service API is running',
    timestamp: new Date().toISOString()
  });
});

// Root endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to Savvy Service API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      accounts: '/api/accounts',
      categories: '/api/categories',
      transactions: '/api/transactions',
      health: '/api/health'
    }
  });
});

// 404 handler
app.use('*', notFound);

// Error handler
app.use(errorHandler);

// For Vercel
module.exports = app;

// For local development
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
