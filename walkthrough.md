# Walkthrough - Kamel Ride Analytics Platform

We have successfully built and verified the event collection ingestion pipeline and analytics dashboard for **Kamel Ride**. The system is fully implemented in TypeScript, combining a robust background processing worker, schema validation, real-time WebSocket communication, a rich simulation state engine, and an interactive desert-obsidian dashboard.

---

## 🛠️ What We Built

### 1. Ingestion Pipeline & Server (`src/backend/`)
- [server.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/backend/server.ts): Set up an Express HTTP server coupled with a Node-native WebSocket (`ws`) server sharing the same port (`5000`). Handles REST routing and pushes updates.
- [pipeline.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/backend/pipeline.ts): Implements an **in-memory buffer queue** to decouple request acceptance from event processing (simulating production systems like Kafka). Uses Zod for schema validation. Automatically computes key metrics like active rides, camel hydration levels, events-per-second, and total revenue.

### 2. Standalone & Embedded Simulator (`src/simulator/`)
- [simulator.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/simulator/simulator.ts): Simulates a fleet of active camel drivers completing passenger ride lifecycle stages (`RIDE_REQUESTED` ➔ `RIDE_ACCEPTED` ➔ `RIDE_STARTED` ➔ `RIDE_COMPLETED` ➔ `PAYMENT_PROCESSED`). Simulates metrics like distance, speeds, hydration loss, and random anomalies.
- [cli.ts](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/simulator/cli.ts): Standalone CLI script to trigger the simulation externally from a terminal and POST payloads into `/api/events`.

### 3. Analytics Dashboard Client (`src/frontend/`)
- [index.css](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/index.css): Beautiful obsidian theme with camel-desert sunset gradients and glassmorphism styling.
- [App.tsx](file:///C:/Users/llokl/.gemini/antigravity/scratch/kamel-analytics/src/frontend/App.tsx): Main dashboard app featuring:
  - **KPI Metric Cards**: Revenue, tip breakdown, event volume, active rides, average hydration, and systems health.
  - **Ingestion Pipeline Visualizer**: Renders active flow nodes and running particles indicating pipeline activity.
  - **Throughput Line & Category Bar Charts**: Dynamic real-time plotting of event-per-second (EPS) volume and breakdown of events by type.
  - **Simulator Controls & Anomaly Ingestion**: Directly trigger simulated sandstorms, low camel hydration warnings, and payment failures.
  - **Interactive Event Logger console**: Real-time console streaming raw JSON payloads with scroll pausing capabilities.

---

## 🧪 Verification & Validation Results

### 1. Build Verification
We compiled the backend and bundled the frontend using Vite:
```powershell
pnpm run build
```
**Results:** Built successfully. Created backend target files under `dist/backend` and production optimized client files under `dist/frontend`.

### 2. End-to-End Simulation Test
We ran the concurrent development workspace using:
```powershell
pnpm run dev
```
**Results:**
- Ingestion server running on port `5000`.
- Vite client dev server running on `http://localhost:5173/`.
- Executed CLI simulator (`pnpm run simulator`) which successfully POSTed events to `http://localhost:5000/api/events` returning `202 Queued` and updating all aggregated states in real-time.

---

## 🚀 How to Run the Project Locally

### Prerequisites
- Node.js (tested on `v24.14.0`)
- pnpm (tested on `v9.15.4`)

### Setup and Install Dependencies
Navigate to the directory and run:
```powershell
pnpm install
```

### Start Development Server
To start the pipeline backend and the Vite frontend dashboard concurrently:
```powershell
pnpm run dev
```
- **Dashboard UI**: Open [http://localhost:5173/](http://localhost:5173/) in your web browser.
- **REST Ingestion API**: `http://localhost:5000/api/events`

### Run Standalone Event Simulator CLI
To stream simulated ride-sharing events to the pipeline from an external process:
```powershell
pnpm run simulator
```
