import React, { useState } from 'react';
import {
  HeartHandshake,
  Building2,
  Store,
  Truck,
  MapPin,
  Phone,
  Crosshair,
  Loader2,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { requestCurrentPosition } from '../services/locationService';

export default function GoogleOnboardingPage({ user, onComplete, onLogout }) {
  const [role, setRole] = useState((user?.role || 'DONOR').toUpperCase());
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [vehicle, setVehicle] = useState('');
  const [address, setAddress] = useState(user?.location?.address || '');
  const [coords, setCoords] = useState(
    user?.location?.coordinates?.length === 2
      ? { lat: user.location.coordinates[1], lng: user.location.coordinates[0] }
      : null
  );
  const [locLoading, setLocLoading] = useState(false);
  const [locStatus, setLocStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUseGPS = async () => {
    setLocLoading(true);
    setLocStatus('');
    setError('');
    try {
      const pos = await requestCurrentPosition();
      setCoords({ lat: pos.latitude, lng: pos.longitude });
      try {
        const rev = await api.locations.reverse(pos.latitude, pos.longitude);
        setAddress(rev?.address || `${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}`);
        setLocStatus('Location detected and address filled.');
      } catch {
        setAddress(`${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}`);
        setLocStatus('GPS coordinates captured.');
      }
    } catch (err) {
      setError(`GPS error: ${err.message}`);
    } finally {
      setLocLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter your name or organization name.');
      return;
    }
    if (role === 'DRIVER' && !phone.trim()) {
      setError('Phone number is required for drivers so donors and shelters can coordinate pickups.');
      return;
    }
    if ((role === 'DONOR' || role === 'SHELTER') && !address.trim()) {
      setError('Please enter your address or click "Use My GPS".');
      return;
    }

    setSaving(true);
    try {
      const res = await api.auth.completeOnboarding({
        name: name.trim(),
        role,
        phone: phone.trim(),
        vehicle: role === 'DRIVER' ? vehicle.trim() : '',
        address: address.trim(),
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {})
      });
      if (res?.user && onComplete) {
        onComplete(res.user);
      }
    } catch (err) {
      setError(err.message || 'Could not save your details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isAddressRequired = role === 'DONOR' || role === 'SHELTER';
  const isPhoneRequired = role === 'DRIVER';

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--color-bg)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 20px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
        <div style={{
          width: '38px',
          height: '38px',
          background: 'var(--color-primary)',
          border: 'var(--border-dark)',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ffffff'
        }}>
          <HeartHandshake size={22} strokeWidth={2.5} />
        </div>
        <span style={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: '1.5rem',
          fontWeight: 900,
          color: 'var(--color-dark)'
        }}>
          RESCUEFLOW
        </span>
      </div>

      <div className="neo-card" style={{ width: '100%', maxWidth: '560px', padding: '32px', background: '#ffffff' }}>
        <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '1.7rem', fontWeight: 800, marginBottom: '6px' }}>
          Complete Your Profile
        </h1>
        <p style={{ color: 'var(--color-muted)', fontSize: '0.92rem', marginBottom: '22px' }}>
          Welcome{user?.email ? `, ${user.email}` : ''}! Add a few basic details to finish setting up your account.
        </p>

        {error && (
          <div style={{
            background: '#fee2e2',
            border: '2px solid #b91c1c',
            color: '#b91c1c',
            borderRadius: '8px',
            padding: '12px 14px',
            fontSize: '0.88rem',
            fontWeight: 700,
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, marginBottom: '8px' }}>
              Your Role
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {[
                { key: 'SHELTER', label: 'Shelter', icon: Building2 },
                { key: 'DONOR', label: 'Donor', icon: Store },
                { key: 'DRIVER', label: 'Driver', icon: Truck }
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRole(key)}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '10px',
                    border: 'var(--border-dark)',
                    background: role === key ? 'var(--color-primary)' : 'var(--color-bg)',
                    color: role === key ? '#ffffff' : 'var(--color-dark)',
                    fontFamily: 'inherit',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Icon size={20} />
                  <span style={{ fontSize: '0.88rem' }}>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, marginBottom: '6px' }}>
              {role === 'SHELTER' ? 'Shelter Name' : role === 'DONOR' ? 'Organization / Restaurant Name' : 'Full Name'} *
            </label>
            <input
              type="text"
              required
              className="neo-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === 'DRIVER' ? 'Enter your full name' : 'Enter organization name'}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, marginBottom: '6px' }}>
              Phone Number {isPhoneRequired ? '*' : '(Optional)'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="tel"
                required={isPhoneRequired}
                className="neo-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter contact phone number"
                style={{ paddingLeft: '40px' }}
              />
              <Phone size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted)' }} />
            </div>
          </div>

          {role === 'DRIVER' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, marginBottom: '6px' }}>
                Vehicle Details (Optional)
              </label>
              <input
                type="text"
                className="neo-input"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                placeholder="e.g. Electric Van, Car, Scooter"
              />
            </div>
          )}

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 800 }}>
                {role === 'DRIVER' ? 'Base Area / Address (Optional)' : 'Address *'}
              </label>
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={locLoading}
                className="neo-btn neo-btn-outline"
                style={{ padding: '4px 10px', fontSize: '0.78rem', background: '#ffffff', display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                {locLoading ? <Loader2 size={13} className="anim-spin" /> : <Crosshair size={13} />}
                <span>{locLoading ? 'Locating...' : 'Use My GPS'}</span>
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                required={isAddressRequired}
                className="neo-input"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setCoords(null);
                }}
                placeholder="Enter your street address or use GPS"
                style={{ paddingLeft: '40px' }}
              />
              <MapPin size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted)' }} />
            </div>
            {locStatus && (
              <span style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#1b4332', marginTop: '5px' }}>
                {locStatus}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="neo-btn neo-btn-dark"
            style={{ width: '100%', padding: '14px', fontSize: '1rem', marginTop: '4px' }}
          >
            {saving ? (
              <Loader2 size={18} className="anim-spin" />
            ) : (
              <>
                <span>Save & Continue</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-muted)',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              Sign out instead
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
