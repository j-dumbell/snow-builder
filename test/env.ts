import { existsSync } from 'fs';

/** Loads `.env` into `process.env` if the file exists (Node built-in). */
export const loadEnv = (): void => {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
};
