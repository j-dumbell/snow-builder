import { Expr, TInsert } from 'snow-builder';
import { conn, db } from './db';
import { users } from './schema';

// Object type for a row of `users`; nullable columns become optional.
type User = TInsert<typeof users.tSchema>;

export const run = async () => {
  const newUsers: User[] = [
    {
      user_id: 1,
      email: 'blah@gmail.com',
      is_verified: true,
      // `first_name` is nullable, so it may be omitted
    },
  ];
  await db.insertInto('users', newUsers);

  // From a select: its return type must match `User`.
  const query = db
    .selectFrom('orders', 'o')
    .select([
      'o.user_id',
      new Expr<string>(`'new_email@gmail.com'`).as('email'),
      new Expr<boolean>('true').as('is_verified'),
    ])
    .where('o.user_id', '=', 1)
    .limit(1);
  await db.insertInto('users', query);
};

const main = async () => {
  await new Promise<void>((resolve, reject) =>
    conn.connect((err) => (err ? reject(err) : resolve())),
  );
  try {
    await run();
  } finally {
    conn.destroy(() => undefined);
  }
};

if (require.main === module) {
  main().catch(console.error);
}
