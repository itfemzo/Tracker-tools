import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";

// --- Configuration & Styles ---
const API_KEY = process.env.API_KEY;

const styles: Record<string, React.CSSProperties> = {
  container: {
    fontFamily: '"Courier New", Courier, monospace',
    backgroundColor: '#0a0a0a',
    color: '#00ff41',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    borderBottom: '1px solid #333',
    padding: '1rem',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#111',
    zIndex: 10,
  },
  logo: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    letterSpacing: '2px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  main: {
    display: 'flex',
    flex: 1,
    height: 'calc(100vh - 70px)',
  },
  sidebar: {
    width: '350px',
    borderRight: '1px solid #333',
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    backgroundColor: '#0f0f0f',
    overflowY: 'auto',
    zIndex: 5,
  },
  mapArea: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
    marginBottom: '1rem',
  },
  label: {
    fontSize: '0.8rem',
    color: '#888',
    textTransform: 'uppercase',
  },
  input: {
    background: '#1a1a1a',
    border: '1px solid #333',
    color: '#fff',
    padding: '10px',
    fontFamily: 'inherit',
    fontSize: '1rem',
    borderRadius: '4px',
  },
  button: {
    background: '#00ff41',
    color: '#000',
    border: 'none',
    padding: '12px',
    fontWeight: 'bold',
    cursor: 'pointer',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    marginTop: '10px',
    borderRadius: '2px',
  },
  buttonDisabled: {
    background: '#333',
    color: '#666',
    cursor: 'not-allowed',
  },
  logBox: {
    background: '#050505',
    border: '1px solid #222',
    height: '150px',
    overflowY: 'auto',
    padding: '10px',
    fontSize: '0.75rem',
    fontFamily: '"Lucida Console", Monaco, monospace',
    color: '#00cc00',
  },
  panel: {
    background: '#111',
    border: '1px solid #333',
    padding: '1rem',
    borderRadius: '4px',
  },
  panelTitle: {
    margin: '0 0 10px 0',
    fontSize: '0.9rem',
    color: '#fff',
    borderBottom: '1px solid #222',
    paddingBottom: '5px',
    display: 'flex',
    justifyContent: 'space-between',
  },
  chatBox: {
    marginTop: 'auto',
    borderTop: '1px solid #333',
    paddingTop: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  chatMessage: {
    background: '#1a1a1a',
    padding: '10px',
    borderRadius: '4px',
    fontSize: '0.9rem',
    lineHeight: '1.4',
    color: '#ddd',
  },
  statusIndicator: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    display: 'inline-block',
    marginRight: '8px',
  },
  overlay: {
    position: 'absolute',
    top: '20px',
    right: '20px',
    background: 'rgba(0,0,0,0.8)',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #444',
    color: '#fff',
    maxWidth: '300px',
    pointerEvents: 'none',
    zIndex: 20,
  },
  alertOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: 'radial-gradient(circle, transparent 50%, rgba(255, 0, 0, 0.4) 100%)',
    boxShadow: 'inset 0 0 50px red',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    pointerEvents: 'none',
    animation: 'flash 0.5s infinite alternate',
  }
};

// --- Interfaces ---
interface Waypoint {
    lat: number;
    lng: number;
    notes?: string;
}

interface TargetState {
    lat: number;
    lng: number;
    alt?: number;
    heading?: number;
}

// --- Helper Functions ---
function generateRandomOffset(lat: number, lng: number) {
  // Generate a random location within ~500m
  const latOffset = (Math.random() - 0.5) * 0.01;
  const lngOffset = (Math.random() - 0.5) * 0.01;
  // Random altitude between 10m and 100m
  const alt = Math.floor(Math.random() * 90) + 10;
  return { lat: lat + latOffset, lng: lng + lngOffset, alt };
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // metres
  const φ1 = lat1 * Math.PI/180;
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round(R * c);
}

function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number) {
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) -
            Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    
    let brng = Math.atan2(y, x);
    brng = brng * 180 / Math.PI; // to degrees
    return (brng + 360) % 360; // normalize to 0-360
}

function getCardinalDirection(bearing: number) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(bearing / 45) % 8;
    return directions[index];
}

// --- Icons ---
const RadarIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />
    <path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    <path d="M12 2v2" /><path d="M12 22v-2" /><path d="M2 12h2" /><path d="M22 12h-2" />
  </svg>
);

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const ShieldIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const ActivityIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);

const PathIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="4" cy="4" r="2" />
    <circle cx="20" cy="20" r="2" />
    <circle cx="12" cy="12" r="2" />
    <line x1="6" y1="6" x2="18" y2="18" strokeDasharray="4 4"/>
  </svg>
);

const NavigationIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polygon points="3 11 22 2 13 21 11 13 3 11" />
    </svg>
);

const TrafficIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
    <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
    <line x1="6" y1="6" x2="6" y2="6" />
    <line x1="6" y1="18" x2="6" y2="18" />
  </svg>
);

// --- Components ---

