import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Edit3,
  FolderPlus,
  ImagePlus,
  Layers,
  Menu,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest, parseJsonArray, uploadImages } from '../lib/api.ts';
import type { Category, Coupon, Driver, Order, Product, Shop } from '../types.ts';
import { HyperlocalMap } from './HyperlocalMap.tsx';
import { ResilientImage } from './ResilientImage.tsx';

type ShopTab = 'analytics' | 'orders' | 'products' | 'categories' | 'coupons' | 'settings';

interface AnalyticsData {
  total_sales: number;
  today_revenue: number;
  total_orders: number;
  pending_orders: number;
  completed_orders: number;
  unique_customers: number;
  best_selling: Array<{ id: string; name: string; selling_price: number; stock_qty: number; sales_count: number }>;
  low_stock: Array<{ id: string; name: string; stock_qty: number; selling_price: number }>;
  coupon_stats?: Array<{
    code: string;
    type: string;
    discount_percent: number;
    used_count: number;
    usage_limit: number;
    target_customer_name: string | null;
  }>;
}

export function ShopOwnerPortal({ onOpenPortalModal }: { onOpenPortalModal: () => void }) {
  const { user, shop: ctxShop, pushToast, realtimeVersion, refreshProfile } = useApp();

  const [tab, setTab] = useState<ShopTab>('orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [shop, setShop] = useState<Shop | null>(ctxShop);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<'incoming' | 'active' | 'completed'>('incoming');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; email: string; phone: string }>>([]);
  const [availableDrivers, setAvailableDrivers] = useState<Driver[]>([]);

  // Assign driver modal
  const [assignOrderId, setAssignOrderId] = useState<string | null>(null);

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCat, setPCat] = useState('cat_produce');
  const [pSell, setPSell] = useState('149');
  const [pOrig, setPOrig] = useState('199');
  const [pStock, setPStock] = useState('25');
  const [pVariants, setPVariants] = useState('250g, 500g');
  const [pImages, setPImages] = useState<string[]>([]);
  const [pUploading, setPUploading] = useState(false);

  // Category management state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [reassignTargetByCat, setReassignTargetByCat] = useState<Record<string, string>>({});

  // Coupon form
  const [cType, setCType] = useState<'general' | 'personalized'>('personalized');
  const [cCustomerId, setCCustomerId] = useState('');
  const [cCode, setCCode] = useState('');
  const [cDiscount, setCDiscount] = useState('50');
  const [cMaxDisc, setCMaxDisc] = useState('100');
  const [cMinOrder, setCMinOrder] = useState('199');
  const [cExpiry, setCExpiry] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [cLimit, setCLimit] = useState('1');

  // Shop registration / settings form
  const [sName, setSName] = useState('');
  const [sOwner, setSOwner] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sLat, setSLat] = useState(12.9718);
  const [sLng, setSLng] = useState(77.6412);
  const [sRadius, setSRadius] = useState('8');
  const [sCategory, setSCategory] = useState('Groceries & Produce');
  const [sOpenTime, setSOpenTime] = useState('07:00');
  const [sCloseTime, setSCloseTime] = useState('23:00');
  const [sImage, setSImage] = useState('/src/assets/images/shop_fresh_mart_1795780229918.jpg');
  const [sBankName, setSBankName] = useState('');
  const [sBankAcc, setSBankAcc] = useState('');
  const [sBankIfsc, setSBankIfsc] = useState('');

  const syncShopForm = useCallback((sh: Shop | null) => {
    if (!sh) {
      setSOwner(user?.name || '');
      setSPhone(user?.phone || '');
      setSEmail(user?.email || '');
      return;
    }
    setSName(sh.name);
    setSOwner(sh.owner_name);
    setSPhone(sh.phone);
    setSEmail(sh.email);
    setSAddress(sh.address);
    setSLat(sh.lat);
    setSLng(sh.lng);
    setSRadius(String(sh.delivery_radius_km));
    setSCategory(sh.category);
    setSOpenTime(sh.opening_hours);
    setSCloseTime(sh.closing_hours);
    setSImage(sh.image_url);
    setSBankName(sh.bank_account_name || '');
    setSBankAcc(sh.bank_account_number || '');
    setSBankIfsc(sh.bank_ifsc || '');
  }, [user]);

  const loadShopData = useCallback(async () => {
    if (!user || user.role !== 'shop_owner') return;
    try {
      const [meRes, catRes, ordRes, prodRes, cpnRes, custRes, drvRes, anaRes] = await Promise.all([
        apiRequest<{ shop: Shop | null }>('/shop/me'),
        apiRequest<{ categories: Category[] }>('/shop/categories'),
        apiRequest<{ orders: Order[] }>('/shop/orders'),
        apiRequest<{ products: Product[] }>('/shop/products'),
        apiRequest<{ coupons: Coupon[] }>('/shop/coupons'),
        apiRequest<{ customers: Array<{ id: string; name: string; email: string; phone: string }> }>('/shop/customers'),
        apiRequest<{ drivers: Driver[] }>('/shop/drivers/available'),
        apiRequest<AnalyticsData>('/shop/analytics'),
      ]);
      setShop(meRes.shop);
      syncShopForm(meRes.shop);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setProducts(prodRes.products);
      setCoupons(cpnRes.coupons);
      setCustomers(custRes.customers);
      if (custRes.customers.length > 0 && !cCustomerId) {
        setCCustomerId(custRes.customers[0].id);
      }
      setAvailableDrivers(drvRes.drivers);
      setAnalytics(anaRes);
      if (!meRes.shop) {
        setTab('settings');
      }
    } catch (err) {
      pushToast('Shop data error', err instanceof Error ? err.message : 'Unable to load dashboard', 'error');
    }
  }, [user, syncShopForm, cCustomerId, pushToast]);

  useEffect(() => {
    loadShopData();
  }, [loadShopData, realtimeVersion]);

  if (!user || user.role !== 'shop_owner') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-violet-200 p-8 max-w-md text-center space-y-4">
          <Store className="w-10 h-10 text-violet-800 mx-auto" />
          <h2 className="text-xl font-bold text-zinc-950">Shop Owner Portal</h2>
          <p className="text-sm text-zinc-600">
            Sign in as a Shop Owner (or switch to Ananya Patel / Kabir Mehta) to manage inventory, personalized coupons,
            and live orders.
          </p>
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
          >
            Sign In / Switch to Shop Owner
          </button>
        </div>
      </div>
    );
  }

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: sName,
        owner_name: sOwner,
        phone: sPhone,
        email: sEmail,
        address: sAddress,
        lat: sLat,
        lng: sLng,
        delivery_radius_km: Number(sRadius),
        image_url: sImage,
        opening_hours: sOpenTime,
        closing_hours: sCloseTime,
        category: sCategory,
        bank_account_name: sBankName,
        bank_account_number: sBankAcc,
        bank_ifsc: sBankIfsc,
      };
      if (shop) {
        await apiRequest('/shop/profile', { method: 'PUT', body: JSON.stringify(payload) });
        pushToast('Shop profile updated', undefined, 'success');
      } else {
        await apiRequest('/shop/register', { method: 'POST', body: JSON.stringify(payload) });
        pushToast('Shop registered!', 'Your storefront is now live for nearby customers.', 'success');
      }
      await refreshProfile();
      await loadShopData();
    } catch (err) {
      pushToast('Save failed', err instanceof Error ? err.message : 'Check shop fields', 'error');
    }
  };

  const handleToggleShopOpen = async () => {
    if (!shop) return;
    try {
      await apiRequest('/shop/profile', {
        method: 'PUT',
        body: JSON.stringify({ is_open: !shop.is_open }),
      });
      loadShopData();
      pushToast(shop.is_open ? 'Shop set to Closed' : 'Shop is now Open', undefined, 'info');
    } catch (err) {
      pushToast('Update failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const openProductModal = (prod?: Product) => {
    if (prod) {
      setEditingProduct(prod);
      setPName(prod.name);
      setPDesc(prod.description);
      setPCat(prod.category_id);
      setPSell(String(prod.selling_price));
      setPOrig(String(prod.original_price));
      setPStock(String(prod.stock_qty));
      setPVariants(parseJsonArray(prod.variants_json).join(', '));
      setPImages(parseJsonArray(prod.images_json));
    } else {
      setEditingProduct(null);
      setPName('');
      setPDesc('');
      setPCat(categories[0]?.id || 'cat_produce');
      setPSell('');
      setPOrig('');
      setPStock('20');
      setPVariants('250g, 500g');
      setPImages([]);
    }
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const variantsArr = pVariants
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: pName,
      description: pDesc,
      category_id: pCat,
      selling_price: Number(pSell),
      original_price: Number(pOrig) || Number(pSell),
      stock_qty: Number(pStock),
      variants: variantsArr.length > 0 ? variantsArr : ['Standard'],
      images: pImages.length > 0 ? pImages : ['/src/assets/images/product_avocado_produce_1795780230100.jpg'],
    };
    try {
      if (editingProduct) {
        await apiRequest(`/shop/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        pushToast('Product updated', undefined, 'success');
      } else {
        await apiRequest('/shop/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast('Product added to catalog', undefined, 'success');
      }
      setProductModalOpen(false);
      loadShopData();
    } catch (err) {
      pushToast('Product save error', err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    try {
      await apiRequest(`/shop/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      pushToast('Order updated', `Status changed to ${status.replace(/_/g, ' ')}`, 'success');
      loadShopData();
    } catch (err) {
      pushToast('Order update failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const handleAssignDriver = async (driverId: string) => {
    if (!assignOrderId) return;
    try {
      await apiRequest(`/shop/orders/${assignOrderId}/assign-driver`, {
        method: 'POST',
        body: JSON.stringify({ driver_id: driverId }),
      });
      setAssignOrderId(null);
      pushToast('Driver assigned', 'Real-time delivery request sent to driver.', 'success');
      loadShopData();
    } catch (err) {
      pushToast('Assignment failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const handleVerifyProof = async (orderId: string) => {
    try {
      await apiRequest(`/shop/orders/${orderId}/verify-proof`, { method: 'POST' });
      pushToast('Delivery proof verified', undefined, 'success');
      loadShopData();
    } catch (err) {
      pushToast('Verification failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/shop/coupons', {
        method: 'POST',
        body: JSON.stringify({
          type: cType,
          target_customer_id: cType === 'personalized' ? cCustomerId : null,
          code: cCode,
          discount_percent: Number(cDiscount),
          max_discount: Number(cMaxDisc),
          min_order_value: Number(cMinOrder),
          expiry_date: cExpiry,
          usage_limit: Number(cLimit),
        }),
      });
      setCCode('');
      pushToast('Coupon published', 'Visible immediately to eligible customers.', 'success');
      loadShopData();
    } catch (err) {
      pushToast('Coupon creation failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'incoming') return ['placed', 'accepted', 'preparing', 'ready_for_pickup'].includes(o.order_status);
    if (orderFilter === 'active')
      return ['driver_assigned', 'reached_shop', 'picked_up', 'out_for_delivery', 'reached_customer'].includes(
        o.order_status
      );
    return ['delivered', 'cancelled', 'rejected'].includes(o.order_status);
  });

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      pushToast('Invalid category name', 'Enter at least 2 characters.', 'error');
      return;
    }
    setCategoryBusy(true);
    try {
      await apiRequest('/shop/categories', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setNewCategoryName('');
      pushToast('Category added', `"${trimmed}" is now available in your catalog and customer storefront.`, 'success');
      await loadShopData();
    } catch (err) {
      pushToast('Unable to add category', err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleRemoveCategory = async (cat: Category) => {
    const myCount = cat.my_shop_products || 0;
    const totalCount = cat.total_products || 0;
    if (totalCount > myCount) {
      pushToast(
        'Cannot remove category',
        `Other shops currently list ${totalCount - myCount} product(s) under ${cat.name}.`,
        'error'
      );
      return;
    }

    const fallbackTarget = categories.find((c) => c.id !== cat.id)?.id || '';
    const reassignTo = myCount > 0 ? reassignTargetByCat[cat.id] || fallbackTarget : '';
    if (myCount > 0 && !reassignTo) {
      pushToast('Select replacement category', 'Choose another category to move your products to.', 'error');
      return;
    }

    setCategoryBusy(true);
    try {
      const qs = reassignTo ? `?reassign_to=${encodeURIComponent(reassignTo)}` : '';
      await apiRequest(`/shop/categories/${cat.id}${qs}`, { method: 'DELETE' });
      pushToast('Category removed', `"${cat.name}" was removed.`, 'info');
      await loadShopData();
    } catch (err) {
      pushToast('Removal failed', err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setCategoryBusy(false);
    }
  };

  const navItems = [
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'products', label: 'Products & Stock', icon: Package },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'coupons', label: 'Coupons & Offers', icon: Tag },
    { id: 'settings', label: shop ? 'Shop Profile & Map' : 'Register Shop', icon: Store },
  ];

  return (
    <div className="min-h-screen flex bg-[#FAFAFD]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-zinc-200">
        <div className="p-6 border-b border-zinc-200">
          <div className="text-lg font-extrabold text-violet-950">ZapLocal Merchant</div>
          <div className="text-xs text-zinc-500 mt-1 truncate">{shop?.name || 'Complete Shop Setup'}</div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as ShopTab)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-violet-800 text-white font-semibold'
                    : 'text-zinc-600 hover:bg-[#F4F2F9] hover:text-zinc-950'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {shop && (
          <div className="p-4 border-t border-zinc-200">
            <button
              type="button"
              onClick={handleToggleShopOpen}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                shop.is_open
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
              }`}
            >
              Store Status: {shop.is_open ? 'Open for Orders' : 'Closed'}
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-zinc-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-10 h-10 rounded-xl border border-zinc-200 flex items-center justify-center"
              aria-label="Toggle shop menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-zinc-900 truncate">
              {shop?.name || 'Shop Registration'} · {navItems.find((n) => n.id === tab)?.label}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-700 hover:border-violet-400 whitespace-nowrap"
          >
            {user.name}
          </button>
        </header>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-zinc-200 p-3 grid grid-cols-2 gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as ShopTab);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold text-left ${
                  tab === item.id ? 'bg-violet-800 text-white' : 'bg-[#F4F2F9] text-zinc-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ORDERS MANAGEMENT */}
          {tab === 'orders' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-zinc-950">Order Fulfillment</h1>
                <div className="flex items-center gap-1 p-1 bg-[#F4F2F9] rounded-xl">
                  {[
                    { id: 'incoming', label: 'Incoming & Prep' },
                    { id: 'active', label: 'Out with Driver' },
                    { id: 'completed', label: 'Completed & Closed' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setOrderFilter(f.id as typeof orderFilter)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                        orderFilter === f.id ? 'bg-white text-violet-950 shadow-sm' : 'text-zinc-600'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
                  No orders in this queue right now.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((ord) => (
                    <div key={ord.id} className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4">
                        <div>
                          <div className="text-xs font-mono text-zinc-500">
                            {ord.order_code} · {new Date(ord.created_at).toLocaleString()}
                          </div>
                          <div className="text-base font-bold text-zinc-950 mt-0.5">
                            {ord.customer_name} · {ord.customer_phone}
                          </div>
                          <div className="text-xs text-zinc-600 mt-0.5">{ord.delivery_address}</div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-lg font-bold text-zinc-950">₹{ord.final_amount}</div>
                          <div className="text-xs text-zinc-500 uppercase">
                            {ord.payment_method} · {ord.payment_status}
                          </div>
                          <div className="text-xs font-semibold text-violet-800 capitalize mt-0.5">
                            {ord.order_status.replace(/_/g, ' ')}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-1.5">
                          <div className="font-semibold text-zinc-900">Ordered Items</div>
                          {ord.items.map((it) => (
                            <div key={it.id} className="flex justify-between text-zinc-700">
                              <span>
                                {it.quantity} × {it.product_name} {it.variant ? `(${it.variant})` : ''}
                              </span>
                              <span className="font-mono">₹{it.total_price}</span>
                            </div>
                          ))}
                          {ord.coupon_code && (
                            <div className="text-emerald-700 font-medium pt-1">
                              Coupon {ord.coupon_code} applied (-₹{ord.discount_amount})
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          {ord.driver_name && (
                            <div className="p-3 rounded-xl bg-[#F4F2F9] border border-violet-200/70">
                              <div className="font-semibold text-violet-950">Assigned Driver: {ord.driver_name}</div>
                              <div className="text-zinc-600 mt-0.5">
                                {ord.driver_vehicle_type} · {ord.driver_vehicle_number} · {ord.driver_phone}
                              </div>
                              {ord.eta_mins && ord.order_status !== 'delivered' && (
                                <div className="font-mono text-violet-800 mt-1">Live ETA: {ord.eta_mins} mins</div>
                              )}
                            </div>
                          )}

                          {/* Driver-Uploaded Delivery Proof Photograph */}
                          {ord.delivery_proof_url && (
                            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <ResilientImage
                                  src={ord.delivery_proof_url}
                                  alt="Delivery proof"
                                  className="w-16 h-16 rounded-lg object-cover border border-emerald-200"
                                />
                                <div>
                                  <div className="font-semibold text-emerald-950">Delivery Proof Uploaded</div>
                                  <div className="text-zinc-600">
                                    {ord.proof_verified ? 'Verified by your store' : 'Awaiting store verification'}
                                  </div>
                                </div>
                              </div>
                              {!ord.proof_verified && (
                                <button
                                  type="button"
                                  onClick={() => handleVerifyProof(ord.id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 shrink-0"
                                >
                                  Verify Proof
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Shop Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-100">
                        {ord.order_status === 'placed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(ord.id, 'accepted')}
                              className="px-4 py-2 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900"
                            >
                              Accept Order
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOrderStatus(ord.id, 'rejected')}
                              className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {ord.order_status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'preparing')}
                            className="px-4 py-2 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900"
                          >
                            Start Preparing
                          </button>
                        )}
                        {ord.order_status === 'preparing' && (
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'ready_for_pickup')}
                            className="px-4 py-2 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900"
                          >
                            Mark Ready for Pickup
                          </button>
                        )}
                        {['accepted', 'preparing', 'ready_for_pickup'].includes(ord.order_status) && (
                          <button
                            type="button"
                            onClick={() => setAssignOrderId(ord.id)}
                            className="px-4 py-2 rounded-xl border border-violet-700 text-violet-900 text-xs font-semibold hover:bg-violet-50 inline-flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            Assign Driver
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* BUSINESS ANALYTICS */}
          {tab === 'analytics' && analytics && (
            <section className="space-y-6">
              <h1 className="text-2xl font-bold text-zinc-950">Store Analytics</h1>

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Sales', value: `₹${analytics.total_sales}` },
                  { label: "Today's Revenue", value: `₹${analytics.today_revenue}` },
                  { label: 'Total Orders', value: String(analytics.total_orders) },
                  { label: 'Pending Orders', value: String(analytics.pending_orders) },
                  { label: 'Unique Customers', value: String(analytics.unique_customers) },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white rounded-2xl border border-zinc-200 p-5">
                    <div className="text-xs font-medium text-zinc-500">{stat.label}</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 mt-2">{stat.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4">
                  <h2 className="text-base font-bold text-zinc-950">Best-Selling Products</h2>
                  <div className="divide-y divide-zinc-100 text-xs">
                    {analytics.best_selling.map((p) => (
                      <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-zinc-900">{p.name}</div>
                          <div className="text-zinc-500 font-mono">₹{p.selling_price} · Stock {p.stock_qty}</div>
                        </div>
                        <div className="font-mono font-bold text-violet-800">{p.sales_count} sold</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <h2 className="text-base font-bold text-zinc-950">Low-Stock Alerts (≤ 10 left)</h2>
                  </div>
                  {analytics.low_stock.length === 0 ? (
                    <p className="text-xs text-zinc-500">All products are comfortably stocked.</p>
                  ) : (
                    <div className="divide-y divide-zinc-100 text-xs">
                      {analytics.low_stock.map((p) => (
                        <div key={p.id} className="py-3 flex items-center justify-between">
                          <span className="font-semibold text-zinc-900">{p.name}</span>
                          <span className="font-mono font-bold text-amber-700">{p.stock_qty} remaining</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {analytics.coupon_stats && analytics.coupon_stats.length > 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-3">
                  <h2 className="text-base font-bold text-zinc-950">Coupon Usage Statistics</h2>
                  <div className="divide-y divide-zinc-100 text-xs">
                    {analytics.coupon_stats.map((cs) => (
                      <div key={cs.code} className="py-2.5 flex items-center justify-between">
                        <div>
                          <span className="font-mono font-bold text-violet-900">{cs.code}</span>
                          <span className="text-zinc-500 ml-2">
                            {cs.type === 'personalized' ? `Personalized (${cs.target_customer_name})` : 'General'} ·{' '}
                            {cs.discount_percent}% OFF
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-zinc-800">
                          {cs.used_count} / {cs.usage_limit} redeemed
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* PRODUCTS & INVENTORY */}
          {tab === 'products' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-zinc-950">Products & Inventory</h1>
                  <p className="text-xs text-zinc-500 mt-0.5">Manage pricing, variants, multi-image galleries, and stock</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('categories')}
                    className="px-4 py-2.5 rounded-xl border border-violet-300 text-violet-900 text-xs font-semibold hover:bg-violet-50 inline-flex items-center gap-1.5"
                  >
                    <Layers className="w-4 h-4" />
                    Manage Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => openProductModal()}
                    className="px-4 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Add Product
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F2F9] text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-4">Stock</th>
                      <th className="py-3 px-4">Availability</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {products.map((p) => {
                      const imgs = parseJsonArray(p.images_json);
                      return (
                        <tr key={p.id}>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <ResilientImage
                                src={imgs[0]}
                                alt={p.name}
                                className="w-11 h-11 rounded-lg object-cover shrink-0 border border-zinc-200"
                              />
                              <div>
                                <div className="font-semibold text-zinc-950">{p.name}</div>
                                <div className="text-zinc-500">{parseJsonArray(p.variants_json).join(', ')}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-zinc-600">{p.category_name}</td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            <span className="font-bold text-zinc-950">₹{p.selling_price}</span>
                            {p.original_price > p.selling_price && (
                              <span className="text-zinc-400 line-through ml-1.5">₹{p.original_price}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/shop/products/${p.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ stock_qty: Math.max(0, p.stock_qty - 1) }),
                                  });
                                  loadShopData();
                                }}
                                className="w-6 h-6 rounded border border-zinc-300 hover:bg-zinc-100"
                              >
                                -
                              </button>
                              <span className={`w-8 text-center font-bold ${p.stock_qty <= 10 ? 'text-amber-700' : ''}`}>
                                {p.stock_qty}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/shop/products/${p.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ stock_qty: p.stock_qty + 5 }),
                                  });
                                  loadShopData();
                                }}
                                className="w-6 h-6 rounded border border-zinc-300 hover:bg-zinc-100"
                              >
                                +5
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/shop/products/${p.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ is_available: !p.is_available }),
                                });
                                loadShopData();
                              }}
                              className={`font-semibold ${p.is_available ? 'text-emerald-700' : 'text-zinc-400'}`}
                            >
                              {p.is_available ? 'Available' : 'Unavailable'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openProductModal(p)}
                                className="p-1.5 rounded-lg hover:bg-violet-50 text-violet-800"
                                aria-label="Edit product"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/shop/products/${p.id}`, { method: 'DELETE' });
                                  loadShopData();
                                  pushToast('Product removed', undefined, 'info');
                                }}
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                                aria-label="Delete product"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* CATEGORY MANAGEMENT (ADD & REMOVE) */}
          {tab === 'categories' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-zinc-950">Store Categories</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Add new product categories or remove unused ones. Categories update immediately across your product
                  catalog and the customer storefront.
                </p>
              </div>

              <form onSubmit={handleAddCategory} className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4">
                <div className="text-sm font-bold text-zinc-950">Add New Category</div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Organic Juices, Baby Care, Pet Supplies"
                    className="flex-1 px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                  />
                  <button
                    type="submit"
                    disabled={categoryBusy}
                    className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900 disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <FolderPlus className="w-4 h-4" />
                    Add Category
                  </button>
                </div>
              </form>

              <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F2F9] text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4">Category Name</th>
                      <th className="py-3 px-4">Slug</th>
                      <th className="py-3 px-4">Your Products</th>
                      <th className="py-3 px-4">Total Platform Products</th>
                      <th className="py-3 px-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {categories.map((cat) => {
                      const myCount = cat.my_shop_products || 0;
                      const totalCount = cat.total_products || 0;
                      const otherShopCount = Math.max(0, totalCount - myCount);
                      const replacementOptions = categories.filter((c) => c.id !== cat.id);
                      const selectedReplacement = reassignTargetByCat[cat.id] || replacementOptions[0]?.id || '';

                      return (
                        <tr key={cat.id}>
                          <td className="py-3 px-4 font-semibold text-zinc-950">{cat.name}</td>
                          <td className="py-3 px-4 font-mono text-zinc-500">{cat.slug}</td>
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-violet-900">{myCount}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-zinc-700">{totalCount}</td>
                          <td className="py-3 px-4 text-right">
                            {otherShopCount > 0 ? (
                              <span className="text-zinc-400">Used by {otherShopCount} other store item(s)</span>
                            ) : categories.length <= 1 ? (
                              <span className="text-zinc-400">Default required</span>
                            ) : (
                              <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                {myCount > 0 && replacementOptions.length > 0 && (
                                  <select
                                    value={selectedReplacement}
                                    onChange={(e) =>
                                      setReassignTargetByCat((prev) => ({ ...prev, [cat.id]: e.target.value }))
                                    }
                                    aria-label={`Replacement category for ${cat.name}`}
                                    className="px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                  >
                                    {replacementOptions.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        Move items to: {opt.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  disabled={categoryBusy}
                                  onClick={() => handleRemoveCategory(cat)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold hover:bg-rose-50 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {myCount > 0 ? 'Reassign & Remove' : 'Remove'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* COUPONS & PERSONALIZED CUSTOMER DISCOUNTS */}
          {tab === 'coupons' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-zinc-950">General & Personalized Customer Coupons</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Create storewide offers or generate exclusive customer coupons like RAHUL50 that only the selected
                  customer can redeem.
                </p>
              </div>

              <form onSubmit={handleCreateCoupon} className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCType('personalized')}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                      cType === 'personalized' ? 'bg-violet-800 text-white' : 'bg-[#F4F2F9] text-zinc-700'
                    }`}
                  >
                    Personalized Customer Coupon
                  </button>
                  <button
                    type="button"
                    onClick={() => setCType('general')}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                      cType === 'general' ? 'bg-violet-800 text-white' : 'bg-[#F4F2F9] text-zinc-700'
                    }`}
                  >
                    General Storewide Coupon
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {cType === 'personalized' && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Select Registered Customer</label>
                      <select
                        value={cCustomerId}
                        onChange={(e) => setCCustomerId(e.target.value)}
                        className="w-full px-3 py-2.5 text-xs border border-zinc-300 rounded-xl bg-white"
                      >
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.phone})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Coupon Code</label>
                    <input
                      type="text"
                      required
                      value={cCode}
                      onChange={(e) => setCCode(e.target.value.toUpperCase())}
                      placeholder={cType === 'personalized' ? 'e.g. RAHUL50' : 'e.g. SAVE25'}
                      className="w-full px-3 py-2.5 text-xs font-mono uppercase border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Discount %</label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      required
                      value={cDiscount}
                      onChange={(e) => setCDiscount(e.target.value)}
                      className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Max Discount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={cMaxDisc}
                      onChange={(e) => setCMaxDisc(e.target.value)}
                      className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Min Order Value (₹)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={cMinOrder}
                      onChange={(e) => setCMinOrder(e.target.value)}
                      className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={cExpiry}
                      onChange={(e) => setCExpiry(e.target.value)}
                      className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Usage Limit</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={cLimit}
                      onChange={(e) => setCLimit(e.target.value)}
                      className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900"
                >
                  Publish Coupon
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F2F9] text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Scope / Customer</th>
                      <th className="py-3 px-4">Offer</th>
                      <th className="py-3 px-4">Redeemed</th>
                      <th className="py-3 px-4">Expiry</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {coupons.map((cpn) => (
                      <tr key={cpn.id}>
                        <td className="py-3 px-4 font-mono font-bold text-violet-950">{cpn.code}</td>
                        <td className="py-3 px-4">
                          {cpn.type === 'personalized' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-violet-800">
                              <UserCheck className="w-3.5 h-3.5" />
                              {cpn.target_customer_name || 'Assigned Customer'}
                            </span>
                          ) : (
                            <span className="text-zinc-600">All Customers</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {cpn.discount_percent}% OFF (max ₹{cpn.max_discount}, min ₹{cpn.min_order_value})
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {cpn.used_count} / {cpn.usage_limit}
                          {cpn.type === 'personalized' && (
                            <span className="ml-2 text-zinc-500">
                              ({(cpn.redemption_count || 0) > 0 ? 'Redeemed' : 'Not yet redeemed'})
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-500">{cpn.expiry_date}</td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/shop/coupons/${cpn.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ is_active: !cpn.is_active }),
                              });
                              loadShopData();
                            }}
                            className="text-violet-800 font-semibold hover:underline"
                          >
                            {cpn.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/shop/coupons/${cpn.id}`, { method: 'DELETE' });
                              loadShopData();
                            }}
                            className="text-rose-600 font-semibold hover:underline"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* SHOP REGISTRATION & PROFILE */}
          {tab === 'settings' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-zinc-950">
                  {shop ? 'Shop Profile & Location Settings' : 'Register Your Local Shop'}
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Pin your exact store coordinates on the map so nearby customers can discover and order from you.
                </p>
              </div>

              <form onSubmit={handleSaveShop} className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Name</label>
                    <input
                      type="text"
                      required
                      value={sName}
                      onChange={(e) => setSName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Owner Name</label>
                    <input
                      type="text"
                      required
                      value={sOwner}
                      onChange={(e) => setSOwner(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      value={sPhone}
                      onChange={(e) => setSPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={sEmail}
                      onChange={(e) => setSEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Street Address</label>
                    <input
                      type="text"
                      required
                      value={sAddress}
                      onChange={(e) => setSAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Category</label>
                    <input
                      type="text"
                      required
                      value={sCategory}
                      onChange={(e) => setSCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Opens</label>
                      <input
                        type="time"
                        value={sOpenTime}
                        onChange={(e) => setSOpenTime(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Closes</label>
                      <input
                        type="time"
                        value={sCloseTime}
                        onChange={(e) => setSCloseTime(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Radius (km)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={sRadius}
                        onChange={(e) => setSRadius(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono border border-zinc-300 rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* Shop Profile Image Upload */}
                <div className="flex flex-wrap items-center gap-4">
                  <ResilientImage
                    src={sImage}
                    alt="Shop storefront"
                    className="w-24 h-20 rounded-xl object-cover border border-zinc-200"
                  />
                  <label className="px-4 py-2.5 rounded-xl border border-violet-300 text-violet-900 text-xs font-semibold cursor-pointer hover:bg-violet-50 inline-flex items-center gap-2">
                    <ImagePlus className="w-4 h-4" />
                    Upload Shop Profile Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        if (!e.target.files?.length) return;
                        const urls = await uploadImages(e.target.files);
                        if (urls[0]) setSImage(urls[0]);
                      }}
                    />
                  </label>
                </div>

                {/* Interactive Shop Location Map Pin */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-700">
                    Shop Location Coordinates (Click on map to adjust)
                  </div>
                  <HyperlocalMap
                    interactivePick
                    shopPoint={{ lat: sLat, lng: sLng, label: sName || 'Your Shop' }}
                    onPickLocation={(lat, lng) => {
                      setSLat(lat);
                      setSLng(lng);
                    }}
                    heightClass="h-56"
                  />
                </div>

                {/* Bank / Settlement Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-200 pt-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Bank Account Name</label>
                    <input
                      type="text"
                      value={sBankName}
                      onChange={(e) => setSBankName(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Account Number</label>
                    <input
                      type="text"
                      value={sBankAcc}
                      onChange={(e) => setSBankAcc(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">IFSC Code</label>
                    <input
                      type="text"
                      value={sBankIfsc}
                      onChange={(e) => setSBankIfsc(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-mono uppercase border border-zinc-300 rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
                >
                  {shop ? 'Save Shop Profile' : 'Complete Shop Registration'}
                </button>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* Assign Driver Modal */}
      {assignOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-violet-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-950">Assign Delivery Driver</h3>
              <button
                type="button"
                onClick={() => setAssignOrderId(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {availableDrivers.map((drv) => (
                <button
                  key={drv.id}
                  type="button"
                  onClick={() => handleAssignDriver(drv.id)}
                  className="w-full p-3.5 rounded-xl border border-zinc-200 hover:border-violet-500 hover:bg-violet-50/50 flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-3">
                    <ResilientImage
                      src={drv.avatar_url}
                      alt={drv.full_name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <div className="text-sm font-bold text-zinc-950">{drv.full_name}</div>
                      <div className="text-xs text-zinc-500">
                        {drv.vehicle_type} · {drv.vehicle_number}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold ${drv.is_online ? 'text-emerald-700' : 'text-zinc-400'}`}>
                    {drv.is_online ? 'Online' : 'Offline'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-violet-200 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-950">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-zinc-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Category</label>
                  <select
                    value={pCat}
                    onChange={(e) => setPCat(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs border border-zinc-300 rounded-xl bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Selling ₹</label>
                  <input
                    type="number"
                    required
                    value={pSell}
                    onChange={(e) => setPSell(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Original ₹</label>
                  <input
                    type="number"
                    value={pOrig}
                    onChange={(e) => setPOrig(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Variants / Sizes (comma-sep)</label>
                  <input
                    type="text"
                    value={pVariants}
                    onChange={(e) => setPVariants(e.target.value)}
                    placeholder="250g, 500g, 1kg"
                    className="w-full px-3 py-2.5 text-xs border border-zinc-300 rounded-xl"
                  />
                </div>
              </div>

              {/* Multi-image upload */}
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-violet-300 text-violet-900 text-xs font-semibold cursor-pointer hover:bg-violet-50">
                  <ImagePlus className="w-4 h-4" />
                  {pUploading ? 'Uploading...' : 'Upload Product Images (Multiple)'}
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (!e.target.files?.length) return;
                      setPUploading(true);
                      try {
                        const urls = await uploadImages(e.target.files);
                        setPImages((prev) => [...prev, ...urls]);
                      } finally {
                        setPUploading(false);
                      }
                    }}
                  />
                </label>
                {pImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pImages.map((img, i) => (
                      <div key={`${img}-${i}`} className="relative">
                        <ResilientImage
                          src={img}
                          alt="Product preview"
                          className="w-16 h-16 rounded-lg object-cover border border-zinc-200"
                        />
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-900 text-white text-[10px] flex items-center justify-center"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
              >
                {editingProduct ? 'Save Product Changes' : 'Create Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
