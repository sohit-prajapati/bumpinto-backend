import * as logfire from '@pydantic/logfire-node';
import { NODE_ENV, LOGFIRE_TOKEN } from './env';

logfire.configure({
  token: LOGFIRE_TOKEN || undefined,
  serviceName: 'app-backend',
  serviceVersion: '1.0.0',
  environment: NODE_ENV,
  minLevel: NODE_ENV === 'production' ? 'warning' : 'debug',
  console: true,
});

type Attributes = Record<string, unknown>;

const logger = {
  debug: (message: string, attributes?: Attributes): void => logfire.debug(message, attributes),
  info:  (message: string, attributes?: Attributes): void => logfire.info(message, attributes),
  warn:  (message: string, attributes?: Attributes): void => logfire.warning(message, attributes),
  error: (message: string, attributes?: Attributes): void => logfire.error(message, attributes),
};

export default logger;

// Re-exported for call sites that want a real span (duration + attributes)
// or structured error reporting (with fingerprinting) instead of a plain log line.
export const { span, reportError, shutdown } = logfire;
