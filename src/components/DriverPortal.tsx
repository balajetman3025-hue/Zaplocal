import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  Camera,
  CheckCircle2,
  ImagePlus,
  LocateFixed,
  Navigation,
  Phone,
  ShieldCheck,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest, uploadImages } from '../lib/api.ts';
import type { Driver, Order } from '../types.ts';
import { HyperlocalMap } from './HyperlocalMap.tsx';
import { ResilientImage } from './ResilientImage.tsx';

const DRIVER_STEPS = [
  { key: 'driver_assigned', label: '1. Order assigned' },
  { key: 'reached_shop', label: '2. Reached shop' },
  { key: 'picked_up', label: '3. Order picked up' },
  { key: 'out_for_delivery', label: '4. Out for delivery' },
  { key: 'reached_customer', label: '5. Reached customer' },
  { key: 'delivered', label: '6. Delivered successfully' },
];

export function DriverPortal({ onOpenPortalModal }: { onOpenPortalModal: () => void }) {
  const { user, pushToast, realtimeVersion, refreshProfile } = useApp();

  const [driver, setDriver] = useState<Driver | null>(null);
  const [assigned, setAssigned] = useState<Order[]>([]);
  const [availableRequests, setAvailableRequests] = useState<Order[]>([]);
  const [completed, setCompleted] = useState<Order[]>([]);
  const [view, setView] = useState<'active' | 'history' | 'profile'>('active');

  // GPS Watch state
  const [gpsActive, setGpsActive] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const [uploadingProofOrderId, setUploadingProofOrderId] = useState<string | null>(null);

  // Driver registration form
  const [dName, setDName] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dLicense, setDLicense] = useState('');
  const [dVehicleType, setDVehicleType] = useState('Electric Scooter');
  const [dVehicleNum, setDVehicleNum] = useState('');
  const [dAvatar, setDAvatar] = useState('/src/assets/images/driver_courier_avatar_1795780232401.jpg');

  const loadDriverData = useCallback(async () => {
    if (!user || user.role !== 'driver') return;
    try {
      const res = await apiRequest<{
        driver: Driver | null;
        assigned: Order[];
        available_requests: Order[];
        completed: Order[];
      }>('/driver/deliveries');
      setDriver(res.driver);
      setAssigned(res.assigned);
      setAvailableRequests(res.available_requests);
      setCompleted(res.completed);
      if (!res.driver) {
        setDName(user.name);
        setDPhone(user.phone);
        setDEmail(user.email);
        setView('profile');
      }
    } catch (err) {
      pushToast('Driver sync error', err instanceof Error ? err.message : 'Unable to load deliveries', 'error');
    }
  }, [user, pushToast]);

  useEffect(() => {
    loadDriverData();
  }, [loadDriverData, realtimeVersion]);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsActive(false);
  }, []);

  // Automatically stop GPS tracking when no active deliveries remain
  useEffect(() => {
    if (assigned.length === 0 && gpsActive) {
      stopGpsWatch();
    }
  }, [assigned.length, gpsActive, stopGpsWatch]);

  useEffect(() => {
    return () => stopGpsWatch();
  }, [stopGpsWatch]);

  if (!user || user.role !== 'driver') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-violet-200 p-8 max-w-md text-center space-y-4">
          <Bike className="w-10 h-10 text-violet-800 mx-auto" />
          <h2 className="text-xl font-bold text-zinc-950">Delivery Driver Portal</h2>
          <p className="text-sm text-zinc-600">
            Sign in as a Delivery Driver (or switch to Vikram Singh / Arjun Rao) to accept deliveries, broadcast live
            GPS coordinates, and upload proof photos.
          </p>
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
          >
            Sign In / Switch to Driver
          </button>
        </div>
      </div>
    );
  }

  const pushCoordinates = async (orderId: string, lat: number, lng: number) => {
    try {
      const res = await apiRequest<{ eta_mins: number; distance_km: number }>(`/driver/deliveries/${orderId}/location`, {
        method: 'POST',
        body: JSON.stringify({ lat, lng }),
      });
      setDriver((prev) => (prev ? { ...prev, current_lat: lat, current_lng: lng } : prev));
      pushToast('Live GPS updated', `ETA ${res.eta_mins} min (${res.distance_km} km away)`, 'info');
    } catch (err) {
      stopGpsWatch();
      pushToast('Tracking stopped', err instanceof Error ? err.message : 'Delivery closed', 'info');
    }
  };

  const toggleBrowserGps = (orderId: string) => {
    if (gpsActive) {
      stopGpsWatch();
      pushToast('GPS sharing paused', undefined, 'info');
      return;
    }
    if (!navigator.geolocation) {
      pushToast('Geolocation unavailable', 'Use "Move Toward Customer" to test coordinate updates.', 'error');
      return;
    }
    setGpsActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        pushCoordinates(orderId, pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        stopGpsWatch();
        pushToast('GPS permission denied', 'Use the coordinate step control to share simulated route progress.', 'info');
      },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  };

  const moveOneStepCloser = (order: Order) => {
    const currLat = driver?.current_lat || order.shop_lat || 12.9718;
    const currLng = driver?.current_lng || order.shop_lng || 77.6412;
    const nextLat = Math.round((currLat + (order.delivery_lat - currLat) * 0.45) * 10000) / 10000;
    const nextLng = Math.round((currLng + (order.delivery_lng - currLng) * 0.45) * 10000) / 10000;
    pushCoordinates(order.id, nextLat, nextLng);
  };

  const handleProofUpload = async (orderId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingProofOrderId(orderId);
    try {
      const urls = await uploadImages(files);
      if (!urls[0]) throw new Error('Image upload failed.');
      await apiRequest(`/driver/deliveries/${orderId}/proof`, {
        method: 'POST',
        body: JSON.stringify({ image_url: urls[0] }),
      });
      pushToast('Delivery proof uploaded!', 'Visible immediately to Shop Owner & Customer.', 'success');
      loadDriverData();
    } catch (err) {
      pushToast('Proof upload failed', err instanceof Error ? err.message : 'Try again', 'error');
    } finally {
      setUploadingProofOrderId(null);
    }
  };

  const handleStatusUpdate = async (orderId: string, status: string) => {
    try {
      await apiRequest(`/driver/deliveries/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (status === 'delivered') {
        stopGpsWatch();
        pushToast('Order delivered! +₹45 earned', 'Live GPS tracking stopped automatically.', 'success');
      } else {
        pushToast('Status updated', status.replace(/_/g, ' '), 'success');
      }
      loadDriverData();
    } catch (err) {
      pushToast('Cannot update status', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const handleRegisterDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/driver/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: dName,
          phone: dPhone,
          email: dEmail,
          avatar_url: dAvatar,
          license_number: dLicense,
          vehicle_type: dVehicleType,
          vehicle_number: dVehicleNum,
        }),
      });
      await refreshProfile();
      await loadDriverData();
      setView('active');
      pushToast('Driver profile verified!', 'You can now accept deliveries.', 'success');
    } catch (err) {
      pushToast('Registration failed', err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFD] pb-24 md:pb-12">
      {/* Mobile-First Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-lg font-extrabold text-violet-950">ZapLocal Courier</span>
        </div>

        <div className="flex items-center gap-2">
          {driver && (
            <button
              type="button"
              onClick={async () => {
                await apiRequest('/driver/online', {
                  method: 'PATCH',
                  body: JSON.stringify({ is_online: !driver.is_online }),
                });
                loadDriverData();
              }}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border transition-colors ${
                driver.is_online
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-zinc-100 text-zinc-700 border-zinc-300'
              }`}
            >
              {driver.is_online ? 'Online' : 'Offline'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-700"
          >
            {user.name.split(' ')[0]}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Driver KPI Summary Strip */}
        {driver && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-zinc-200 p-4">
              <div className="text-xs text-zinc-500">Today&apos;s Earnings</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-violet-950 mt-1">
                ₹{driver.today_earnings}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-zinc-200 p-4">
              <div className="text-xs text-zinc-500">Assigned Active</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 mt-1">{assigned.length}</div>
            </div>
            <div className="bg-white rounded-2xl border border-zinc-200 p-4">
              <div className="text-xs text-zinc-500">Total Deliveries</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 mt-1">
                {driver.total_deliveries}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-zinc-200 p-4">
              <div className="text-xs text-zinc-500">Verification</div>
              <div className="text-sm font-bold text-emerald-700 mt-2 inline-flex items-center gap-1 capitalize">
                <ShieldCheck className="w-4 h-4" />
                {driver.verification_status}
              </div>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        {driver && (
          <div className="flex items-center gap-2">
            {[
              { id: 'active', label: `Active & Requests (${assigned.length + availableRequests.length})` },
              { id: 'history', label: `History (${completed.length})` },
              { id: 'profile', label: 'Driver Profile' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id as typeof view)}
                className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${
                  view === t.id ? 'bg-violet-800 text-white' : 'bg-white border border-zinc-200 text-zinc-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* ACTIVE DELIVERIES & REQUESTS */}
        {view === 'active' && driver && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-5">
              {assigned.length === 0 ? (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-2">
                  <Bike className="w-8 h-8 text-zinc-400 mx-auto" />
                  <p className="text-sm font-semibold text-zinc-800">No active delivery assigned right now</p>
                  <p className="text-xs text-zinc-500">
                    When a Shop Owner assigns you an order (or you claim a ready pickup), it appears here instantly.
                  </p>
                </div>
              ) : (
                assigned.map((ord) => (
                  <div key={ord.id} className="bg-white rounded-2xl border border-violet-200 p-5 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
                      <div>
                        <div className="text-xs font-mono font-bold text-violet-800">
                          {ord.order_code} · ₹{ord.final_amount} ({ord.payment_method.toUpperCase()})
                        </div>
                        <h2 className="text-lg font-bold text-zinc-950 mt-0.5">
                          Pickup: {ord.shop_name}
                        </h2>
                        <p className="text-xs text-zinc-600">{ord.shop_address}</p>
                      </div>
                      {!ord.driver_accepted && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/driver/deliveries/${ord.id}/respond`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'accept' }),
                              });
                              loadDriverData();
                              pushToast('Delivery accepted!', undefined, 'success');
                            }}
                            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                          >
                            Accept Delivery
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/driver/deliveries/${ord.id}/respond`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'reject' }),
                              });
                              loadDriverData();
                              pushToast('Delivery declined', undefined, 'info');
                            }}
                            className="min-h-[44px] px-4 rounded-xl border border-rose-300 text-rose-700 text-xs font-bold"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Customer Dropoff & Contacts */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#F4F2F9] space-y-2">
                        <div className="font-semibold text-zinc-900">Dropoff: {ord.customer_name}</div>
                        <div className="text-zinc-600">{ord.delivery_address}</div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <a
                            href={`tel:${ord.customer_phone}`}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-violet-200 font-semibold text-violet-900"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Call Customer
                          </a>
                          {ord.shop_phone && (
                            <a
                              href={`tel:${ord.shop_phone}`}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-violet-200 font-semibold text-violet-900"
                            >
                              <Store className="w-3.5 h-3.5" />
                              Call Shop
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Live GPS Broadcast Controls */}
                      <div className="p-3.5 rounded-xl border border-violet-200 space-y-2">
                        <div className="font-semibold text-zinc-900">Live GPS Location Sharing</div>
                        <div className="text-zinc-500 font-mono">
                          Current: {driver.current_lat.toFixed(4)}, {driver.current_lng.toFixed(4)}
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => toggleBrowserGps(ord.id)}
                            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                              gpsActive ? 'bg-emerald-600 text-white' : 'bg-violet-800 text-white'
                            }`}
                          >
                            <LocateFixed className="w-3.5 h-3.5" />
                            {gpsActive ? 'Stop GPS Watch' : 'Share Device GPS'}
                          </button>
                          <button
                            type="button"
                            onClick={() => moveOneStepCloser(ord)}
                            className="min-h-[40px] px-3 rounded-lg border border-violet-300 text-violet-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-violet-50"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Move Toward Customer
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Route Map with Google Maps Navigation Link */}
                    <HyperlocalMap
                      shopPoint={
                        ord.shop_lat && ord.shop_lng
                          ? { lat: ord.shop_lat, lng: ord.shop_lng, label: ord.shop_name }
                          : null
                      }
                      customerPoint={{ lat: ord.delivery_lat, lng: ord.delivery_lng, label: 'Customer' }}
                      driverPoint={{ lat: driver.current_lat, lng: driver.current_lng, label: 'You' }}
                      etaMins={ord.eta_mins}
                      navigationTarget={{ lat: ord.delivery_lat, lng: ord.delivery_lng }}
                      trackingActive
                      heightClass="h-56"
                    />

                    {/* 6-Step Delivery Status Buttons */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-zinc-900">Update Delivery Status</div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DRIVER_STEPS.map((st) => {
                          const isCurrent = ord.order_status === st.key;
                          return (
                            <button
                              key={st.key}
                              type="button"
                              onClick={() => handleStatusUpdate(ord.id, st.key)}
                              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-colors ${
                                isCurrent
                                  ? 'bg-violet-800 text-white border-violet-800'
                                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-violet-400'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Mandatory Delivery Proof Photo Upload */}
                    <div className="rounded-xl border border-violet-200 bg-[#F4F2F9] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-violet-950">Delivery Proof Photograph</div>
                          <div className="text-xs text-zinc-600">
                            Required before marking &quot;Delivered successfully&quot;
                          </div>
                        </div>
                        {ord.delivery_proof_url && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            Uploaded
                          </span>
                        )}
                      </div>

                      {ord.delivery_proof_url && (
                        <ResilientImage
                          src={ord.delivery_proof_url}
                          alt="Uploaded proof of delivery"
                          className="w-44 h-32 rounded-xl object-cover border border-violet-200"
                        />
                      )}

                      <div className="flex flex-wrap gap-3">
                        <label className="min-h-[44px] px-4 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-violet-900">
                          <Camera className="w-4 h-4" />
                          {uploadingProofOrderId === ord.id ? 'Uploading...' : 'Take Photo (Camera)'}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => handleProofUpload(ord.id, e.target.files)}
                          />
                        </label>
                        <label className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-violet-300 text-violet-900 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-violet-50">
                          <ImagePlus className="w-4 h-4" />
                          Upload from Gallery
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleProofUpload(ord.id, e.target.files)}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Available Pickup Pool */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                <h3 className="text-base font-bold text-zinc-950">Open Pickup Requests</h3>
                {availableRequests.length === 0 ? (
                  <p className="text-xs text-zinc-500">No unassigned ready-for-pickup orders right now.</p>
                ) : (
                  availableRequests.map((reqOrd) => (
                    <div key={reqOrd.id} className="p-3.5 rounded-xl border border-zinc-200 space-y-2 text-xs">
                      <div className="font-mono font-bold text-violet-900">{reqOrd.order_code} · ₹45 payout</div>
                      <div className="font-semibold text-zinc-900">{reqOrd.shop_name}</div>
                      <div className="text-zinc-500 line-clamp-2">To: {reqOrd.delivery_address}</div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/driver/deliveries/${reqOrd.id}/claim`, { method: 'POST' });
                          loadDriverData();
                          pushToast('Delivery claimed!', undefined, 'success');
                        }}
                        className="w-full min-h-[40px] rounded-xl bg-violet-800 text-white font-semibold"
                      >
                        Claim Delivery
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* DELIVERY HISTORY */}
        {view === 'history' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F2F9] text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Shop → Customer</th>
                  <th className="py-3 px-4">Payout</th>
                  <th className="py-3 px-4">Proof Photo</th>
                  <th className="py-3 px-4">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {completed.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 px-4 font-mono font-bold text-violet-950">{ord.order_code}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{ord.shop_name}</div>
                      <div className="text-zinc-500">{ord.delivery_address}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700">+₹45</td>
                    <td className="py-3 px-4">
                      {ord.delivery_proof_url ? (
                        <ResilientImage
                          src={ord.delivery_proof_url}
                          alt="Proof"
                          className="w-12 h-10 rounded object-cover border border-zinc-200"
                        />
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-500">
                      {new Date(ord.updated_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* DRIVER REGISTRATION / PROFILE */}
        {view === 'profile' && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 max-w-xl space-y-5">
            {driver ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <ResilientImage
                    src={driver.avatar_url}
                    alt={driver.full_name}
                    className="w-16 h-16 rounded-full object-cover border border-violet-200"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-zinc-950">{driver.full_name}</h2>
                    <div className="text-xs text-zinc-500">
                      {driver.phone} · {driver.email}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-zinc-100">
                  <div>
                    <span className="text-zinc-500">Driving Licence</span>
                    <div className="font-mono font-bold text-zinc-900 mt-0.5">{driver.license_number}</div>
                  </div>
                  <div>
                    <span className="text-zinc-500">Vehicle</span>
                    <div className="font-semibold text-zinc-900 mt-0.5">
                      {driver.vehicle_type} · {driver.vehicle_number}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterDriver} className="space-y-4">
                <div className="flex items-center gap-2 text-lg font-bold text-zinc-950">
                  <UserIcon className="w-5 h-5 text-violet-800" />
                  Complete Driver Registration
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={dName}
                    onChange={(e) => setDName(e.target.value)}
                    placeholder="Full Name"
                    className="px-3 py-2.5 text-sm border border-zinc-300 rounded-xl"
                  />
                  <input
                    type="tel"
                    required
                    value={dPhone}
                    onChange={(e) => setDPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="px-3 py-2.5 text-sm border border-zinc-300 rounded-xl"
                  />
                  <input
                    type="email"
                    required
                    value={dEmail}
                    onChange={(e) => setDEmail(e.target.value)}
                    placeholder="Email"
                    className="px-3 py-2.5 text-sm border border-zinc-300 rounded-xl"
                  />
                  <input
                    type="text"
                    required
                    value={dLicense}
                    onChange={(e) => setDLicense(e.target.value)}
                    placeholder="Driving Licence Number"
                    className="px-3 py-2.5 text-sm font-mono border border-zinc-300 rounded-xl"
                  />
                  <select
                    value={dVehicleType}
                    onChange={(e) => setDVehicleType(e.target.value)}
                    className="px-3 py-2.5 text-sm border border-zinc-300 rounded-xl bg-white"
                  >
                    <option value="Electric Scooter">Electric Scooter</option>
                    <option value="Motorcycle">Motorcycle</option>
                    <option value="E-Bike">E-Bike</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={dVehicleNum}
                    onChange={(e) => setDVehicleNum(e.target.value.toUpperCase())}
                    placeholder="Vehicle Number (KA-03-EV-1234)"
                    className="px-3 py-2.5 text-sm font-mono uppercase border border-zinc-300 rounded-xl"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-violet-300 text-violet-900 text-xs font-semibold cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  Upload Profile Photograph
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (!e.target.files?.length) return;
                      const urls = await uploadImages(e.target.files);
                      if (urls[0]) setDAvatar(urls[0]);
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
                >
                  Submit Driver Verification
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
