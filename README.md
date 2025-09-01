# Savvy Service - Personal Finance Management API

A serverless backend service for personal finance management built with Node.js and deployed on Vercel.

## Project Structure

```
savvy-service/
├── api/                          # Vercel API endpoints
│   ├── auth.js                  # Authentication routes
│   ├── users-new.js             # User management routes
│   ├── accounts-new.js          # Account management routes
│   ├── categories-new.js        # Category management routes
│   ├── transactions-new.js      # Transaction management routes
│   └── index-new.js             # Main API entry point
│
├── lib/                         # Core application logic
│   ├── controllers/             # Request handlers (Business logic layer)
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── accountController.js
│   │   ├── categoryController.js
│   │   └── transactionController.js
│   │
│   ├── services/               # Business logic layer
│   │   ├── authService.js
│   │   ├── userService.js
│   │   ├── accountService.js
│   │   ├── categoryService.js
│   │   └── transactionService.js
│   │
│   ├── utils/                  # Utility functions
│   │   ├── auth.js            # Authentication middleware
│   │   ├── validation.js      # Input validation schemas
│   │   └── middleware.js      # Error handling & CORS
│   │
│   └── db.js                  # Database connection
│
├── package.json
├── vercel.json                # Vercel configuration
└── README.md
```

## Architecture Overview

### Controllers (ctl)
Controllers handle HTTP requests, validate input, call appropriate services, and format responses. They contain minimal business logic and focus on request/response handling.

### Services (svc)
Services contain the core business logic and interact with the database. They are reusable and can be called from multiple controllers or other services.

### Benefits of this Architecture

1. **Separation of Concerns**: Clear separation between request handling and business logic
2. **Reusability**: Services can be reused across different controllers
3. **Testability**: Easy to unit test business logic separately from HTTP handling
4. **Maintainability**: Changes to business logic don't affect request handling and vice versa
5. **Scalability**: Easy to add new features by creating new controllers/services

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/change-password` - Change password
- `GET /api/auth/profile` - Get user profile

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `DELETE /api/users/deactivate` - Deactivate account
- `GET /api/users/stats` - Get user statistics

### Accounts
- `POST /api/accounts` - Create account
- `GET /api/accounts` - Get user accounts
- `GET /api/accounts/:id` - Get specific account
- `PUT /api/accounts/:id` - Update account
- `DELETE /api/accounts/:id` - Delete account
- `GET /api/accounts/:id/transactions` - Get account transactions

### Categories
- `POST /api/categories` - Create category
- `GET /api/categories` - Get user categories
- `GET /api/categories/default` - Get default categories
- `GET /api/categories/:id` - Get specific category
- `PUT /api/categories/:id` - Update category
- `PATCH /api/categories/:id/archive` - Archive category
- `GET /api/categories/:id/transactions` - Get category transactions

### Transactions
- `POST /api/transactions` - Create transaction
- `GET /api/transactions` - Get transactions (with filters)
- `GET /api/transactions/summary` - Get transaction summary
- `GET /api/transactions/breakdown` - Get category breakdown
- `GET /api/transactions/:id` - Get specific transaction
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction

## Environment Variables

```env
# Database
POSTGRES_URL=your_postgres_connection_string

# JWT
JWT_SECRET=your_jwt_secret_key

# Development Database (optional)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=savvy_db
DB_USER=postgres
DB_PASSWORD=your_password
```

## Database Schema

The application uses PostgreSQL with the following main tables:
- `users` - User accounts and preferences
- `accounts` - Financial accounts (checking, savings, etc.)
- `categories` - Income/expense categories
- `transactions` - Financial transactions
- `budgets` - Budget management
- `savings_goals` - Savings goals tracking
- `recurring_transactions` - Recurring income/expenses
- `insights` - AI-generated insights
- `spending_patterns` - Spending pattern analysis
- `spending_anomalies` - Unusual spending detection

## Deployment

This project is configured for deployment on Vercel:

1. Push to GitHub
2. Connect repository to Vercel
3. Set environment variables in Vercel dashboard
4. Deploy automatically on push to main branch

## Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Deploy to Vercel
npm run deploy
```

## MVP Features (Must-Have)

### 1. Transaction Management ✅
- **Add Transaction**: Record income/expense with category, amount, date, and optional notes
- **View All Transactions**: Display transaction history sorted by date
- **Delete Transaction**: Remove incorrect transactions

### 2. Dashboard Summary ✅
- **Monthly Overview**: Show total income, expenses, and balance for current month
- **Recent Transactions**: Display latest transactions
- **Category Breakdown**: Visual breakdown by categories
- **Account Balances**: Current balance of all accounts

### 3. User Authentication ✅
- **Register/Login**: Secure user accounts with JWT authentication
- **Profile Management**: Update user information and preferences

### 4. Pre-built Categories ✅
- **Default Categories**: Ready-to-use income and expense categories in Thai
- **Custom Categories**: Users can create their own categories

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/change-password` - Change password
- `GET /api/auth/profile` - Get user profile

### Dashboard
- `GET /api/dashboard` - Get monthly dashboard summary
- `GET /api/dashboard/trend` - Get monthly trend data
- `GET /api/dashboard/stats` - Get quick statistics
- `GET /api/dashboard/top-categories` - Get top spending categories

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `DELETE /api/users/deactivate` - Deactivate account
- `GET /api/users/stats` - Get user statistics

### Accounts
- `POST /api/accounts` - Create account
- `GET /api/accounts` - Get user accounts with balances
- `GET /api/accounts/:id` - Get specific account
- `PUT /api/accounts/:id` - Update account
- `DELETE /api/accounts/:id` - Delete account
- `GET /api/accounts/:id/transactions` - Get account transactions

### Categories
- `POST /api/categories` - Create category
- `GET /api/categories` - Get user categories (includes defaults)
- `GET /api/categories/default` - Get default categories only
- `GET /api/categories/:id` - Get specific category
- `PUT /api/categories/:id` - Update category
- `PATCH /api/categories/:id/archive` - Archive category
- `GET /api/categories/:id/transactions` - Get category transactions

### Transactions
- `POST /api/transactions` - Create transaction ⭐ **MVP Core**
- `GET /api/transactions` - Get transactions with filters ⭐ **MVP Core**
- `GET /api/transactions/summary` - Get transaction summary
- `GET /api/transactions/breakdown` - Get category breakdown
- `GET /api/transactions/:id` - Get specific transaction
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction ⭐ **MVP Core**

### Budgets
- `POST /api/budgets` - Create budget
- `GET /api/budgets` - Get user budgets
- `GET /api/budgets/overview` - Get budget overview
- `GET /api/budgets/:id` - Get specific budget
- `PUT /api/budgets/:id` - Update budget
- `DELETE /api/budgets/:id` - Delete budget

## Response Format

All API responses follow this standard format:

```json
{
  "success": true/false,
  "data": {}, // Response data
  "message": "Success/Error message"
}
```

## Error Handling

The API includes comprehensive error handling:
- Input validation errors
- Authentication errors
- Database constraint violations
- Server errors
- Custom business logic errors

## Security Features

- JWT token-based authentication
- Password hashing with bcrypt
- CORS configuration
- Helmet for security headers
- Input validation and sanitization
- SQL injection prevention
