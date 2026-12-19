import { Db } from 'snow-builder';
import { createConnection } from 'snowflake-sdk';
import { dbConfig } from './schema';

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`environment variable ${name} not set`);
  return value;
};

// snow-builder does not manage the connection lifecycle: connect and destroy
// it yourself (see `main` in the other examples).
export const conn = createConnection({
  account: requireEnv('ACCOUNT'),
  authenticator: 'PROGRAMMATIC_ACCESS_TOKEN',
  token: requireEnv('PAT'),
});

export const db = new Db(conn, dbConfig);
