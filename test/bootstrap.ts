import { bootstrap } from './seed';
import { loadEnv } from './env';

loadEnv();

bootstrap()
  .then(() => console.info('successfully bootstrapped Snowflake'))
  .catch(console.error);
