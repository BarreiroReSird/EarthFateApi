require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

if (
    isProduction &&
    (!process.env.JWT_SECRET ||
        process.env.JWT_SECRET === 'super_secret_earth_fate_key_change_in_production')
) {
    throw new Error(
        'FATAL SECURITY ERROR: JWT_SECRET environment variable is missing or uses fallback in production!',
    );
}

const CORS_ORIGINS = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

// Production requires exact https origins; fail at boot instead of silently
// shipping a CORS setup that never matches.
if (isProduction) {
    if (CORS_ORIGINS.length === 0) {
        throw new Error(
            'FATAL SECURITY ERROR: CORS_ORIGIN must list the allowed origins in production, e.g. https://your-frontend.com. A wildcard ("*") is not allowed!',
        );
    }

    for (const origin of CORS_ORIGINS) {
        // A wildcard parses as a URL but never matches an Origin header.
        if (origin.includes('*')) {
            throw new Error(
                `FATAL SECURITY ERROR: CORS_ORIGIN entry "${origin}" is a pattern. List each origin in full, e.g. https://game.example.com,https://www.example.com`,
            );
        }

        let parsed;
        try {
            parsed = new URL(origin);
        } catch {
            throw new Error(
                `FATAL SECURITY ERROR: CORS_ORIGIN entry "${origin}" is not a valid origin, e.g. https://your-frontend.com`,
            );
        }

        // Must be a bare https origin, or CORS will never match it.
        if (parsed.protocol !== 'https:') {
            throw new Error(
                `FATAL SECURITY ERROR: CORS_ORIGIN entry "${origin}" must use https in production!`,
            );
        }

        if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
            throw new Error(
                `FATAL SECURITY ERROR: CORS_ORIGIN entry "${origin}" must be a bare origin with no path, query or fragment!`,
            );
        }
    }
}

const parsedSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10);
const saltRounds =
    !isNaN(parsedSaltRounds) && parsedSaltRounds >= 10 ? parsedSaltRounds : isProduction ? 12 : 10;

const parseMaxRequests = (envKey, fallback) => {
    const parsed = parseInt(process.env[envKey], 10);
    return !isNaN(parsed) && parsed > 0 ? parsed : fallback;
};

// Must match the real proxy count, or clients share one rate-limit bucket.
const parseTrustProxy = () => {
    const raw = process.env.TRUST_PROXY;
    if (raw === undefined || raw === '' || raw === 'false') return false;

    const parsed = parseInt(raw, 10);
    return !isNaN(parsed) && parsed >= 0 ? parsed : false;
};

const parseBooleanEnv = (envKey, fallback) => {
    const raw = process.env[envKey];
    if (raw === undefined || raw === '') return fallback;

    return raw.toLowerCase() === 'true';
};

module.exports = {
    PORT: process.env.PORT || 3000,
    IS_PRODUCTION: isProduction,
    API_PREFIX: '/api/v1',
    CORS_ORIGIN: process.env.CORS_ORIGIN,
    CORS_ORIGINS,
    TRUST_PROXY: parseTrustProxy(),
    JWT_SECRET: process.env.JWT_SECRET || 'super_secret_earth_fate_key_change_in_production',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
    BCRYPT_SALT_ROUNDS: saltRounds,
    EXPRESS_JSON_LIMIT: '10kb',
    // Google Sheets is the datastore; utils/store.js is the only file that talks to it.
    GOOGLE_SHEET_ID: process.env.GOOGLE_SHEET_ID || '',
    GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
    GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY || '',
    GOOGLE_SERVICE_ACCOUNT_JSON: process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '',
    DEFAULT_MONSTER: {
        id: 'monster_1',
        name: 'Dragon',
        atk: 15,
        intelligence: 15,
        health: 75,
        isMonster: true,
        img: 'dragon.png',
        idPlayer: 'npc',
    },
    LIMITS: {
        USER_CREDENTIALS: {
            MIN_USERNAME_LENGTH: 3,
            MAX_USERNAME_LENGTH: 30,
            MIN_PASSWORD_LENGTH: 8,
        },
        CHARACTER_NAME: {
            MIN_LENGTH: 2,
            MAX_LENGTH: 30,
        },
        CHARACTER_STATS: {
            MIN_ATK: 0,
            MAX_ATK: 100,
            MIN_INT: 0,
            MAX_INT: 100,
            MIN_HEALTH: 1,
            MAX_HEALTH: 500,
        },
        RESOURCE_ID: {
            MAX_LENGTH: 64,
        },
    },
    RATE_LIMITS: {
        GENERAL: {
            WINDOW_MS: 15 * 60 * 1000,
            MAX_REQUESTS: parseMaxRequests('RATE_LIMIT_GENERAL_MAX', 300),
        },
        AUTH: {
            WINDOW_MS: 15 * 60 * 1000,
            MAX_REQUESTS: parseMaxRequests('RATE_LIMIT_AUTH_MAX', 10),
        },
    },
    HSTS: {
        MAX_AGE: 15552000,
        // Off by default: both options are hard to undo once deployed.
        INCLUDE_SUBDOMAINS: parseBooleanEnv('HSTS_INCLUDE_SUBDOMAINS', false),
        PRELOAD: parseBooleanEnv('HSTS_PRELOAD', false),
    },
};