const MapRadar = ({ 
    userPos, 
    targetPos, 
    tracking,
    waypoints,
    isAddingWaypoints,
    targetHistory,
    signalStrength,
    onMapClick,
    onWaypointUpdate,
    onWaypointDelete,
    geofenceAnchor,
    geofenceRadius,
    isAlerting,
    lastWaypointArrival,
    showNavigation,
    showTraffic
}: { 
    userPos: { lat: number; lng: number } | null; 
    targetPos: TargetState | null; 
    tracking: boolean;
    waypoints: Waypoint[];
    isAddingWaypoints: boolean;
    targetHistory: TargetState[];
    signalStrength: number;
    onMapClick?: (lat: number, lng: number) => void;
    onWaypointUpdate?: (index: number, notes: string) => void;
    onWaypointDelete?: (index: number) => void;
    geofenceAnchor: { lat: number; lng: number } | null;
    geofenceRadius: number;
    isAlerting: boolean;
    lastWaypointArrival?: number;
    showNavigation: boolean;
    showTraffic: boolean;
}) => {
  const [arrivalPing, setArrivalPing] = useState(false);
  const [selectedWpIndex, setSelectedWpIndex] = useState<number | null>(null);
  const [tempNotes, setTempNotes] = useState('');

  // Generate simulated traffic roads
  const trafficRoads = useMemo(() => {
    const roads = [];
    // Generate 12 random roads
    for(let i=0; i<12; i++) {
        const isHoriz = Math.random() > 0.5;
        const start = Math.random() * 100;
        const offset = (Math.random() - 0.5) * 30; // Curve deviation
        
        let d = '';
        if(isHoriz) {
            d = `M -10 ${start} Q 50 ${start + offset} 110 ${start}`;
        } else {
            d = `M ${start} -10 Q ${start + offset} 50 ${start} 110`;
        }
        
        const type = Math.random();
        let color = '#00ff41'; // Green (Fast)
        let speed = 2; // Animation duration seconds (lower is faster)
        let opacity = 0.3;
        
        if (type > 0.6) { 
            color = '#ffaa00'; // Orange (Medium)
            speed = 5; 
            opacity = 0.5;
        }
        if (type > 0.85) { 
            color = '#ff0000'; // Red (Slow/Stop)
            speed = 15; 
            opacity = 0.7;
        }

        roads.push({ d, color, speed, opacity, id: i });
    }
    return roads;
  }, []);

  useEffect(() => {
    if (lastWaypointArrival && lastWaypointArrival > 0) {
        setArrivalPing(true);
        const t = setTimeout(() => setArrivalPing(false), 600);
        return () => clearTimeout(t);
    }
  }, [lastWaypointArrival]);

  useEffect(() => {
      if (selectedWpIndex !== null) {
          // If waypoint was deleted or consumed by simulation, close popup
          if (!waypoints[selectedWpIndex]) {
              setSelectedWpIndex(null);
              setTempNotes('');
          } else {
              setTempNotes(waypoints[selectedWpIndex].notes || '');
          }
      }
  }, [selectedWpIndex, waypoints]);

  if (!userPos) return <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', color:'#333'}}>NO GPS SIGNAL</div>;
  
  // Scale factor: 0.01 degrees ~= 1km. Let's make the view roughly 2km wide.
  const scale = 4000; 

  // Helper to convert lat/lng to percent x/y
  const getPos = (lat: number, lng: number) => {
    const latDiff = lat - userPos.lat;
    const lngDiff = lng - userPos.lng;
    const x = 50 + (lngDiff * scale);
    const y = 50 - (latDiff * scale);
    return { x, y };
  }

  let targetStyle: React.CSSProperties = { display: 'none' };
  let navLine = null;
  
  if (targetPos && tracking) {
    const { x, y } = getPos(targetPos.lat, targetPos.lng);
    
    targetStyle = {
      display: 'block',
      position: 'absolute',
      left: `${x}%`,
      top: `${y}%`,
      width: '20px',
      height: '20px',
      borderRadius: '50%',
      backgroundColor: isAlerting ? 'red' : 'red',
      boxShadow: isAlerting ? '0 0 40px red' : '0 0 20px red',
      transform: 'translate(-50%, -50%)',
      animation: 'pulse 1s infinite'
    };

    if (showNavigation) {
        navLine = (
            <g>
                {/* Navigation Line */}
                <line 
                    x1="50" y1="50" x2={x} y2={y}
                    stroke="#0099ff"
                    strokeWidth="0.8"
                    strokeDasharray="4 2"
                    className="nav-line-anim"
                    opacity="0.8"
                />
                {/* Mid-point label for distance (approximate visual) */}
                <text
                    x={(50 + x) / 2} 
                    y={(50 + y) / 2}
                    fill="#0099ff"
                    fontSize="2.5"
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    style={{ textShadow: '0 0 3px black', fontWeight:'bold' }}
                >
                    {(calculateDistance(userPos.lat, userPos.lng, targetPos.lat, targetPos.lng)).toFixed(0)}m
                </text>
            </g>
        );
    }
  }

  // Calculate Geofence size in %
  let geofenceStyle: React.CSSProperties = {};
  if (geofenceAnchor) {
    const { x, y } = getPos(geofenceAnchor.lat, geofenceAnchor.lng);
    const radiusDeg = geofenceRadius / 111320;
    const diameterPercent = radiusDeg * scale * 2;
    
    geofenceStyle = {
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: `${diameterPercent}%`,
        height: `${diameterPercent}%`,
        borderRadius: '50%',
        border: isAlerting ? '3px solid red' : '2px dashed #00ff41',
        backgroundColor: isAlerting ? 'rgba(255,0,0,0.1)' : 'rgba(0,255,65,0.05)',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 1
    };
  }

  // Calculate Heading for Compass
  let compassRotation = 0;
  const hasPhysicsHeading = targetPos?.heading !== undefined;
  const hasHistory = targetHistory.length >= 2;
  const showCompass = tracking && (hasPhysicsHeading || hasHistory);
  
  if (showCompass) {
      if (hasPhysicsHeading) {
          compassRotation = targetPos!.heading!;
      } else if (hasHistory) {
          const p1 = targetHistory[targetHistory.length - 2];
          const p2 = targetHistory[targetHistory.length - 1];
          const pos1 = getPos(p1.lat, p1.lng);
          const pos2 = getPos(p2.lat, p2.lng);
          
          const dx = pos2.x - pos1.x;
          const dy = pos2.y - pos1.y;
          compassRotation = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
      }
  }

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
      // Check if we clicked something interactive that handles its own click
      if ((e.target as HTMLElement).closest('.waypoint-node')) return;
      if ((e.target as HTMLElement).closest('.waypoint-popup')) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      
      const pctX = (clickX / rect.width) * 100;
      const pctY = (clickY / rect.height) * 100;

      // PROXIMITY CHECK for forgiving waypoint selection
      // Find closest waypoint within threshold
      let closestWpIndex = -1;
      let minDistance = 1000;
      const SELECTION_THRESHOLD = 5; // 5% of container size

      waypoints.forEach((wp, i) => {
          const { x, y } = getPos(wp.lat, wp.lng);
          // Euclidean distance in percentage
          const dist = Math.sqrt(Math.pow(pctX - x, 2) + Math.pow(pctY - y, 2));
          if (dist < minDistance) {
              minDistance = dist;
              closestWpIndex = i;
          }
      });

      // If clicked close enough to a waypoint, select it instead of map action
      if (closestWpIndex !== -1 && minDistance <= SELECTION_THRESHOLD) {
          setSelectedWpIndex(closestWpIndex);
          return;
      }

      // If clicked empty space while a WP is selected, deselect it
      if (selectedWpIndex !== null) {
          setSelectedWpIndex(null);
          return; 
      }
      
      if (!onMapClick) return;

      const lngDiff = (pctX - 50) / scale;
      const latDiff = (50 - pctY) / scale;
      
      onMapClick(userPos.lat + latDiff, userPos.lng + lngDiff);
  };

  // Generate Path SVG
  const pathPoints = [];
  if (targetPos) pathPoints.push(getPos(targetPos.lat, targetPos.lng));
  waypoints.forEach(wp => pathPoints.push(getPos(wp.lat, wp.lng)));

  const svgPath = pathPoints.map((p, i) => 
    `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
  ).join(' ');

  // Refined Signal Visuals Logic
  const signalColor = signalStrength > 75 ? '#00ff41' : signalStrength > 40 ? '#ffff00' : '#ff0000';
  
  // Dynamic Animation Selection
  const rippleAnimation = signalStrength < 40 
    ? 'ripple-erratic 0.4s infinite steps(4)' 
    : signalStrength > 75 
        ? 'ripple 0.8s infinite ease-out' 
        : 'ripple 1.5s infinite ease-out';

  const arcSpinAnimation = signalStrength < 40
    ? 'spin-erratic 2s infinite linear'
    : 'spin 4s infinite linear';

  // Arc Calculation
  const arcRadius = 24;
  const arcCircumference = 2 * Math.PI * arcRadius;
  const arcDashOffset = arcCircumference - ((signalStrength / 100) * arcCircumference);

  return (
    <div 
        onClick={handleContainerClick}
        style={{
            width:'100%', 
            height:'100%', 
            position:'relative', 
            cursor: isAddingWaypoints ? 'alias' : 'crosshair',
            background: `
                radial-gradient(circle, transparent 20%, #0a0a0a 21%, #0a0a0a 22%, transparent 23%),
                radial-gradient(circle, transparent 40%, #0a0a0a 41%, #0a0a0a 42%, transparent 43%),
                radial-gradient(circle, transparent 60%, #0a0a0a 61%, #0a0a0a 62%, transparent 63%),
                linear-gradient(rgba(0, 255, 65, 0.1) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0, 255, 65, 0.1) 1px, transparent 1px)
            `, 
            backgroundSize: '100% 100%, 100% 100%, 100% 100%, 50px 50px, 50px 50px'
        }}
    >
      {/* Geofence Zone */}
      {geofenceAnchor && <div style={geofenceStyle} />}

      {/* SVG Layer for Paths, History, Navigation, and Traffic */}
      <svg 
            viewBox="0 0 100 100" 
            preserveAspectRatio="none"
            style={{position:'absolute', top:0, left:0, width:'100%', height:'100%', pointerEvents:'none'}}
        >
            {/* Live Traffic Layer */}
            {showTraffic && trafficRoads.map((road) => (
                <path
                    key={road.id}
                    d={road.d}
                    stroke={road.color}
                    strokeWidth={road.color === '#ff0000' ? '1.5' : '0.8'}
                    fill="none"
                    strokeDasharray="5 5"
                    opacity={road.opacity}
                    style={{
                        animation: `dashflow ${road.speed}s linear infinite`
                    }}
                />
            ))}

            {/* Full History (Faint) */}
            {targetHistory.length > 1 && (
                <polyline
                    points={targetHistory.map(p => {
                        const {x, y} = getPos(p.lat, p.lng);
                        return `${x},${y}`;
                    }).join(' ')}
                    fill="none"
                    stroke={isAlerting ? 'red' : 'rgba(255,0,0,0.3)'}
                    strokeWidth="0.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            )}
            
            {/* Recent History (Dotted, Distinct) */}
            {targetHistory.length > 1 && (
                <polyline
                    points={targetHistory.slice(-5).map(p => {
                        const {x, y} = getPos(p.lat, p.lng);
                        return `${x},${y}`;
                    }).join(' ')}
                    fill="none"
                    stroke={isAlerting ? '#ff0000' : '#ff4444'}
                    strokeWidth="0.6"
                    strokeDasharray="1 2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.9"
                />
            )}

            {/* Waypoint Path */}
            {tracking && pathPoints.length > 1 && (
                <path d={svgPath} stroke="#00ffff" strokeWidth="0.5" fill="none" strokeDasharray="4" opacity="0.6" />
            )}

            {/* Navigation Line */}
            {navLine}
      </svg>

      {/* Waypoints */}
      {waypoints.map((wp, i) => {
          const { x, y } = getPos(wp.lat, wp.lng);
          const isSelected = selectedWpIndex === i;
          return (
            <div 
                key={i} 
                className="waypoint-node"
                onClick={(e) => {
                    e.stopPropagation();
                    setSelectedWpIndex(i);
                }}
                style={{
                    position: 'absolute',
                    left: `${x}%`,
                    top: `${y}%`,
                    width: isSelected ? '14px' : '8px',
                    height: isSelected ? '14px' : '8px',
                    background: '#00ffff',
                    borderRadius: '50%',
                    transform: 'translate(-50%, -50%)',
                    boxShadow: isSelected ? '0 0 10px #00ffff, 0 0 20px #00ffff' : '0 0 5px #00ffff',
                    pointerEvents: 'all', // Enable clicks
                    cursor: 'pointer',
                    opacity: 0.9,
                    zIndex: 10,
                    border: isSelected ? '2px solid white' : 'none',
                    transition: 'all 0.2s ease'
                }} 
            >
                {wp.notes && (
                    <div style={{
                        position: 'absolute',
                        top: '-15px',
                        left: '50%',
                        transform: 'translate(-50%, 0)',
                        background: '#000',
                        padding: '2px 4px',
                        fontSize: '8px',
                        borderRadius: '2px',
                        border: '1px solid #00ffff',
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none'
                    }}>
                        NOTE
                    </div>
                )}
            </div>
          )
      })}

      {/* Waypoint Editor Popup */}
      {selectedWpIndex !== null && waypoints[selectedWpIndex] && (
          <div 
            className="waypoint-popup"
            onClick={(e) => e.stopPropagation()}
            style={{
                position: 'absolute',
                left: `calc(${getPos(waypoints[selectedWpIndex].lat, waypoints[selectedWpIndex].lng).x}% + 15px)`,
                top: `calc(${getPos(waypoints[selectedWpIndex].lat, waypoints[selectedWpIndex].lng).y}% - 50px)`,
                width: '200px',
                background: 'rgba(10, 10, 10, 0.95)',
                border: '1px solid #00ffff',
                borderRadius: '4px',
                padding: '10px',
                color: '#00ffff',
                zIndex: 100,
                boxShadow: '0 0 20px rgba(0, 255, 255, 0.2)',
                backdropFilter: 'blur(4px)'
            }}
          >
              <div style={{borderBottom: '1px solid #333', paddingBottom: '5px', marginBottom: '8px', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between'}}>
                  <span>DATA NODE {selectedWpIndex + 1}</span>
                  <button 
                    onClick={() => setSelectedWpIndex(null)} 
                    style={{background:'none', border:'none', color:'#666', cursor:'pointer', fontSize:'1rem', lineHeight: 0}}
                  >×</button>
              </div>
              <div style={{fontSize: '0.7rem', color: '#888', marginBottom: '8px'}}>
                  LAT: {waypoints[selectedWpIndex].lat.toFixed(6)}<br/>
                  LNG: {waypoints[selectedWpIndex].lng.toFixed(6)}
              </div>
              <textarea
                value={tempNotes}
                onChange={(e) => setTempNotes(e.target.value)}
                placeholder="ADD STRATEGIC NOTES..."
                style={{
                    width: '100%',
                    height: '50px',
                    background: '#111',
                    border: '1px solid #333',
                    color: '#fff',
                    fontSize: '0.8rem',
                    padding: '5px',
                    marginBottom: '8px',
                    fontFamily: 'inherit',
                    resize: 'none'
                }}
              />
              <div style={{display: 'flex', gap: '5px'}}>
                  <button
                    onClick={() => {
                        if(onWaypointUpdate) onWaypointUpdate(selectedWpIndex, tempNotes);
                        setSelectedWpIndex(null);
                    }}
                    style={{
                        flex: 1,
                        background: '#00ffff',
                        color: '#000',
                        border: 'none',
                        padding: '4px',
                        fontSize: '0.7rem',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                    }}
                  >
                      SAVE
                  </button>
                  <button
                    onClick={() => {
                        if(onWaypointDelete) onWaypointDelete(selectedWpIndex);
                        setSelectedWpIndex(null);
                    }}
                    style={{
                        flex: 1,
                        background: '#333',
                        color: 'red',
                        border: '1px solid red',
                        padding: '4px',
                        fontSize: '0.7rem',
                        cursor: 'pointer'
                    }}
                  >
                      DELETE
                  </button>
              </div>
          </div>
      )}

      {/* User Dot */}
      <div style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: '12px',
        height: '12px',
        background: '#00ff41',
        borderRadius: '50%',
        transform: 'translate(-50%, -50%)',
        boxShadow: '0 0 15px #00ff41',
        pointerEvents: 'none',
        zIndex: 2
      }} />
      <div style={{
        position: 'absolute',
        left: '50%',
        top: 'calc(50% + 15px)',
        transform: 'translate(-50%, 0)',
        fontSize: '10px',
        color: '#00ff41',
        pointerEvents: 'none',
        zIndex: 2
      }}>YOU</div>

      {/* Target Dot & Signal Visuals */}
      {tracking && targetPos && (
        <>
            {/* Compass Indicator */}
            {showCompass && (
                <div style={{
                    position: 'absolute',
                    left: targetStyle.left,
                    top: targetStyle.top,
                    width: '0',
                    height: '0',
                    transform: `translate(-50%, -50%) rotate(${compassRotation}deg)`,
                    transition: 'transform 0.2s linear',
                    zIndex: 4,
                    pointerEvents: 'none'
                }}>
                   {/* Orbiting Needle */}
                   <div style={{
                       position: 'absolute',
                       top: '-26px', 
                       left: '-4px',
                       width: '0',
                       height: '0',
                       // Arrow shape
                   }}>
                       <svg width="8" height="8" viewBox="0 0 10 10" style={{overflow:'visible'}}>
                           {/* Glow circle */}
                           <circle cx="5" cy="5" r="8" fill="rgba(0, 255, 255, 0.1)" stroke="none" />
                           {/* Arrow */}
                           <polygon points="5,0 9,10 5,8 1,10" fill="#00ffff" stroke="none" />
                       </svg>
                   </div>
                </div>
            )}
            
            {/* Waypoint Arrival Effect */}
            {arrivalPing && (
                <div style={{
                    position: 'absolute',
                    left: targetStyle.left,
                    top: targetStyle.top,
                    width: '20px',
                    height: '20px',
                    backgroundColor: '#fff',
                    borderRadius: '50%',
                    transform: 'translate(-50%, -50%)',
                    animation: 'arrival-pop 0.4s ease-out',
                    zIndex: 5,
                    pointerEvents: 'none'
                }} />
            )}

            {/* Signal Range Arc (Circular Gauge) */}
            <div style={{
                position: 'absolute',
                left: targetStyle.left,
                top: targetStyle.top,
                width: '60px',
                height: '60px',
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
                zIndex: 2
            }}>
                 <svg width="60" height="60" viewBox="0 0 60 60" style={{overflow:'visible'}}>
                     {/* Base dim ring */}
                     <circle 
                        cx="30" cy="30" r={arcRadius} 
                        fill="none" 
                        stroke={signalColor} 
                        strokeWidth="1" 
                        opacity="0.2" 
                     />
                     {/* Active Value Arc */}
                     <circle 
                        cx="30" cy="30" r={arcRadius} 
                        fill="none" 
                        stroke={signalColor} 
                        strokeWidth="3" 
                        strokeDasharray={arcCircumference}
                        strokeDashoffset={arcDashOffset}
                        strokeLinecap="round"
                        style={{
                            transformOrigin: '30px 30px',
                            animation: arcSpinAnimation
                        }}
                     />
                 </svg>
            </div>

            {/* Signal Pulsating Ring */}
            <div style={{
                position: 'absolute',
                left: targetStyle.left,
                top: targetStyle.top,
                width: '40px',
                height: '40px',
                border: `2px solid ${isAlerting ? 'red' : signalColor}`,
                borderRadius: '50%',
                transform: 'translate(-50%, -50%)',
                animation: rippleAnimation,
                pointerEvents: 'none',
                opacity: 0.7,
                zIndex: 2
            }} />
            
            {/* Altitude Label */}
            <div style={{
                position: 'absolute',
                left: targetStyle.left,
                top: `calc(${targetStyle.top as string} - 44px)`,
                transform: 'translate(-50%, 0)',
                fontSize: '10px',
                fontWeight: 'bold',
                color: '#00ffff',
                textShadow: '0 0 2px black',
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                zIndex: 2
            }}>
                ALT: {targetPos.alt !== undefined ? `${targetPos.alt.toFixed(1)}m` : 'N/A'}
            </div>

            {/* Signal Strength Label */}
            <div style={{
                position: 'absolute',
                left: targetStyle.left,
                top: `calc(${targetStyle.top as string} - 32px)`,
                transform: 'translate(-50%, 0)',
                fontSize: '10px',
                fontWeight: 'bold',
                color: isAlerting ? 'red' : signalColor,
                textShadow: '0 0 2px black',
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                zIndex: 2
            }}>
                SIG: {signalStrength}%
            </div>

            {/* Target Dot */}
            <div style={{...targetStyle, pointerEvents: 'none', zIndex: 3}} />
            <div style={{
                position: 'absolute',
                left: targetStyle.left,
                top: `calc(${targetStyle.top as string} + 15px)`,
                transform: 'translate(-50%, 0)',
                fontSize: '10px',
                color: isAlerting ? 'red' : 'red',
                fontWeight: 'bold',
                pointerEvents: 'none',
                zIndex: 2
            }}>TARGET SIGNAL</div>
        </>
      )}

      <style>{`
        @keyframes pulse {
          0% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
          50% { transform: translate(-50%, -50%) scale(1.5); opacity: 0.5; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
        @keyframes ripple {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 1; border-width: 2px; }
          100% { transform: translate(-50%, -50%) scale(3.5); opacity: 0; border-width: 0px; }
        }
        @keyframes ripple-erratic {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 1; border-width: 2px; }
          25% { transform: translate(-50%, -50%) scale(1.1); opacity: 0; border-width: 1px; }
          50% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.8; border-width: 3px; }
          75% { transform: translate(-50%, -50%) scale(1.8); opacity: 0; border-width: 0px; }
          100% { transform: translate(-50%, -50%) scale(0.8); opacity: 1; border-width: 2px; }
        }
        @keyframes spin {
            100% { transform: rotate(360deg); }
        }
        @keyframes spin-erratic {
            0% { transform: rotate(0deg); }
            20% { transform: rotate(120deg); }
            40% { transform: rotate(90deg); }
            60% { transform: rotate(240deg); }
            80% { transform: rotate(200deg); }
            100% { transform: rotate(360deg); }
        }
        @keyframes flash {
          0% { opacity: 0.2; }
          100% { opacity: 0.8; }
        }
        @keyframes arrival-pop {
            0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
            50% { transform: translate(-50%, -50%) scale(1.8); opacity: 0.8; }
            100% { transform: translate(-50%, -50%) scale(2.5); opacity: 0; }
        }
        .nav-line-anim {
            animation: dashflow 1s linear infinite;
        }
        @keyframes dashflow {
            to { stroke-dashoffset: -10; }
        }
      `}</style>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [imei, setImei] = useState('');
  const [status, setStatus] = useState('idle'); // idle, scanning, found
  const [logs, setLogs] = useState<string[]>([]);
  const [userPos, setUserPos] = useState<{lat: number, lng: number} | null>(null);
  const [targetPos, setTargetPos] = useState<TargetState | null>(null);
  const [targetHistory, setTargetHistory] = useState<TargetState[]>([]);
  const [signalStrength, setSignalStrength] = useState(0);
  const [geminiAnalysis, setGeminiAnalysis] = useState('');
  const [question, setQuestion] = useState('');
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  
  // Geofence State
  const [geofenceActive, setGeofenceActive] = useState(false);
  const [geofenceAnchor, setGeofenceAnchor] = useState<{lat: number, lng: number} | null>(null);
  const [isAlerting, setIsAlerting] = useState(false);
  const [geofenceRadius, setGeofenceRadius] = useState(200);
  
  // Movement Simulation State
  const [isMoving, setIsMoving] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);
  const [simMode, setSimMode] = useState<'random' | 'path'>('random');
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [isAddingWaypoints, setIsAddingWaypoints] = useState(false);
  const [lastWaypointArrival, setLastWaypointArrival] = useState(0);
  
  // Physics Ref (Velocity vector & heading for smooth movement)
  const physicsRef = useRef({
      velLat: 0,
      velLng: 0,
      wanderTheta: 0
  });

  // Navigation & Layers State
  const [showNavigation, setShowNavigation] = useState(false);
  const [showTraffic, setShowTraffic] = useState(false);

  // Initialize Gemini
  const ai = new GoogleGenAI({ apiKey: API_KEY });

  const addLog = (msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev]);
  };

  const playAlertSound = () => {
    try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;
        
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3); // Drop
        
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
        console.error("Audio error", e);
    }
  };

  useEffect(() => {
    if (navigator.geolocation) {
      addLog("Initializing GPS subsystem...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          addLog(`GPS Locked: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        },
        (err) => addLog(`GPS Error: ${err.message}`)
      );
    } else {
      addLog("GPS Hardware not found.");
    }
  }, []);

  // Track History Effect
  useEffect(() => {
    if (status === 'found' && targetPos) {
        setTargetHistory(prev => {
            const last = prev[prev.length - 1];
            // Don't add if identical to last
            if (last && last.lat === targetPos.lat && last.lng === targetPos.lng) return prev;
            return [...prev, targetPos].slice(-50); // Keep last 50 points
        });
    }
  }, [targetPos, status]);

  // Alert Sound Loop
  useEffect(() => {
      let interval: ReturnType<typeof setInterval>;
      if (isAlerting) {
          playAlertSound(); // Play immediately
          interval = setInterval(playAlertSound, 1000);
      }
      return () => clearInterval(interval);
  }, [isAlerting]);

  // Geofence Logic
  useEffect(() => {
      if (geofenceActive && geofenceAnchor && targetPos) {
          const dist = calculateDistance(geofenceAnchor.lat, geofenceAnchor.lng, targetPos.lat, targetPos.lng);
          if (dist > geofenceRadius) {
              if (!isAlerting) {
                  setIsAlerting(true);
                  addLog(`!!! GEOFENCE BREACH DETECTED !!! DISTANCE: ${dist}m`);
              }
          } else {
              if (isAlerting) {
                  setIsAlerting(false);
                  addLog("Target returned to safe zone.");
              }
          }
      } else {
          setIsAlerting(false);
      }
  }, [targetPos, geofenceActive, geofenceAnchor, geofenceRadius]);

  const toggleGeofence = (active: boolean) => {
      setGeofenceActive(active);
      if (active) {
          if (targetPos) {
              setGeofenceAnchor(targetPos);
              addLog(`GEOFENCE ESTABLISHED at ${targetPos.lat.toFixed(6)}, ${targetPos.lng.toFixed(6)} (Radius: ${geofenceRadius}m)`);
          } else {
              addLog("Cannot enable geofence: No target lock.");
              setGeofenceActive(false);
          }
      } else {
          setGeofenceAnchor(null);
          setIsAlerting(false);
          addLog("GEOFENCE DISABLED");
      }
  };

  // Signal Strength Simulation
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (status === 'found') {
        // Start with a strong signal
        setSignalStrength(Math.floor(Math.random() * 20 + 80));
        
        interval = setInterval(() => {
            setSignalStrength(prev => {
                // Random fluctuation
                const change = Math.floor(Math.random() * 21) - 10; // -10 to +10
                return Math.min(100, Math.max(10, prev + change));
            });
        }, 1000);
    } else {
        setSignalStrength(0);
    }
    return () => clearInterval(interval);
  }, [status]);

  // Physics-based Simulation Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isMoving && status === 'found') {
      interval = setInterval(() => {
        setTargetPos(prev => {
          if (!prev) return null;
          
          // --- Physics Configuration ---
          // Adjusted for 10Hz updates (100ms)
          // Base speed: 0.00001 deg/100ms corresponds roughly to ~1m/s at 1x speed
          const maxSpeed = 0.00001 * simSpeed; 
          const maxForce = maxSpeed * 0.05; // Turning radius / Steering capability

          let { velLat, velLng, wanderTheta } = physicsRef.current;
          let desiredLat = 0;
          let desiredLng = 0;

          if (simMode === 'path') {
             if (waypoints.length > 0) {
                 const target = waypoints[0];
                 const dLat = target.lat - prev.lat;
                 const dLng = target.lng - prev.lng;
                 const dist = Math.sqrt(dLat*dLat + dLng*dLng);

                 if (dist < maxSpeed * 1.5) {
                     // ARRIVAL Logic
                     // Consume waypoint asynchronously to avoid rendering conflicts inside updater
                     setTimeout(() => {
                         setWaypoints(curr => curr.slice(1));
                         setLastWaypointArrival(Date.now());
                     }, 0);
                     // Return previous position, essentially "pausing" for 1 tick while state updates
                     return prev; 
                 }
                 
                 // Seek Behavior
                 const mag = dist || 1;
                 desiredLat = (dLat / mag) * maxSpeed;
                 desiredLng = (dLng / mag) * maxSpeed;
             } else {
                 // No waypoints: Decelerate to stop
                 desiredLat = 0;
                 desiredLng = 0;
             }
          } else {
             // Random / Wander Mode
             // Wander Circle algorithm for smooth random movement
             const wanderR = maxSpeed * 2; 
             const wanderD = maxSpeed * 3; // Distance ahead
             const change = 0.3; // Random variance

             wanderTheta += (Math.random() * 2 - 1) * change;
             
             // Calculate current heading
             const currentSpeed = Math.sqrt(velLat*velLat + velLng*velLng);
             let headingLat = currentSpeed > 0 ? velLat / currentSpeed : 1;
             let headingLng = currentSpeed > 0 ? velLng / currentSpeed : 0;

             // Circle center position relative to target
             const circleCenterLat = headingLat * wanderD;
             const circleCenterLng = headingLng * wanderD;

             // Displacement on the circle
             const displacementLat = Math.cos(wanderTheta) * wanderR;
             const displacementLng = Math.sin(wanderTheta) * wanderR;

             desiredLat = circleCenterLat + displacementLat;
             desiredLng = circleCenterLng + displacementLng;
             
             // Normalize desired vector to maxSpeed
             const dMag = Math.sqrt(desiredLat*desiredLat + desiredLng*desiredLng) || 1;
             desiredLat = (desiredLat / dMag) * maxSpeed;
             desiredLng = (desiredLng / dMag) * maxSpeed;
          }

          // Steering Force = Desired - Velocity
          let steerLat = desiredLat - velLat;
          let steerLng = desiredLng - velLng;

          // Limit steering (Mass/Inertia simulation)
          const steerMag = Math.sqrt(steerLat*steerLat + steerLng*steerLng);
          if (steerMag > maxForce) {
              steerLat = (steerLat / steerMag) * maxForce;
              steerLng = (steerLng / steerMag) * maxForce;
          }

          // Apply Steering to Velocity
          velLat += steerLat;
          velLng += steerLng;

          // Limit total speed
          const velMag = Math.sqrt(velLat*velLat + velLng*velLng);
          if (velMag > maxSpeed) {
              velLat = (velLat / velMag) * maxSpeed;
              velLng = (velLng / velMag) * maxSpeed;
          }

          // Update Physics Ref
          physicsRef.current = { velLat, velLng, wanderTheta };

          // Calculate Compass Heading (Screen space degrees)
          // dy is -velLat (screen Y goes down as lat goes up)
          // dx is velLng
          // atan2(dy, dx) + 90 deg
          const speed = Math.sqrt(velLat*velLat + velLng*velLng);
          let heading = prev.heading;
          if (speed > 0.0000001) {
             heading = (Math.atan2(-velLat, velLng) * 180 / Math.PI) + 90;
          }

          // Apply GPS Noise (Jitter) on top of physical movement
          const driftScale = 0.000005; 
          const driftLat = (Math.random() - 0.5) * driftScale;
          const driftLng = (Math.random() - 0.5) * driftScale;
          const driftAlt = (Math.random() - 0.5) * 0.15;

          return {
              lat: prev.lat + velLat + driftLat,
              lng: prev.lng + velLng + driftLng,
              alt: (prev.alt !== undefined ? prev.alt : 10) + driftAlt,
              heading: heading
          };
        });
      }, 100); // 100ms for smoother animation (10fps physics tick)
    }
    return () => clearInterval(interval);
  }, [isMoving, status, simSpeed, simMode, waypoints]);

  const startTracking = async () => {
    if (!imei) return;
    if (!userPos) {
      addLog("Error: Waiting for GPS lock.");
      return;
    }
    
    setStatus('scanning');
    setLogs([]);
    setTargetHistory([]);
    setIsMoving(false); // Reset simulation
    setWaypoints([]); // Clear old paths
    setGeofenceActive(false);
    setGeofenceAnchor(null);
    setIsAlerting(false);
    setShowNavigation(false);
    setShowTraffic(false);

    // Reset Physics
    physicsRef.current = { velLat: 0, velLng: 0, wanderTheta: 0 };

    addLog(`Initiating search for IMEI: ${imei}`);
    
    // Simulation Sequence
    await new Promise(r => setTimeout(r, 800));
    addLog("Connecting to global cellular triangulation grid...");
    await new Promise(r => setTimeout(r, 1200));
    addLog("Handshake successful. Querying HLR/VLR...");
    await new Promise(r => setTimeout(r, 1000));
    addLog("Signal detected. Triangulating...");
    await new Promise(r => setTimeout(r, 1500));
    
    // Find "Target"
    const newTarget = generateRandomOffset(userPos.lat, userPos.lng);
    setTargetPos(newTarget);
    setStatus('found');
    addLog(`TARGET ACQUIRED: ${newTarget.lat.toFixed(6)}, ${newTarget.lng.toFixed(6)} ALT: ${newTarget.alt}m`);
    
    // Auto-analyze with Gemini
    analyzeLocation(newTarget);
  };

  const handleMapClick = (lat: number, lng: number) => {
    if (!userPos) return;

    if (isAddingWaypoints && status === 'found') {
        setWaypoints(prev => [...prev, {lat, lng}]);
        addLog(`WAYPOINT ADDED: ${lat.toFixed(6)}, ${lng.toFixed(6)}`);
        return;
    }

    // Keep heading if moving manually, or reset. Let's keep existing heading or undefined.
    const newTarget: TargetState = { 
        lat, 
        lng, 
        alt: Math.floor(Math.random() * 20) + 5,
        heading: targetPos?.heading
    };
    setTargetPos(newTarget);
    
    // Reset velocity on manual move
    physicsRef.current = { velLat: 0, velLng: 0, wanderTheta: 0 };

    if (status !== 'found') {
        setStatus('found');
        addLog(`MANUAL OVERRIDE: Target set to ${lat.toFixed(6)}, ${lng.toFixed(6)} ALT: ${newTarget.alt}m`);
    } else {
        addLog(`TARGET RELOCATED: ${lat.toFixed(6)}, ${lng.toFixed(6)} ALT: ${newTarget.alt}m`);
    }

    // Debounce or just allow trigger. Since it's a click action, direct trigger is fine.
    analyzeLocation(newTarget);
  };

  const handleUpdateWaypoint = (index: number, notes: string) => {
      setWaypoints(prev => {
          const newWps = [...prev];
          if (newWps[index]) {
              newWps[index] = { ...newWps[index], notes };
          }
          return newWps;
      });
      addLog(`WAYPOINT ${index + 1} UPDATED`);
  };

  const handleDeleteWaypoint = (index: number) => {
      setWaypoints(prev => prev.filter((_, i) => i !== index));
      addLog(`WAYPOINT ${index + 1} DELETED`);
  };

  const analyzeLocation = async (pos: {lat: number, lng: number}) => {
    setLoadingAnalysis(true);
    addLog("Requesting AI satellite analysis...");
    
    try {
      const prompt = `I have tracked a lost phone signal to these coordinates: ${pos.lat}, ${pos.lng}.
      Using the googleMaps tool, tell me what kind of location this is (e.g., residential, commercial, park, highway).
      Be concise. Start with "Location Analysis:".`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{googleMaps: {}}],
        }
      });
      
      setGeminiAnalysis(response.text || "Analysis data unavailable.");
      addLog("Analysis received.");
    } catch (e) {
      addLog(`AI Error: ${(e as Error).message}`);
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const handleAsk = async () => {
    if (!question || !targetPos) return;
    addLog(`Operator Query: ${question}`);
    
    try {
      const prompt = `My phone is tracked to: ${targetPos.lat}, ${targetPos.lng}. 
      The user asks: "${question}"
      Use googleMaps to provide an accurate answer.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            tools: [{googleMaps: {}}],
        }
      });
      
      addLog(`AI Response: ${response.text}`);
    } catch (e) {
      addLog(`Query Error: ${(e as Error).message}`);
    }
    setQuestion('');
  };

  // Derived state for display
  const distanceToTarget = (userPos && targetPos) ? calculateDistance(userPos.lat, userPos.lng, targetPos.lat, targetPos.lng) : 0;
  const bearingToTarget = (userPos && targetPos) ? calculateBearing(userPos.lat, userPos.lng, targetPos.lat, targetPos.lng) : 0;
  const cardinalDir = getCardinalDirection(bearingToTarget);

  return (
    <div style={styles.container}>
      {isAlerting && (
          <div style={styles.alertOverlay}>
              <div style={{
                  color:'red', 
                  fontSize:'3rem', 
                  fontWeight:'bold', 
                  border:'4px solid red', 
                  padding:'20px', 
                  background:'rgba(0,0,0,0.8)',
                  textAlign: 'center'
              }}>
                  ⚠ GEOFENCE BREACH ⚠<br/>
                  <span style={{fontSize:'1.5rem'}}>TARGET OUTSIDE SAFE ZONE</span>
              </div>
          </div>
      )}

      <header style={styles.header}>
        <div style={styles.logo}>
          <RadarIcon />
          <span>IMEI TRACKER V3.1</span>
        </div>
        <div style={{display:'flex', gap:'1rem'}}>
          <div style={{color: status === 'found' ? 'red' : '#333', fontWeight:'bold'}}>
             {status === 'found' ? 'SIGNAL: STRONG' : 'NO SIGNAL'}
          </div>
          <div style={{color:'#00ff41'}}>SECURE_CONNECTION: AES-256</div>
        </div>
      </header>

      <div style={styles.main}>
        <div style={styles.sidebar}>
          <div style={styles.panel}>
            <div style={styles.panelTitle}>
              <span>TARGET INPUT</span>
              <LockIcon />
            </div>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Device IMEI (15 Digits)</label>
              <input 
                type="text" 
                style={styles.input} 
                value={imei}
                onChange={(e) => setImei(e.target.value)}
                placeholder="000000000000000"
                maxLength={15}
              />
            </div>
            <button 
                style={!imei || status === 'scanning' ? {...styles.button, ...styles.buttonDisabled} : styles.button}
                onClick={startTracking}
                disabled={!imei || status === 'scanning'}
            >
              {status === 'scanning' ? 'TRIANGULATING...' : 'INITIATE TRACKING'}
            </button>
          </div>

          <div style={styles.panel}>
             <div style={styles.panelTitle}>
                <span>SYSTEM LOGS</span>
                <div style={{display:'flex', alignItems:'center', gap:'8px'}}>
                    <button 
                        onClick={() => setLogs([])}
                        style={{
                            background: '#222', 
                            border: '1px solid #333', 
                            color: '#888', 
                            cursor: 'pointer', 
                            fontSize: '0.7rem', 
                            padding: '2px 6px'
                        }}
                    >
                        CLEAR
                    </button>
                    <ShieldIcon />
                </div>
             </div>
             <div style={styles.logBox}>
               {logs.map((log, i) => (
                 <div key={i} style={{marginBottom:'4px'}}>{log}</div>
               ))}
             </div>
          </div>

          {status === 'found' && (
            <div style={styles.panel}>
                <div style={styles.panelTitle}>
                    <span>LIVE TRACKING</span>
                    <ActivityIcon />
                </div>
                
                {/* Toggle Simulation */}
                <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'10px'}}>
                    <label style={{color:'#888', fontSize:'0.8rem'}}>SIMULATION</label>
                    <button 
                        onClick={() => setIsMoving(!isMoving)}
                        style={{
                            background: isMoving ? 'red' : '#333',
                            color: '#fff', 
                            border:'none', 
                            padding:'2px 8px', 
                            fontSize:'0.7rem',
                            cursor:'pointer'
                        }}
                    >
                        {isMoving ? 'STOP' : 'START'}
                    </button>
                </div>

                {/* Speed Control */}
                <div style={{marginBottom:'10px'}}>
                    <label style={{color:'#888', fontSize:'0.8rem'}}>SPEED: {simSpeed}x</label>
                    <input 
                        type="range" 
                        min="1" 
                        max="10" 
                        value={simSpeed} 
                        onChange={(e) => setSimSpeed(Number(e.target.value))}
                        style={{width:'100%', accentColor:'#00ff41'}}
                    />
                </div>

                {/* Mode Select */}
                 <div style={{marginBottom:'10px'}}>
                    <label style={{color:'#888', fontSize:'0.8rem', display:'block', marginBottom:'5px'}}>MODE</label>
                    <div style={{display:'flex', gap:'5px'}}>
                        <button 
                            onClick={() => setSimMode('random')}
                            style={{
                                flex:1, 
                                background: simMode === 'random' ? '#00ff41' : '#222',
                                color: simMode === 'random' ? '#000' : '#888',
                                border: '1px solid #333',
                                padding: '5px',
                                cursor: 'pointer',
                                fontSize: '0.8rem'
                            }}
                        >
                            RANDOM
                        </button>
                        <button 
                            onClick={() => setSimMode('path')}
                            style={{
                                flex:1, 
                                background: simMode === 'path' ? '#00ff41' : '#222',
                                color: simMode === 'path' ? '#000' : '#888',
                                border: '1px solid #333',
                                padding: '5px',
                                cursor: 'pointer',
                                 fontSize: '0.8rem'
                            }}
                        >
                            PATH
                        </button>
                    </div>
                </div>

                {/* Path Controls */}
                {simMode === 'path' && (
                    <div style={{borderTop:'1px solid #333', paddingTop:'10px', marginTop:'10px'}}>
                        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'5px'}}>
                             <span style={{fontSize:'0.8rem', color:'#888'}}>WAYPOINTS: {waypoints.length}</span>
                             <button 
                                onClick={() => setWaypoints([])}
                                style={{background:'none', border:'none', color:'red', fontSize:'0.7rem', cursor:'pointer'}}
                             >
                                CLEAR
                             </button>
                        </div>
                        <button
                            onClick={() => setIsAddingWaypoints(!isAddingWaypoints)}
                            style={{
                                width:'100%',
                                background: isAddingWaypoints ? '#00ffff' : '#222',
                                color: isAddingWaypoints ? '#000' : '#00ffff',
                                border: '1px solid #00ffff',
                                padding: '8px',
                                cursor: 'pointer',
                                fontSize: '0.8rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px'
                            }}
                        >
                            <PathIcon />
                            {isAddingWaypoints ? 'CLICK MAP TO ADD' : 'EDIT PATH'}
                        </button>
                    </div>
                )}

                 {/* Traffic Layer Toggle */}
                 <div style={{borderTop:'1px solid #333', paddingTop:'10px', marginTop:'10px'}}>
                    <div style={{display:'flex', alignItems:'center', justifyContent:'space-between'}}>
                        <div style={{display:'flex', alignItems:'center', gap:'8px', color:'#888', fontSize:'0.8rem'}}>
                            <TrafficIcon />
                            <span>TRAFFIC LAYER</span>
                        </div>
                        <button 
                            onClick={() => setShowTraffic(!showTraffic)}
                            style={{
                                background: showTraffic ? '#00ff41' : '#333',
                                color: showTraffic ? '#000' : '#888',
                                border: 'none', 
                                padding: '2px 8px', 
                                fontSize: '0.7rem',
                                cursor: 'pointer'
                            }}
                        >
                            {showTraffic ? 'ON' : 'OFF'}
                        </button>
                    </div>
                </div>

            </div>
          )}
          
          {status === 'found' && (
              <div style={styles.panel}>
                  <div style={styles.panelTitle}>
                      <span>NAVIGATION</span>
                      <NavigationIcon />
                  </div>
                  <button 
                    onClick={() => setShowNavigation(!showNavigation)}
                    style={{
                        width: '100%',
                        background: showNavigation ? '#0099ff' : '#222',
                        color: showNavigation ? '#fff' : '#888',
                        border: '1px solid #0099ff',
                        padding: '10px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        marginBottom: '10px'
                    }}
                  >
                      {showNavigation ? 'DISENGAGE GUIDANCE' : 'ENGAGE VECTOR GUIDANCE'}
                  </button>
                  
                  {showNavigation && (
                      <div style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'0.9rem'}}>
                          <div style={{display:'flex', justifyContent:'space-between', color:'#0099ff'}}>
                              <span>DISTANCE:</span>
                              <span style={{fontWeight:'bold'}}>{distanceToTarget}m</span>
                          </div>
                          <div style={{display:'flex', justifyContent:'space-between', color:'#0099ff'}}>
                              <span>BEARING:</span>
                              <span style={{fontWeight:'bold'}}>{bearingToTarget.toFixed(0)}° {cardinalDir}</span>
                          </div>
                          <div style={{fontSize:'0.7rem', color:'#666', marginTop:'5px', textAlign:'center'}}>
                              -- DIRECT VECTOR CALCULATED --
                          </div>
                      </div>
                  )}
              </div>
          )}

          {status === 'found' && (
              <div style={styles.panel}>
                <div style={styles.panelTitle}>
                   <span>SECURITY ALERT ZONE</span>
                   <ShieldIcon />
                </div>
                <label style={{display:'flex', alignItems:'center', gap:'10px', cursor:'pointer', marginBottom: '10px'}}>
                    <input 
                        type="checkbox" 
                        checked={geofenceActive} 
                        onChange={(e) => toggleGeofence(e.target.checked)}
                    />
                    <div style={{display: 'flex', flexDirection: 'column'}}>
                        <span style={{color: geofenceActive ? '#00ff41' : '#888', fontWeight: 'bold'}}>
                            {geofenceActive ? 'GEOFENCE ACTIVE' : 'GEOFENCE DISABLED'}
                        </span>
                    </div>
                </label>

                <div style={{marginTop: '5px'}}>
                    <div style={{display:'flex', justifyContent:'space-between', fontSize:'0.7rem', color:'#888', marginBottom:'5px'}}>
                        <span>RADIUS</span>
                        <span>{geofenceRadius}m</span>
                    </div>
                    <input 
                        type="range" 
                        min="50" 
                        max="2000" 
                        step="50"
                        value={geofenceRadius}
                        onChange={(e) => setGeofenceRadius(Number(e.target.value))}
                        style={{width:'100%', accentColor: geofenceActive ? '#00ff41' : '#666'}}
                    />
                </div>
              </div>
          )}

          <div style={{...styles.panel, flex:1, display:'flex', flexDirection:'column'}}>
            <div style={styles.panelTitle}>
               <span>INTELLIGENCE REPORT</span>
            </div>
            <div style={{fontSize:'0.8rem', color:'#aaa', marginBottom:'10px', flex:1, overflowY:'auto'}}>
                {loadingAnalysis ? 'DECRYPTING SATELLITE DATA...' : geminiAnalysis || 'WAITING FOR TARGET LOCK...'}
            </div>
            
            <div style={styles.chatBox}>
                <input 
                    style={styles.input}
                    placeholder="Ask about location..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                    disabled={status !== 'found'}
                />
            </div>
          </div>
        </div>

        <div style={styles.mapArea}>
             <MapRadar 
                userPos={userPos} 
                targetPos={targetPos} 
                tracking={status === 'found'} 
                onMapClick={handleMapClick}
                waypoints={waypoints}
                isAddingWaypoints={isAddingWaypoints}
                targetHistory={targetHistory}
                signalStrength={signalStrength}
                geofenceAnchor={geofenceAnchor}
                geofenceRadius={geofenceRadius}
                isAlerting={isAlerting}
                lastWaypointArrival={lastWaypointArrival}
                onWaypointUpdate={handleUpdateWaypoint}
                onWaypointDelete={handleDeleteWaypoint}
                showNavigation={showNavigation}
                showTraffic={showTraffic}
            />
             
             {targetPos && userPos && (
                 <div style={styles.overlay}>
                    <div>LAT: {targetPos.lat.toFixed(6)}</div>
                    <div>LNG: {targetPos.lng.toFixed(6)}</div>
                    <div style={{color:'#888', marginTop:'5px'}}>
                        DIST: {distanceToTarget}m
                    </div>
                    <a 
                        href={`https://www.google.com/maps/dir/?api=1&destination=${targetPos.lat},${targetPos.lng}`} 
                        target="_blank" 
                        rel="noreferrer"
                        style={{
                            display:'block', 
                            marginTop:'10px', 
                            color:'#00ffff', 
                            textDecoration:'none', 
                            fontSize:'0.8rem', 
                            border:'1px solid #00ffff', 
                            padding:'5px', 
                            textAlign:'center'
                        }}
                    >
                        OPEN DIRECTIONS ->
                    </a>
                 </div>
             )}
        </div>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);