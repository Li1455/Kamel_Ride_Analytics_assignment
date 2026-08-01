import { EventSimulator } from './simulator.js';
const TARGET_URL = process.env.INGEST_URL || 'http://localhost:5000/api/events';
const EPS = process.env.EPS ? parseInt(process.env.EPS, 10) : 5;
console.log('====================================================');
console.log('       KAMEL RIDE - STANDALONE EVENT SIMULATOR      ');
console.log('====================================================');
console.log(`Target Ingestion Endpoint: ${TARGET_URL}`);
console.log(`Target Event Rate: ${EPS} events/second`);
console.log('Press Ctrl+C to exit');
console.log('----------------------------------------------------');
let sentCount = 0;
let failCount = 0;
const simulator = new EventSimulator(async (event) => {
    try {
        const response = await fetch(TARGET_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(event),
        });
        if (response.status === 202 || response.status === 200) {
            sentCount++;
            console.log(`[Sent] Event: ${event.eventType} | ID: ${event.eventId} (Total Sent: ${sentCount})`);
        }
        else {
            failCount++;
            const text = await response.text();
            console.error(`[Error] Ingestion server returned code ${response.status}: ${text}`);
        }
    }
    catch (err) {
        failCount++;
        console.error(`[Error] Failed to connect to ingestion server: ${err.message}`);
    }
});
// Start the simulator
simulator.start(EPS);
// Anomaly Injector interval (inject an anomaly every 15 seconds for testing)
const anomalyInterval = setInterval(() => {
    const rand = Math.random();
    if (rand < 0.3) {
        console.log('\n[CLI Action] Randomly triggering camel fatigue...');
        simulator.triggerCamelFatigue();
    }
    else if (rand < 0.6) {
        console.log('\n[CLI Action] Randomly triggering sandstorm...');
        simulator.triggerSandstorm();
    }
    else {
        console.log('\n[CLI Action] Randomly triggering payment gateway error...');
        simulator.triggerPaymentGatewayDown();
    }
}, 15000);
// Clean exit
process.on('SIGINT', () => {
    console.log('\nStopping simulator...');
    clearInterval(anomalyInterval);
    simulator.stop();
    console.log(`Simulation summary: Sent ${sentCount} events successfully, ${failCount} failed.`);
    process.exit(0);
});
