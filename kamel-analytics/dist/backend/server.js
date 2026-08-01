import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import { pipeline } from './pipeline.js';
import { EventSimulator } from '../simulator/simulator.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.use(cors());
app.use(express.json());
// Ingestion REST API endpoint
app.post('/api/events', (req, res) => {
    const result = pipeline.ingest(req.body);
    if (result.success) {
        res.status(202).json({ status: 'queued' });
    }
    else {
        res.status(400).json({ error: result.error });
    }
});
// Analytics endpoints
app.get('/api/analytics/metrics', (_req, res) => {
    res.json(pipeline.getMetrics());
});
app.get('/api/pipeline/status', (_req, res) => {
    res.json(pipeline.getStatus());
});
// Serve frontend in production mode
const staticPath = path.join(__dirname, '../../dist/frontend');
app.use(express.static(staticPath));
// Fallback to index.html for React App Router SPA behavior
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
        return next();
    }
    res.sendFile(path.join(staticPath, 'index.html'), (err) => {
        if (err) {
            // If index.html doesn't exist yet (e.g., dev mode), return 404
            res.status(404).send('Not found');
        }
    });
});
// Setup Server & WebSocket Server
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });
// Listeners list for active simulator references
const simulatorCommandListeners = [];
export function onSimulatorCommand(callback) {
    simulatorCommandListeners.push(callback);
}
export function broadcastSimulatorCommand(command, data) {
    simulatorCommandListeners.forEach(listener => listener(command, data));
}
// Handle WebSocket connections
wss.on('connection', (ws) => {
    console.log('Client connected to WebSocket stream');
    // Send current metrics immediately
    ws.send(JSON.stringify({
        type: 'METRICS_UPDATED',
        payload: pipeline.getMetrics(),
    }));
    // Send initial pipeline status
    ws.send(JSON.stringify({
        type: 'STATUS_UPDATED',
        payload: pipeline.getStatus(),
    }));
    // Handle messages from dashboard (like simulator controls)
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            if (data.type === 'SIMULATOR_CONTROL') {
                broadcastSimulatorCommand(data.command, data.payload);
            }
        }
        catch (e) {
            console.error('Error parsing WebSocket message', e);
        }
    });
    ws.on('close', () => {
        console.log('Client disconnected from WebSocket stream');
    });
});
// Hook pipeline changes to WebSocket broadcasts
pipeline.onEvent((event) => {
    const message = JSON.stringify({
        type: 'EVENT_RECEIVED',
        payload: event,
    });
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
});
pipeline.onMetrics((metrics) => {
    const message = JSON.stringify({
        type: 'METRICS_UPDATED',
        payload: metrics,
    });
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
    // Also broadcast pipeline stats
    const statusMessage = JSON.stringify({
        type: 'STATUS_UPDATED',
        payload: pipeline.getStatus(),
    });
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(statusMessage);
        }
    });
});
// Handle upgrade from HTTP server to WebSocket
server.on('upgrade', (request, socket, head) => {
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
    });
});
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Ingestion server listening on port ${PORT}`);
    console.log(`WebSocket server active on ws://localhost:${PORT}`);
});
// Instantiate internal simulator
const simulator = new EventSimulator((event) => {
    pipeline.ingest(event);
});
onSimulatorCommand((command, data) => {
    console.log(`Simulator command received: ${command}`, data);
    if (command === 'start') {
        simulator.start(data?.eps || 5);
    }
    else if (command === 'stop') {
        simulator.stop();
    }
    else if (command === 'set_eps') {
        simulator.setEps(data?.eps || 5);
    }
    else if (command === 'sandstorm') {
        simulator.triggerSandstorm();
    }
    else if (command === 'fatigue') {
        simulator.triggerCamelFatigue();
    }
    else if (command === 'gateway_down') {
        simulator.triggerPaymentGatewayDown();
    }
});
