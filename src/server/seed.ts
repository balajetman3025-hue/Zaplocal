import bcrypt from 'bcryptjs';
import { db } from './db.ts';

export async function seedDatabase(): Promise<void> {
  const userCountRow = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM users');
  if (Number(userCountRow?.count || 0) > 0) {
    return;
  }

  const now = new Date().toISOString();
  const futureExpiry = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const passwordHash = bcrypt.hashSync('ZapLocal@2026', 10);

  await db.transaction(async (tx) => {
    const insertUserSql = `
      INSERT INTO users (id, name, email, phone, password_hash, role, avatar_url, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const rahulId = 'usr_customer_rahul';
    const priyaId = 'usr_customer_priya';
    const owner1Id = 'usr_owner_ananya';
    const owner2Id = 'usr_owner_kabir';
    const driverUser1Id = 'usr_driver_vikram';
    const driverUser2Id = 'usr_driver_arjun';

    await tx.run(insertUserSql, rahulId, 'Rahul Sharma', 'rahul@zaplocal.demo', '+91 98765 43210', passwordHash, 'customer', '', now);
    await tx.run(insertUserSql, priyaId, 'Priya Nair', 'priya@zaplocal.demo', '+91 98765 43211', passwordHash, 'customer', '', now);
    await tx.run(insertUserSql, owner1Id, 'Ananya Patel', 'shop@zaplocal.demo', '+91 98450 11223', passwordHash, 'shop_owner', '', now);
    await tx.run(insertUserSql, owner2Id, 'Kabir Mehta', 'bakery@zaplocal.demo', '+91 98450 44556', passwordHash, 'shop_owner', '', now);
    await tx.run(
      insertUserSql,
      driverUser1Id,
      'Vikram Singh',
      'driver@zaplocal.demo',
      '+91 99001 77889',
      passwordHash,
      'driver',
      '/src/assets/images/driver_courier_avatar_1795780232401.jpg',
      now
    );
    await tx.run(
      insertUserSql,
      driverUser2Id,
      'Arjun Rao',
      'arjun.driver@zaplocal.demo',
      '+91 99001 77890',
      passwordHash,
      'driver',
      '/src/assets/images/driver_courier_avatar_1795780232401.jpg',
      now
    );

    const insertCatSql = 'INSERT INTO categories (id, name, slug, sort_order) VALUES (?, ?, ?, ?)';
    await tx.run(insertCatSql, 'cat_produce', 'Fresh Produce', 'fresh-produce', 1);
    await tx.run(insertCatSql, 'cat_dairy', 'Dairy & Cold Brew', 'dairy-beverages', 2);
    await tx.run(insertCatSql, 'cat_bakery', 'Artisan Bakery', 'artisan-bakery', 3);
    await tx.run(insertCatSql, 'cat_snacks', 'Snacks & Pantry', 'snacks-pantry', 4);
    await tx.run(insertCatSql, 'cat_essentials', 'Daily Essentials', 'daily-essentials', 5);

    const insertShopSql = `
      INSERT INTO shops (
        id, owner_id, name, owner_name, phone, email, address, lat, lng,
        delivery_radius_km, image_url, opening_hours, closing_hours, is_open,
        category, rating, eta_mins, bank_account_name, bank_account_number, bank_ifsc, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const shop1Id = 'shop_greenleaf';
    const shop2Id = 'shop_artisancrust';

    await tx.run(
      insertShopSql,
      shop1Id,
      owner1Id,
      'GreenLeaf Fresh Mart',
      'Ananya Patel',
      '+91 98450 11223',
      'shop@zaplocal.demo',
      '142 12th Main Rd, Indiranagar, Bengaluru',
      12.9718,
      77.6412,
      8.5,
      '/src/assets/images/shop_fresh_mart_1795780229918.jpg',
      '06:30',
      '23:30',
      1,
      'Groceries & Produce',
      4.9,
      11,
      'GreenLeaf Retail Pvt Ltd',
      '50200048192011',
      'HDFC0001204',
      now
    );

    await tx.run(
      insertShopSql,
      shop2Id,
      owner2Id,
      'Artisan Crust & Dairy',
      'Kabir Mehta',
      '+91 98450 44556',
      'bakery@zaplocal.demo',
      '88 Church Street, Ashok Nagar, Bengaluru',
      12.9752,
      77.6046,
      10.0,
      '/src/assets/images/shop_artisan_bakery_1795780229723.jpg',
      '07:00',
      '22:30',
      1,
      'Bakery & Dairy',
      4.8,
      14,
      'Artisan Crust Foods',
      '30910088124055',
      'ICIC0000412',
      now
    );

    const insertProductSql = `
      INSERT INTO products (
        id, shop_id, category_id, name, description, selling_price, original_price,
        stock_qty, is_available, variants_json, images_json, sales_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await tx.run(
      insertProductSql,
      'prod_avocado_box',
      shop1Id,
      'cat_produce',
      'Hass Avocado & Vine Tomato Salad Box',
      'Hand-picked ripe Hass avocados paired with sweet vine cherry tomatoes and crisp baby spinach.',
      189,
      240,
      38,
      1,
      JSON.stringify(['350g Punnet', '700g Family Pack']),
      JSON.stringify(['/src/assets/images/product_avocado_produce_1795780230100.jpg']),
      142,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_baby_spinach',
      shop1Id,
      'cat_produce',
      'Hydroponic Baby Spinach & Kale',
      'Triple-washed residue-free organic greens harvested this morning from local vertical farms.',
      79,
      99,
      45,
      1,
      JSON.stringify(['200g Bag', '400g Twin Pack']),
      JSON.stringify(['/src/assets/images/product_avocado_produce_1795780230100.jpg']),
      98,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_almonds_choco',
      shop1Id,
      'cat_snacks',
      'Roasted California Almonds & 72% Dark Choco',
      'Slow-roasted lightly salted almonds paired with single-origin 72% sea salt dark chocolate.',
      299,
      360,
      26,
      1,
      JSON.stringify(['250g Combo', '500g Gift Jar']),
      JSON.stringify(['/src/assets/images/product_snacks_pantry_1795780230798.jpg']),
      114,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_kettle_chips',
      shop1Id,
      'cat_snacks',
      'Sea Salt Kettle Cooked Potato Crisps',
      'Small-batch kettle-cooked potato crisps dusted with flaky coastal sea salt.',
      95,
      120,
      8,
      1,
      JSON.stringify(['140g Pouch', '250g Party Pack']),
      JSON.stringify(['/src/assets/images/product_snacks_pantry_1795780230798.jpg']),
      76,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_cold_brew_milk',
      shop1Id,
      'cat_dairy',
      'Small-Batch Cold Brew & A2 Milk Duo',
      '18-hour steeped Arabica cold brew bottle paired with pasture-raised farm-fresh A2 whole milk.',
      210,
      260,
      30,
      1,
      JSON.stringify(['2 x 250ml', '2 x 500ml']),
      JSON.stringify(['/src/assets/images/product_cold_coffee_dairy_1795780230521.jpg']),
      165,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_sourdough_loaf',
      shop2Id,
      'cat_bakery',
      '36-Hour Fermented Country Sourdough',
      'Blistered golden crust with an airy, tangy crumb baked fresh every morning on hearth stones.',
      195,
      230,
      22,
      1,
      JSON.stringify(['500g Boule', '800g Large Loaf']),
      JSON.stringify(['/src/assets/images/product_bakery_sourdough_1795780230054.jpg']),
      130,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_butter_croissants',
      shop2Id,
      'cat_bakery',
      'French Cultured Butter Croissants (Box of 2)',
      '27-layer laminated pastry made with Normandy-style cultured butter, flaky and warm.',
      160,
      190,
      6,
      1,
      JSON.stringify(['Box of 2', 'Box of 4']),
      JSON.stringify(['/src/assets/images/product_bakery_sourdough_1795780230054.jpg']),
      189,
      now
    );

    await tx.run(
      insertProductSql,
      'prod_pasture_milk',
      shop2Id,
      'cat_dairy',
      'Pasture-Raised Whole Milk (Glass Bottle)',
      'Non-homogenized creamy farm milk bottled at dawn in eco-returnable glass.',
      85,
      105,
      40,
      1,
      JSON.stringify(['500ml Bottle', '1L Bottle']),
      JSON.stringify(['/src/assets/images/product_cold_coffee_dairy_1795780230521.jpg']),
      210,
      now
    );

    const insertCouponSql = `
      INSERT INTO coupons (
        id, shop_id, code, type, target_customer_id, discount_percent,
        max_discount, min_order_value, expiry_date, usage_limit, used_count, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await tx.run(
      insertCouponSql,
      'cpn_rahul50',
      shop1Id,
      'RAHUL50',
      'personalized',
      rahulId,
      50,
      100,
      199,
      futureExpiry,
      3,
      0,
      1,
      now
    );

    await tx.run(
      insertCouponSql,
      'cpn_zap20',
      shop1Id,
      'ZAP20',
      'general',
      null,
      20,
      75,
      149,
      futureExpiry,
      250,
      18,
      1,
      now
    );

    await tx.run(
      insertCouponSql,
      'cpn_crust15',
      shop2Id,
      'CRUST15',
      'general',
      null,
      15,
      60,
      149,
      futureExpiry,
      150,
      9,
      1,
      now
    );

    const insertAddressSql = `
      INSERT INTO customer_addresses (id, customer_id, label, address_line, landmark, lat, lng, is_default, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await tx.run(
      insertAddressSql,
      'addr_rahul_home',
      rahulId,
      'Home',
      '402 Violet Crest Apartments, HAL 2nd Stage, Indiranagar',
      'Near Metro Pillar 64',
      12.9784,
      77.6408,
      1,
      now
    );

    await tx.run(
      insertAddressSql,
      'addr_rahul_work',
      rahulId,
      'Studio',
      '19 Residency Road, Shanthala Nagar',
      'Opposite Richmond Park',
      12.9682,
      77.6068,
      0,
      now
    );

    await tx.run(
      insertAddressSql,
      'addr_priya_home',
      priyaId,
      'Home',
      '71 Domlur 2nd Stage, 4th Cross',
      'Next to Central Park',
      12.9609,
      77.6387,
      1,
      now
    );

    const insertDriverSql = `
      INSERT INTO drivers (
        id, user_id, full_name, phone, email, avatar_url, license_number,
        vehicle_type, vehicle_number, verification_status, is_online, today_earnings,
        total_deliveries, current_lat, current_lng, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await tx.run(
      insertDriverSql,
      'drv_vikram',
      driverUser1Id,
      'Vikram Singh',
      '+91 99001 77889',
      'driver@zaplocal.demo',
      '/src/assets/images/driver_courier_avatar_1795780232401.jpg',
      'KA03-20190048211',
      'Electric Scooter',
      'KA-03-EV-4821',
      'verified',
      1,
      460,
      124,
      12.9735,
      77.6352,
      now
    );

    await tx.run(
      insertDriverSql,
      'drv_arjun',
      driverUser2Id,
      'Arjun Rao',
      '+91 99001 77890',
      'arjun.driver@zaplocal.demo',
      '/src/assets/images/driver_courier_avatar_1795780232401.jpg',
      'KA01-20210099314',
      'E-Bike',
      'KA-01-EB-9931',
      'verified',
      1,
      310,
      87,
      12.9741,
      77.6122,
      now
    );

    const pastTime = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    await tx.run(
      `
      INSERT INTO orders (
        id, order_code, customer_id, shop_id, driver_id, subtotal, delivery_fee,
        tax_amount, discount_amount, coupon_id, coupon_code, final_amount,
        payment_method, payment_status, razorpay_payment_id, order_status,
        delivery_address, delivery_lat, delivery_lng, customer_phone,
        delivery_proof_url, proof_verified, driver_accepted, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      'ord_seed_1001',
      'ZAP-1001',
      rahulId,
      shop1Id,
      'drv_vikram',
      399,
      0,
      20,
      75,
      'cpn_zap20',
      'ZAP20',
      344,
      'upi',
      'paid',
      'upi_seed_998123',
      'delivered',
      '402 Violet Crest Apartments, HAL 2nd Stage, Indiranagar',
      12.9784,
      77.6408,
      '+91 98765 43210',
      '/src/assets/images/hero_hyperlocal_groceries_1795780228827.jpg',
      1,
      1,
      pastTime,
      pastTime
    );

    await tx.run(
      `
      INSERT INTO order_items (id, order_id, product_id, product_name, variant, quantity, unit_price, original_price, total_price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      'oi_seed_1',
      'ord_seed_1001',
      'prod_avocado_box',
      'Hass Avocado & Vine Tomato Salad Box',
      '350g Punnet',
      1,
      189,
      240,
      189
    );

    await tx.run(
      `
      INSERT INTO order_items (id, order_id, product_id, product_name, variant, quantity, unit_price, original_price, total_price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      'oi_seed_2',
      'ord_seed_1001',
      'prod_cold_brew_milk',
      'Small-Batch Cold Brew & A2 Milk Duo',
      '2 x 250ml',
      1,
      210,
      260,
      210
    );

    await tx.run(
      `
      INSERT INTO delivery_proofs (id, order_id, driver_id, image_url, verified_by_shop, verified_at, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      'prf_seed_1',
      'ord_seed_1001',
      'drv_vikram',
      '/src/assets/images/hero_hyperlocal_groceries_1795780228827.jpg',
      1,
      pastTime,
      pastTime
    );

    await tx.run(
      `
      INSERT INTO payments (id, order_id, customer_id, amount, method, status, transaction_ref, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
      'pay_seed_1',
      'ord_seed_1001',
      rahulId,
      344,
      'upi',
      'paid',
      'upi_seed_998123',
      pastTime
    );

    await tx.run(
      `
      INSERT INTO reviews (id, shop_id, customer_id, order_id, rating, comment, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      'rev_seed_1',
      shop1Id,
      rahulId,
      'ord_seed_1001',
      5,
      'Super crisp avocados and delivered in 11 minutes!',
      pastTime
    );
  });
}
