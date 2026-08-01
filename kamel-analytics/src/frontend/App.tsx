import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  Activity,
  DollarSign,
  AlertTriangle,
  Play,
  Square,
  Flame,
  ShieldCheck,
  Droplet,
  Clock,
  Gauge,
  XCircle,
  Trash2,
  Pause,
  RefreshCw,
  MapPin,
  TrendingUp,
  Server
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { KamelEvent, AnalyticsMetrics, PipelineStatus } from '../shared/types.ts';

const EVENT_COLORS: Record<string, string> = {
  RIDE_REQUESTED: '#6366f1',
  RIDE_ACCEPTED: '#0ea5e9',
  RIDE_STARTED: '#f59e0b',
  RIDE_COMPLETED: '#10b981',
  PAYMENT_PROCESSED: '#8b5cf6',
  DRIVER_BEACON: '#94a3b8',
  SYSTEM_ANOMALY: '#ef4444',
};

export default function App() {
  const [metrics, setMetrics] = useState<AnalyticsMetrics | null>(null);
  const [status, setStatus] = useState<PipelineStatus>({
    queueSize: 0,
    processedCount: 0,
    failedCount: 0,
    eventsPerSecond: 0,
  });
  const [events, setEvents] = useState<KamelEvent[]>([]);
  const [isConsolePaused, setIsConsolePaused] = useState(false);
  const [isSimulatorRunning, setIsSimulatorRunning] = useState(false);
  const [targetEps, setTargetEps] = useState(5);
  const [wsConnected, setWsConnected] = useState(false);
  
  // Throughput history for the line chart
  const [throughputHistory, setThroughputHistory] = useState<Array<{ time: string; eps: number; queue: number }>>([]);
  
  const wsRef = useRef<WebSocket | null>(null);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  // Initialize WebSocket connection
  useEffect(() => {
    const wsUrl = window.location.port === '5173'
      ? 'ws://localhost:5000'
      : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;
    
    console.log(`Connecting to WebSocket: ${wsUrl}`);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      console.log('WebSocket connected');
    };

    ws.onmessage = (messageEvent) => {
      try {
        const data = JSON.parse(messageEvent.data);
        if (data.type === 'METRICS_UPDATED') {
          setMetrics(data.payload);
        } else if (data.type === 'STATUS_UPDATED') {
          const newStatus = data.payload as PipelineStatus;
          setStatus(newStatus);
          
          // Append to throughput graph data (keep last 30 readings)
          const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setThroughputHistory(prev => {
            const next = [...prev, { time: timeString, eps: newStatus.eventsPerSecond, queue: newStatus.queueSize }];
            if (next.length > 30) next.shift();
            return next;
          });
        } else if (data.type === 'EVENT_RECEIVED') {
          const event = data.payload as KamelEvent;
          
          // Feed custom simulator running flag
          if (event.eventType === 'DRIVER_BEACON' && event.payload.status === 'in_ride') {
            setIsSimulatorRunning(true);
          }

          if (!isConsolePaused) {
            setEvents(prev => {
              const next = [event, ...prev];
              if (next.length > 100) next.pop(); // Cap console history
              return next;
            });
          }
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      console.log('WebSocket connection closed, retrying in 3s...');
      setTimeout(() => {
        // Simple reconnect logic
        if (wsRef.current?.readyState === WebSocket.CLOSED) {
          // Re-render effect
          setWsConnected(false);
        }
      }, 3000);
    };

    return () => {
      ws.close();
    };
  }, [isConsolePaused]);

  // Handle simulator controls
  const sendSimulatorControl = (command: string, payload?: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'SIMULATOR_CONTROL',
        command,
        payload,
      }));
    }
  };

  const toggleSimulator = () => {
    if (isSimulatorRunning) {
      sendSimulatorControl('stop');
      setIsSimulatorRunning(false);
    } else {
      sendSimulatorControl('start', { eps: targetEps });
      setIsSimulatorRunning(true);
    }
  };

  const handleEpsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setTargetEps(value);
    if (isSimulatorRunning) {
      sendSimulatorControl('set_eps', { eps: value });
    }
  };

  const injectAnomaly = (type: 'sandstorm' | 'fatigue' | 'gateway_down') => {
    sendSimulatorControl(type);
  };

  // Process data for charts
  const eventDistributionData = metrics
    ? Object.entries(metrics.eventsByType).map(([name, value]) => ({ name, count: value }))
    : [];

  const pieChartData = metrics ? [
    { name: 'Healthy Events', value: metrics.totalEventsProcessed - metrics.recentAnomalies.length },
    { name: 'Anomalies', value: metrics.recentAnomalies.length }
  ] : [];

  const PIE_COLORS = [varColor('--color-mint'), varColor('--color-ruby')];

  // Helper to extract CSS variable color
  function varColor(varName: string) {
    if (typeof window !== 'undefined') {
      return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || '#ffffff';
    }
    return '#ffffff';
  }

  return (
    <div className="app-container">
      {/* HEADER */}
      <header className="app-header">
        <div className="logo-section">
          <Compass className="logo-icon" size={32} />
          <div>
            <h1 className="logo-text">KAMEL RIDE</h1>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Real-Time Ingestion & Analytics Pipeline
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: wsConnected ? 'var(--color-mint)' : 'var(--color-ruby)',
              boxShadow: wsConnected ? '0 0 8px var(--color-mint)' : '0 0 8px var(--color-ruby)'
            }} />
            <span style={{ color: 'var(--text-secondary)' }}>
              {wsConnected ? 'Connected to Pipeline' : 'Disconnected'}
            </span>
          </div>

          <div className={`pipeline-badge ${metrics?.pipelineHealth || 'healthy'}`}>
            <Server size={16} />
            <span>SYSTEM STATUS: {(metrics?.pipelineHealth || 'healthy').toUpperCase()}</span>
          </div>
        </div>
      </header>

      {/* DASHBOARD GRID */}
      <div className="dashboard-grid">
        
        {/* METRICS CARDS */}
        <div className="glass-card metric-card" style={{ '--accent-color': 'var(--color-indigo)' } as React.CSSProperties}>
          <div className="metric-title">Events Ingested</div>
          <div className="metric-value-container">
            <div className="metric-value">{status.processedCount.toLocaleString()}</div>
            <Activity className="metric-icon" size={24} />
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Failed: <span style={{ color: 'var(--color-ruby)', fontWeight: 600 }}>{status.failedCount}</span> | Rate: {status.eventsPerSecond} eps
          </div>
        </div>

        <div className="glass-card metric-card" style={{ '--accent-color': 'var(--color-sand)' } as React.CSSProperties}>
          <div className="metric-title">Total Revenue</div>
          <div className="metric-value-container">
            <div className="metric-value">${metrics?.totalRevenue.toLocaleString() || '0'}</div>
            <DollarSign className="metric-icon" size={24} />
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Tips Included: <span style={{ color: 'var(--color-mint)', fontWeight: 600 }}>${metrics?.totalTips.toLocaleString() || '0'}</span>
          </div>
        </div>

        <div className="glass-card metric-card" style={{ '--accent-color': 'var(--color-sky)' } as React.CSSProperties}>
          <div className="metric-title">Active Camel Rides</div>
          <div className="metric-value-container">
            <div className="metric-value">{metrics?.activeRides || '0'}</div>
            <Compass className="metric-icon" size={24} />
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Completed: <span style={{ color: 'var(--color-mint)', fontWeight: 600 }}>{metrics?.completedRides || '0'}</span>
          </div>
        </div>

        <div className="glass-card metric-card" style={{ '--accent-color': 'var(--color-mint)' } as React.CSSProperties}>
          <div className="metric-title">Avg Camel Hydration</div>
          <div className="metric-value-container">
            <div className="metric-value">{metrics?.camelHydrationAverage || '100'}%</div>
            <Droplet className="metric-icon" size={24} />
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Avg Rating: <span style={{ color: 'var(--color-sand)', fontWeight: 600 }}>★ {metrics?.averageRating || '5.0'}</span>
          </div>
        </div>

        {/* PIPELINE VISUALIZER */}
        <div className="glass-card card-span-4">
          <div className="chart-title">
            <Activity size={20} className="logo-icon" />
            Ingestion Pipeline flow visualizer
          </div>
          <div className="pipeline-flow-container">
            
            <div className={`pipeline-node ${isSimulatorRunning ? 'active' : ''}`}>
              <Play size={20} style={{ color: isSimulatorRunning ? 'var(--color-sand)' : 'var(--text-secondary)' }} />
              <div className="pipeline-node-title">Event Simulator</div>
              <div className="pipeline-node-stat">{isSimulatorRunning ? `${targetEps} EPS` : 'OFF'}</div>
            </div>

            <div className="pipeline-connector">
              {isSimulatorRunning && <div className="pipeline-connector-particle" />}
            </div>

            <div className="pipeline-node active">
              <Server size={20} style={{ color: 'var(--color-sky)' }} />
              <div className="pipeline-node-title">Ingestion Gateway</div>
              <div className="pipeline-node-stat">POST /api</div>
            </div>

            <div className="pipeline-connector">
              {isSimulatorRunning && <div className="pipeline-connector-particle" style={{ animationDelay: '0.5s' }} />}
            </div>

            <div className={`pipeline-node ${status.queueSize > 0 ? 'active' : ''}`}>
              <Clock size={20} style={{ color: status.queueSize > 0 ? 'var(--color-amber)' : 'var(--text-secondary)' }} />
              <div className="pipeline-node-title">Buffer Queue</div>
              <div className="pipeline-node-stat">{status.queueSize} pending</div>
            </div>

            <div className="pipeline-connector">
              {isSimulatorRunning && <div className="pipeline-connector-particle" style={{ animationDelay: '1s' }} />}
            </div>

            <div className="pipeline-node active">
              <Activity size={20} style={{ color: 'var(--color-mint)' }} />
              <div className="pipeline-node-title">Analytics Engine</div>
              <div className="pipeline-node-stat">{status.processedCount} processed</div>
            </div>

          </div>
        </div>

        {/* CONTROLS (SIMULATOR) */}
        <div className="glass-card card-span-1 controls-layout">
          <div className="chart-title">
            <Gauge size={20} className="logo-icon" />
            Simulator Controls
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <button 
              className={`btn ${isSimulatorRunning ? 'btn-danger' : 'btn-primary'}`} 
              onClick={toggleSimulator}
            >
              {isSimulatorRunning ? (
                <>
                  <Square size={16} /> Stop Simulator
                </>
              ) : (
                <>
                  <Play size={16} /> Start Simulator
                </>
              )}
            </button>

            <div className="slider-container">
              <div className="slider-labels">
                <span>Simulation Speed</span>
                <span style={{ fontWeight: 'bold', color: 'var(--color-sand)' }}>{targetEps} EPS</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="50" 
                value={targetEps} 
                onChange={handleEpsChange}
                className="custom-range"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                Inject Pipeline Anomalies
              </div>
              <button className="btn btn-secondary" onClick={() => injectAnomaly('sandstorm')}>
                <Flame size={16} style={{ color: 'var(--color-amber)' }} /> Trigger Sandstorm
              </button>
              <button className="btn btn-secondary" onClick={() => injectAnomaly('fatigue')}>
                <Droplet size={16} style={{ color: 'var(--color-ruby)' }} /> Camel Fatigue
              </button>
              <button className="btn btn-secondary" onClick={() => injectAnomaly('gateway_down')}>
                <XCircle size={16} style={{ color: 'var(--color-ruby)' }} /> Gateway Failure
              </button>
            </div>
          </div>
        </div>

        {/* CHARTS CONTAINER */}
        <div className="glass-card card-span-3">
          <div className="chart-title">
            <TrendingUp size={20} className="logo-icon" />
            System Performance Metrics
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', height: '280px' }}>
            
            {/* Real-time EPS line chart */}
            <div style={{ width: '100%', height: '100%' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                Ingestion Throughput (Events/Sec)
              </p>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={throughputHistory}>
                  <XAxis dataKey="time" stroke="#475569" fontSize={10} />
                  <YAxis stroke="#475569" fontSize={10} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: 'var(--border-color)', color: '#f8fafc' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="eps" 
                    stroke="var(--color-sand)" 
                    strokeWidth={2}
                    dot={false}
                    name="EPS"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="queue" 
                    stroke="var(--color-indigo)" 
                    strokeWidth={1}
                    dot={false}
                    name="Queue Size"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Event Distribution Bar chart */}
            <div style={{ width: '100%', height: '100%' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                Event Log breakdown
              </p>
              {metrics ? (
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={eventDistributionData} layout="vertical">
                    <XAxis type="number" stroke="#475569" fontSize={9} hide />
                    <YAxis type="category" dataKey="name" stroke="#475569" fontSize={8} width={90} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: 'var(--border-color)', color: '#f8fafc' }}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {eventDistributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={EVENT_COLORS[entry.name] || '#cbd5e1'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '90%', color: 'var(--text-muted)' }}>
                  No metrics available
                </div>
              )}
            </div>

          </div>
        </div>

        {/* RECENT ANOMALIES */}
        <div className="glass-card card-span-1" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="chart-title" style={{ marginBottom: '0.25rem' }}>
            <AlertTriangle size={20} style={{ color: 'var(--color-ruby)' }} />
            Anomaly Register
          </div>
          
          <div className="recent-anomalies-list">
            {metrics?.recentAnomalies && metrics.recentAnomalies.length > 0 ? (
              metrics.recentAnomalies.map((anom) => (
                <div key={anom.anomalyId} className={`anomaly-item ${anom.severity}`}>
                  <span className={`anomaly-indicator ${anom.severity}`} />
                  <div className="anomaly-msg-container">
                    <div style={{ fontWeight: 600, fontSize: '0.82rem', color: anom.severity === 'critical' ? 'var(--color-ruby)' : 'var(--color-amber)' }}>
                      {anom.type.toUpperCase().replace('_', ' ')}
                    </div>
                    <div style={{ color: 'var(--text-primary)', fontSize: '0.78rem', lineHeight: '1.3' }}>
                      {anom.message}
                    </div>
                    <span className="anomaly-meta">
                      {new Date(anom.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '180px', color: 'var(--text-muted)', gap: '0.5rem' }}>
                <ShieldCheck size={32} style={{ color: 'var(--color-mint)' }} />
                <span style={{ fontSize: '0.8rem' }}>All systems healthy</span>
              </div>
            )}
          </div>
        </div>

        {/* LIVE EVENT LOGS (CONSOLE) */}
        <div className="glass-card card-span-3" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center' }}>
            <div className="chart-title" style={{ margin: 0 }}>
              <Server size={20} className="logo-icon" />
              Live Ingestion Pipeline Stream
            </div>
            
            <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
              <button 
                className="btn btn-secondary" 
                style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', fontSize: '0.75rem' }}
                onClick={() => setIsConsolePaused(!isConsolePaused)}
              >
                {isConsolePaused ? (
                  <>
                    <Play size={12} /> Resume Log
                  </>
                ) : (
                  <>
                    <Pause size={12} /> Pause Log
                  </>
                )}
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', fontSize: '0.75rem' }}
                onClick={() => setEvents([])}
              >
                <Trash2 size={12} /> Clear
              </button>
            </div>
          </div>

          <div className="console-container">
            <div className="console-header">
              <span>STREAM: ws://localhost:5000</span>
              <span>{isConsolePaused ? 'PAUSED' : 'STREAMING...'}</span>
            </div>
            <div className="console-body">
              {events.length > 0 ? (
                events.map((event) => (
                  <div key={event.eventId} className="console-line">
                    <span className="console-time">
                      [{new Date(event.timestamp).toLocaleTimeString()}]
                    </span>
                    <span className={`console-type ${event.eventType}`}>
                      {event.eventType}
                    </span>
                    <span style={{ color: '#e2e8f0' }}>
                      {JSON.stringify(event.payload)}
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.8rem', gap: '0.5rem' }}>
                  <RefreshCw size={16} style={{ animation: 'spin 2s linear infinite' }} />
                  Waiting for events... Start the simulator or send requests to /api/events.
                </div>
              )}
              <div ref={consoleEndRef} />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
