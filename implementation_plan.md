# Kamel Ride Analytics Platform (TypeScript Event Ingestion & Dashboard)

This project builds a fully TypeScript-based event ingestion pipeline, a realistic real-time event simulator, and a stunning analytics dashboard for **Kamel Ride**, a camel-riding / ride-sharing company. The system showcases end-to-end data ingestion, validation, processing, and real-time visualization.

> [!NOTE]
> The simulator will be integrated directly into the dashboard UI for an engaging live demo, but will also be runnable as a standalone CLI script for automated pipelines.

## Proposed Architecture

```mermaid
graph TD
    Simulator[Event Simulator CLI/UI] -->|POST /api/events| Server[Express Ingestion Server]
    Server -->|Validation Zod| Queue[Buffer Queue]
    Queue -->|Worker Thread / Async Worker| Aggregator[Metrics Aggregator]
    Server -->|WebSocket Stream| Dashboard[React Dashboard UI]
    Aggregator -->|GET /api/analytics/metrics| Dashboard
    Dashboard -->|WebSocket Control| Simulator
```

### Event Types
We will track the following events:
1. `RIDE_REQUESTED`: Passenger requests a ride with pickup, dropoff, fare, and camel class (Economy Camel, Luxury Camel, Cargo Camel).
2. `RIDE_ACCEPTED`: A driver accepts the request.
3. `RIDE_STARTED`: The ride begins.
4. `RIDE_COMPLETED`: Ride finished with distance, final fare, duration, and tip.
5. `PAYMENT_PROCESSED`: Fare payment processed (status: success, failed, refunded).
6. `DRIVER_BEACON`: GPS/beacon updates containing coordinates, camel speed, battery/water levels, and driver status.
7. `SYSTEM_ANOMALY`: Warning/error events (camel fatigue, storm warning, sand dune blockage, network degradation).

---

## Proposed Changes

### Configuration & Tooling

#### [NEW] [package.json](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/package.json)
Contains all root scripts and dependencies.
- Frontend: `react`, `react-dom`, `recharts`, `lucide-react`.
- Backend: `express`, `ws` (WebSockets), `zod` (validation), `cors`.
- Build/Dev: `vite`, `typescript`, `tsx` (for running ts backend files directly), `concurrently`, `@types/...`.

#### [NEW] [tsconfig.json](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/tsconfig.json)
Configures TypeScript compiler options.

#### [NEW] [vite.config.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/vite.config.ts)
Vite dev-server configuration with a proxy to forward backend `/api` requests to Express (port `5000`).

---

### Core Code

#### [NEW] [src/shared/types.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/shared/types.ts)
Defines shared interfaces and Zod validation schemas for all event payloads.

#### [NEW] [src/backend/pipeline.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/backend/pipeline.ts)
Handles event validation, buffering, and aggregation.
- Real-time aggregation of metrics (total rides, active rides, revenue, average rating, speed distribution, error rate).
- Buffer queue: buffers events and writes/processes them in batches (demonstrates decoupling ingestion from storage/processing).
- Triggers WebSocket broadcasts for real-time visualization.

#### [NEW] [src/backend/server.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/backend/server.ts)
- Express server starting on port `5000`.
- Ingests events at `POST /api/events`.
- Provides analytical summaries at `GET /api/analytics/metrics`.
- Integrates a WebSocket server (`ws`) to stream events and metrics to clients in real-time.

#### [NEW] [src/simulator/simulator.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/simulator/simulator.ts)
- Simple state-machine simulation of multiple parallel camel rides.
- Generates realistic paths, speeds, and events.
- Features configurable event rates (EPS) and anomaly injections (sandstorms, rider cancellations, payment errors).
- Can run standalone or be controlled via WebSockets from the frontend.

#### [NEW] [src/simulator/cli.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/simulator/cli.ts)
A command-line script to run the event simulator independently (e.g. `npm run simulator`).

---

### Dashboard (Frontend)

#### [NEW] [src/frontend/index.html](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/index.html)
Main HTML entry point with premium Google Fonts (Outfit and JetBrains Mono).

#### [NEW] [src/frontend/index.css](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/index.css)
CSS styling implementing a premium dark obsidian & glowing desert sunset design system:
- Colors: Deep obsidian blacks `#0B0F19`, sand golds `#E2B870`, neon ambers `#F59E0B`, system mints `#10B981`, and crimson reds `#EF4444`.
- Glassmorphism containers with subtle borders and shadows.
- Beautiful grid layouts, scrollable console log windows, and interactive controls.

#### [NEW] [src/frontend/main.tsx](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/main.tsx)
Vite standard boilerplate to bootstrap React.

#### [NEW] [src/frontend/App.tsx](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/App.tsx)
Gathers the dashboard components:
- **Metrics Cards**: Dynamic counters for Revenue, Active Camel Rides, Total Events Ingested, Ingestion Rate, and Error Rate.
- **Charts**:
  - Event Throughput Line Chart (real-time Events/Sec).
  - Revenue Accumulation Area Chart.
  - Camel Class Popularity Bar Chart.
  - Anomaly vs. Healthy Events Pie Chart.
- **Ingestion Pipeline Visualizer**: Animated representation showing the flow of events from Simulator -> Ingestion Endpoint -> Buffer Queue -> Aggregator -> Client.
- **Simulator Control Panel**: Buttons to Start/Stop the simulator, adjust EPS (1 to 50 events/sec), and buttons to manually inject specific anomalies (e.g. "Trigger Sandstorm", "Force Payment Failure").
- **Live Event Ticker**: A terminal-style tailing window displaying color-coded JSON schemas of incoming events in real-time.

---

## Verification Plan

### Automated Verification
- Verify TypeScript builds correctly: `npm run build` which runs `tsc && vite build`.

### Manual Verification
1. Start the application using `npm run dev` (runs frontend and backend concurrently).
2. Open `http://localhost:5173/` in a browser.
3. Verify that clicking "Start Simulator" triggers a stream of events.
4. Verify that the graphs and metric cards update dynamically.
5. Ingest custom events using `curl` or Postman to test raw ingestion API.
6. Verify that anomalies (e.g. "Trigger Sandstorm") appear in the event list and reflect in the metrics.
7. Run the standalone CLI simulator: `npm run simulator` and check if it successfully sends events.
