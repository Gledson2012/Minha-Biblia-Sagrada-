const pino = require('pino');
const pinoHttp = require('pino-http');
const rateLimit = require('express-rate-limit');
const NodeCache = require('node-cache');

const defaultLogLevel = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info');

// Structured logging with Pino
const logger = pino({
  level: defaultLogLevel
});

const httpLogger = pinoHttp({
  logger,
  customSuccessMessage: (req, res) => {
    if (res.statusCode >= 200 && res.statusCode < 300) return 'Request completed';
    return undefined;
  },
  customErrorMessage: (req, res) => {
    if (res.statusCode >= 400) return `Request failed with status ${res.statusCode}`;
    return undefined;
  },
  customAttributeKeys: {
    req: 'request',
    res: 'response',
    err: 'error',
    resTime: 'responseTime'
  },
  customReceivedMessage: (req) => `Received ${req.method} ${req.url}`
});

// Rate limiting
const rateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: 'Muitas solicitações, por favor tente novamente mais tarde'
  }
});

const defaultCacheTtl = parseInt(process.env.CACHE_TTL, 10) || 300; // 5 minutes

// Cache for API responses
const cache = new NodeCache({
  stdTTL: defaultCacheTtl,
  checkperiod: 60,
  useClones: false
});

function closeCache() {
  cache.close();
}

// Cache middleware factory with path exclusions
function cacheMiddleware(ttl, options = {}) {
  const excludedPaths = options.exclude || [];
  const effectiveTtl = ttl || defaultCacheTtl;

  return (req, res, next) => {
    if (req.method !== 'GET') return next();

    const pathname = req.path || (req.originalUrl || req.url).split('?')[0];
    if (excludedPaths.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return next();
    }

    const key = `api:${req.originalUrl || req.url}`;
    const cached = cache.get(key);

    if (cached !== undefined) {
      logger.debug({ key }, 'Cache hit');
      return res.json(cached);
    }

    // Intercept res.json to cache successful responses
    const originalJson = res.json.bind(res);
    res.json = (data) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        cache.set(key, data, effectiveTtl);
        logger.debug({ key }, 'Cache set');
      }
      return originalJson(data);
    };

    next();
  };
}

module.exports = {
  logger,
  httpLogger,
  rateLimiter,
  cache,
  closeCache,
  cacheMiddleware
};
