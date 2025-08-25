import rateLimit from 'express-rate-limit';

// Rate limiting configuration
export const limiter = rateLimit({
  windowMs: (parseInt(process.env.RATE_LIMIT_WINDOW || '15') || 15) * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100') || 100,
  message: 'Too many requests from this IP, please try again later.',
});
