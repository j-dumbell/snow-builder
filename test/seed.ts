import { configure, Connection, createConnection } from 'snowflake-sdk';
import { Db } from '../src/db';
import { connect, execute } from '../src/sf-promise';
import { getEnvOrThrow } from '../src/utils';
import { dbName, schemaName, whName } from './config';
import {
  dbConfig,
  orderItemsRecords,
  ordersRecords,
  usersRecords,
} from './fixtures';

const createWH = `
CREATE OR REPLACE WAREHOUSE ${whName} WITH
  WAREHOUSE_SIZE = XSMALL
  AUTO_SUSPEND = 60
  INITIALLY_SUSPENDED = TRUE;
`;
const createDb = `CREATE OR REPLACE DATABASE ${dbName};`;
const createSchema = `CREATE OR REPLACE SCHEMA ${dbName}.${schemaName};`;

export const bootstrap = async (): Promise<void> => {
  configure({ logLevel: 'ERROR' });
  const conn = createConnection({
    account: getEnvOrThrow('ACCOUNT'),
    authenticator: 'PROGRAMMATIC_ACCESS_TOKEN',
    token: getEnvOrThrow('PAT'),
    role: 'ACCOUNTADMIN',
  });

  await connect(conn);
  const statements: string[] = [createWH, createDb, createSchema];
  for (const sql of statements) {
    await execute(conn, sql);
  }
};

export const seed = async (conn: Connection): Promise<void> => {
  const db = new Db(conn, dbConfig);
  await connect(conn);
  await db.createAllTables(true);
  await db.insertInto('users', usersRecords);
  await db.insertInto('orders', ordersRecords);
  await db.insertInto('order_items', orderItemsRecords);
};
