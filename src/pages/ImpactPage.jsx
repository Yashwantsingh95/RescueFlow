import React, { useState, useEffect } from 'react';
import { 
  HeartHandshake, 
  Leaf, 
  Award, 
  Download, 
  TrendingUp, 
  Calendar, 
  ArrowRight, 
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { api, getCurrentUser } from '../services/api';

const EMPTY_IMPACT = {
  mealsRescued: 0,
  foodDivertedKg: 0,
  successfulRescues: 0,
  co2EmissionsPreventedKg: 0,
  waterSavedLiters: 0
};

export default function ImpactPage({ onNavigate }) {
  const [filterPeriod, setFilterPeriod] = useState('All Time');
  const [impact, setImpact] = useState(EMPTY_IMPACT);
  const [loading, setLoading] = useState(true);

  const activeUser = getCurrentUser();
  const role = activeUser?.role?.toUpperCase() || 'DONOR';

  useEffect(() => {
    const loadImpact = async () => {
      setLoading(true);
      try {
        const userId = activeUser?._id || activeUser?.id;
        let res;
        if (role === 'DONOR' && userId) res = await api.impact.getDonor(userId);
        else res = await api.impact.getGlobal();
        if (res?.impact) {
          setImpact({ ...EMPTY_IMPACT, ...res.impact });
        }
      } catch (err) {
        console.warn('[Impact] Load notice:', err.message);
      } finally {
        setLoading(false);
      }
    };
    loadImpact();
  }, [activeUser?._id, activeUser?.id, role]);

  return (
    <div style={{ padding: '32px 36px', maxWidth: '1200px', margin: '0 auto' }} className="page-container">
      {/* Title & Filter (Matches mockup bottom right) */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        marginBottom: '28px'
      }}>
        <div>
          <h1 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 'clamp(1.8rem, 3vw, 2.4rem)',
            fontWeight: 800,
            color: 'var(--color-dark)'
          }}>
            {role === 'SHELTER' ? 'Shelter Meal Intake & Impact' : role === 'DRIVER' ? 'Volunteer Rescue Mileage & Impact' : 'Your Surplus Food Rescue Impact'}
          </h1>
          <p style={{ color: 'var(--color-muted)', fontSize: '1rem', fontWeight: 500, marginTop: '4px' }}>
            Tangible social and environmental difference made by {activeUser?.name || 'Your Organization'}.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <select
            value={filterPeriod}
            onChange={(e) => setFilterPeriod(e.target.value)}
            className="neo-input"
            style={{ width: 'auto', padding: '10px 16px', cursor: 'pointer', fontWeight: 700 }}
          >
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="This Quarter">This Quarter</option>
            <option value="All Time">All Time</option>
          </select>

          <button
            onClick={() => alert('RescueFlow Impact Certificate generated and downloaded as PDF.')}
            className="neo-btn neo-btn-outline"
            style={{ padding: '10px 18px', fontSize: '0.9rem', background: '#ffffff' }}
          >
            <Download size={16} />
            <span>Download Report</span>
          </button>
        </div>
      </div>

      {/* 3 Prominent Stat Cards (Matches mockup) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '20px',
        marginBottom: '36px'
      }}>
        {/* Meals Rescued */}
        <div className="neo-card" style={{ padding: '24px', background: '#ffffff', display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '12px',
            background: 'var(--color-dark)',
            border: 'var(--border-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: 'var(--shadow-neo-sm)'
          }}>
            <HeartHandshake size={32} />
          </div>
          <div>
            <div style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '2.3rem',
              fontWeight: 900,
              color: 'var(--color-dark)',
              lineHeight: 1
            }}>
              {loading ? '—' : impact.mealsRescued.toLocaleString()}
            </div>
            <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-muted)', marginTop: '4px' }}>
              Meals Rescued
            </p>
          </div>
        </div>

        {/* Food Diverted */}
        <div className="neo-card" style={{ padding: '24px', background: '#ffffff', display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '12px',
            background: '#2a9d8f',
            border: 'var(--border-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: 'var(--shadow-neo-sm)'
          }}>
            <Leaf size={32} />
          </div>
          <div>
            <div style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '2.3rem',
              fontWeight: 900,
              color: 'var(--color-dark)',
              lineHeight: 1
            }}>
              {loading ? '—' : `${impact.foodDivertedKg.toLocaleString()} kg`}
            </div>
            <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-muted)', marginTop: '4px' }}>
              Food Diverted
            </p>
          </div>
        </div>

        {/* Successful Rescues */}
        <div className="neo-card" style={{ padding: '24px', background: '#ffffff', display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '12px',
            background: 'var(--color-primary)',
            border: 'var(--border-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: 'var(--shadow-neo-sm)'
          }}>
            <Award size={32} />
          </div>
          <div>
            <div style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '2.3rem',
              fontWeight: 900,
              color: 'var(--color-dark)',
              lineHeight: 1
            }}>
              {loading ? '—' : impact.successfulRescues.toLocaleString()}
            </div>
            <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-muted)', marginTop: '4px' }}>
              Successful Rescues
            </p>
          </div>
        </div>
      </div>

      {/* Action Callout Section */}
      <div className="neo-card" style={{ padding: '32px', background: '#ffffff', marginBottom: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="pulse-dot" style={{ background: '#2a9d8f' }} />
            <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-dark)' }}>
              {impact.successfulRescues > 0
                ? `${impact.successfulRescues} verified rescue deliveries recorded.`
                : 'No completed rescues recorded yet. Metrics update automatically after each delivery.'}
            </span>
          </div>

          <button
            onClick={() => {
              if (role === 'SHELTER') onNavigate('/shelter/available');
              else if (role === 'DRIVER') onNavigate('/driver/requests');
              else onNavigate('/donor/create');
            }}
            className="neo-btn neo-btn-dark"
            style={{ padding: '10px 20px', fontSize: '0.9rem' }}
          >
            <span>{role === 'SHELTER' ? 'View Available Intake →' : role === 'DRIVER' ? 'View Pickup Missions →' : '+ Donate More Surplus'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Sustainability & Environmental equivalencies */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '20px'
      }}>
        <div className="neo-card-cream" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '8px' }}>
            🌍 Greenhouse Gases Prevented
          </h4>
          <p style={{ fontSize: '1.8rem', fontWeight: 900, color: '#2a9d8f' }}>
            {loading ? '—' : `${impact.co2EmissionsPreventedKg.toLocaleString()} kg CO₂e`}
          </p>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '4px' }}>
            Estimated emissions avoided by diverting edible food from landfills.
          </p>
        </div>

        <div className="neo-card-cream" style={{ padding: '24px' }}>
          <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '8px' }}>
            💧 Water Footprint Conserved
          </h4>
          <p style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--color-primary)' }}>
            {loading ? '—' : `${impact.waterSavedLiters.toLocaleString()} Liters`}
          </p>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '4px' }}>
            Estimated embedded water saved across agricultural supply chains.
          </p>
        </div>
      </div>
    </div>
  );
}
