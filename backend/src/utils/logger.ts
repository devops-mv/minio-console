import winston from 'winston';
import chalk from 'chalk';

const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
  // winston.format.colorize()
);

export const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: logFormat,
  defaultMeta: { service: 'backend' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// Custom format for console with red metadata
const consoleFormat = winston.format.printf(({ level, message, timestamp, service, ...meta }) => {
  const metaString = Object.keys(meta).length > 0 ? JSON.stringify(meta) : '';
  
  // Format timestamp as hh:mm:ss PM
  const date = new Date(timestamp as string);
  const formattedTime = date.toLocaleTimeString('en-US', {
    hour12: true,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  
  const timestampString = chalk.blue(formattedTime);
  const serviceString = chalk.magenta(service);
  return `${timestampString} ${serviceString} ${level}: ${message} ${metaString}`;
});

// If we're not in production, log to the console with a custom format
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      consoleFormat
    )
  }));
}

export const auditLogger = winston.createLogger({
  level: 'info',
  format: logFormat,
  defaultMeta: { service: 'audit' },
  transports: [
    new winston.transports.File({ filename: 'logs/audit.log' }),
  ],
});

export const logAuditEvent = (action: string, resource: string, user: string, details?: any) => {
  auditLogger.info('Audit event', {
    action,
    resource,
    user,
    timestamp: new Date().toISOString(),
    details,
  });
};
