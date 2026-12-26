const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');

function resolvePath(input, fallback) {
  if (!input) return fallback;
  return path.isAbsolute(input) ? input : path.resolve(ROOT_DIR, input);
}

const config = {
  rootDir: ROOT_DIR,
  dataDir: DATA_DIR,
  uploadsDir: path.join(DATA_DIR, 'uploads'),
  outputsDir: path.join(DATA_DIR, 'outputs'),
  dbPath: resolvePath(process.env.DB_PATH, path.join(DATA_DIR, 'kontenkilat.db')),
  port: Number(process.env.PORT || 3000),
  tz: process.env.TZ || 'Asia/Jakarta',

  waMode: (process.env.WA_MODE || 'baileys').toLowerCase(),
  waPrefixOnly: String(process.env.WA_PREFIX_ONLY ?? 'true').toLowerCase() !== 'false',
  waBotNumber: process.env.WA_BOT_NUMBER || '',
  waAuthDir: resolvePath(process.env.WA_AUTH_DIR, path.join(DATA_DIR, 'wa-auth')),

  waApiVersion: process.env.WA_API_VERSION || 'v22.0',
  waPhoneNumberId: process.env.WA_PHONE_NUMBER_ID || '',
  waAccessToken: process.env.WA_ACCESS_TOKEN || '',
  waVerifyToken: process.env.WA_VERIFY_TOKEN || 'kontenkilat-verify-token',
  waAppSecret: process.env.WA_APP_SECRET || '',

  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-helium').trim(),

  morningCron: process.env.MORNING_CRON || '0 8 * * *',
  enableCron: String(process.env.ENABLE_CRON ?? 'true').toLowerCase() !== 'false',
};

module.exports = { config };
