const Joi = require('joi');

// User validation schemas
const userRegistrationSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  displayName: Joi.string().min(2).max(100).optional(),
  currencyPreference: Joi.string().length(3).default('THB')
});

const userLoginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const userUpdateSchema = Joi.object({
  displayName: Joi.string().min(2).max(100).optional(),
  currencyPreference: Joi.string().length(3).optional()
});

// Account validation schemas
const accountSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  type: Joi.string().valid('checking', 'savings', 'credit', 'investment', 'cash').required(),
  initialBalance: Joi.number().default(0)
});

const accountUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  type: Joi.string().valid('checking', 'savings', 'credit', 'investment', 'cash').optional()
});

// Category validation schemas
const categorySchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  type: Joi.string().valid('income', 'expense').required(),
  iconName: Joi.string().max(50).optional(),
  colorHex: Joi.string().pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).optional()
});

const categoryUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  iconName: Joi.string().max(50).optional(),
  colorHex: Joi.string().pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).optional(),
  isArchived: Joi.boolean().optional()
});

// Transaction validation schemas
const transactionSchema = Joi.object({
  categoryId: Joi.string().uuid().required(),
  accountId: Joi.string().uuid().required(),
  amount: Joi.number().greater(0).required(),
  type: Joi.string().valid('income', 'expense').required(),
  note: Joi.string().max(500).optional().allow(''),
  transactionDate: Joi.date().required()
});

const transactionUpdateSchema = Joi.object({
  categoryId: Joi.string().uuid().optional(),
  accountId: Joi.string().uuid().optional(),
  amount: Joi.number().greater(0).optional(),
  type: Joi.string().valid('income', 'expense').optional(),
  note: Joi.string().max(500).optional().allow(''),
  transactionDate: Joi.date().optional()
});

// Budget validation schemas
const budgetSchema = Joi.object({
  categoryId: Joi.string().uuid().required(),
  amount: Joi.number().greater(0).required(),
  period: Joi.string().valid('monthly', 'yearly').required(),
  startDate: Joi.date().required(),
  endDate: Joi.date().optional()
});

const budgetUpdateSchema = Joi.object({
  amount: Joi.number().greater(0).optional(),
  period: Joi.string().valid('monthly', 'yearly').optional(),
  startDate: Joi.date().optional(),
  endDate: Joi.date().optional(),
  isActive: Joi.boolean().optional()
});

// Savings Goal validation schemas
const savingsGoalSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  targetAmount: Joi.number().greater(0).required(),
  targetDate: Joi.date().optional()
});

const savingsGoalUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  targetAmount: Joi.number().greater(0).optional(),
  targetDate: Joi.date().optional(),
  status: Joi.string().valid('active', 'completed', 'paused').optional()
});

// Goal Deposit validation schemas
const goalDepositSchema = Joi.object({
  goalId: Joi.string().uuid().required(),
  accountId: Joi.string().uuid().required(),
  amount: Joi.number().greater(0).required(),
  depositDate: Joi.date().required()
});

// Recurring Transaction validation schemas
const recurringTransactionSchema = Joi.object({
  categoryId: Joi.string().uuid().required(),
  accountId: Joi.string().uuid().required(),
  amount: Joi.number().greater(0).required(),
  type: Joi.string().valid('income', 'expense').required(),
  note: Joi.string().max(500).optional().allow(''),
  frequency: Joi.string().valid('daily', 'weekly', 'monthly', 'yearly').required(),
  startDate: Joi.date().required(),
  endDate: Joi.date().optional(),
  autoExecute: Joi.boolean().default(false),
  remainingExecutions: Joi.number().integer().min(0).optional()
});

const recurringTransactionUpdateSchema = Joi.object({
  categoryId: Joi.string().uuid().optional(),
  accountId: Joi.string().uuid().optional(),
  amount: Joi.number().greater(0).optional(),
  type: Joi.string().valid('income', 'expense').optional(),
  note: Joi.string().max(500).optional().allow(''),
  frequency: Joi.string().valid('daily', 'weekly', 'monthly', 'yearly').optional(),
  startDate: Joi.date().optional(),
  endDate: Joi.date().optional(),
  isActive: Joi.boolean().optional(),
  autoExecute: Joi.boolean().optional(),
  remainingExecutions: Joi.number().integer().min(0).optional()
});

// Common validation schemas
const uuidSchema = Joi.string().uuid().required();
const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const dateRangeSchema = Joi.object({
  startDate: Joi.date().required(),
  endDate: Joi.date().required()
}).custom((value, helpers) => {
  if (value.startDate >= value.endDate) {
    return helpers.error('date.endBeforeStart');
  }
  return value;
});

// Validation middleware
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errorDetails = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid input data',
        details: errorDetails
      });
    }

    req[property] = value;
    next();
  };
};

module.exports = {
  // Schemas
  userRegistrationSchema,
  userLoginSchema,
  userUpdateSchema,
  accountSchema,
  accountUpdateSchema,
  categorySchema,
  categoryUpdateSchema,
  transactionSchema,
  transactionUpdateSchema,
  budgetSchema,
  budgetUpdateSchema,
  savingsGoalSchema,
  savingsGoalUpdateSchema,
  goalDepositSchema,
  recurringTransactionSchema,
  recurringTransactionUpdateSchema,
  uuidSchema,
  paginationSchema,
  dateRangeSchema,
  
  // Middleware
  validate
};
