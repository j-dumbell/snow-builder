import { conn, db } from './db';

// Return types are inferred from the selected columns: hover over `row` and
// `totals` in your editor.
export const run = async () => {
  const row = await db
    .selectFrom('users', 'u')
    .innerJoin('orders', 'o', 'u.user_id', 'o.user_id')
    .select(['u.user_id', 'u.email', 'u.is_verified', 'o.order_date'])
    .where('u.user_id', '=', 1)
    .limit(10)
    .findOne();

  const totals = await db
    .selectFrom('users', 'u')
    .innerJoin('orders', 'o', 'u.user_id', 'o.user_id')
    .select((f) => ['u.user_id', f.sum('o.total').as('user_total')])
    .where('u.is_verified', '=', true)
    .groupBy('u.user_id')
    .orderBy((f) => [f.s('u.user_id').asc()])
    .limit(10)
    .findMany();

  return { row, totals };
};

const main = async () => {
  await new Promise<void>((resolve, reject) =>
    conn.connect((err) => (err ? reject(err) : resolve())),
  );
  try {
    console.log(await run());
  } finally {
    conn.destroy(() => undefined);
  }
};

if (require.main === module) {
  main().catch(console.error);
}
