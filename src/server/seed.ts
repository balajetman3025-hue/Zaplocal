import { db } from './db.ts';

export async function seedDatabase(): Promise<void> {
  // Remove legacy seeded demo accounts if present so only real registered users remain
  const demoEmails = [
    'rahul@zaplocal.demo',
    'priya@zaplocal.demo',
    'shop@zaplocal.demo',
    'bakery@zaplocal.demo',
    'driver@zaplocal.demo',
    'arjun.driver@zaplocal.demo',
  ];

  const existingDemo = await db.all<{ id: string }>(
    `SELECT id FROM users WHERE email IN (${demoEmails.map(() => '?').join(', ')})`,
    ...demoEmails
  );

  if (existingDemo.length > 0) {
    const demoUserIds = existingDemo.map((u) => u.id);
    const placeholders = demoUserIds.map(() => '?').join(', ');

    await db.transaction(async (tx) => {
      const demoShops = await tx.all<{ id: string }>(
        `SELECT id FROM shops WHERE owner_id IN (${placeholders})`,
        ...demoUserIds
      );
      const demoDrivers = await tx.all<{ id: string }>(
        `SELECT id FROM drivers WHERE user_id IN (${placeholders})`,
        ...demoUserIds
      );
      const shopIds = demoShops.map((s) => s.id);
      const driverIds = demoDrivers.map((d) => d.id);

      await tx.run(`DELETE FROM reviews WHERE customer_id IN (${placeholders})`, ...demoUserIds);
      if (shopIds.length > 0) {
        await tx.run(
          `DELETE FROM reviews WHERE shop_id IN (${shopIds.map(() => '?').join(', ')})`,
          ...shopIds
        );
      }
      await tx.run(`DELETE FROM payments WHERE customer_id IN (${placeholders})`, ...demoUserIds);
      if (driverIds.length > 0) {
        await tx.run(
          `DELETE FROM delivery_proofs WHERE driver_id IN (${driverIds.map(() => '?').join(', ')})`,
          ...driverIds
        );
      }
      await tx.run(`DELETE FROM orders WHERE customer_id IN (${placeholders})`, ...demoUserIds);
      if (shopIds.length > 0) {
        await tx.run(
          `DELETE FROM orders WHERE shop_id IN (${shopIds.map(() => '?').join(', ')})`,
          ...shopIds
        );
      }
      await tx.run(`DELETE FROM drivers WHERE user_id IN (${placeholders})`, ...demoUserIds);
      await tx.run(`DELETE FROM shops WHERE owner_id IN (${placeholders})`, ...demoUserIds);
      await tx.run(`DELETE FROM users WHERE id IN (${placeholders})`, ...demoUserIds);
    });
  }

  // Ensure default storefront categories exist for shop owners
  const catCountRow = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM categories');
  if (Number(catCountRow?.count || 0) === 0) {
    const insertCatSql = 'INSERT INTO categories (id, name, slug, sort_order) VALUES (?, ?, ?, ?)';
    await db.run(insertCatSql, 'cat_produce', 'Fresh Produce', 'fresh-produce', 1);
    await db.run(insertCatSql, 'cat_dairy', 'Dairy & Cold Brew', 'dairy-beverages', 2);
    await db.run(insertCatSql, 'cat_bakery', 'Artisan Bakery', 'artisan-bakery', 3);
    await db.run(insertCatSql, 'cat_snacks', 'Snacks & Pantry', 'snacks-pantry', 4);
    await db.run(insertCatSql, 'cat_essentials', 'Daily Essentials', 'daily-essentials', 5);
  }
}
