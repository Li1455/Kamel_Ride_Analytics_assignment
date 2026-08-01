import { KamelEventSchema, } from '../shared/types.js';
class IngestionPipeline {
    queue = [];
    processedCount = 0;
    failedCount = 0;
    recentEventsProcessed = 0;
    eps = 0;
    // Real-time analytics metrics state
    metrics = {
        totalEventsProcessed: 0,
        eventsByType: {
            RIDE_REQUESTED: 0,
            RIDE_ACCEPTED: 0,
            RIDE_STARTED: 0,
            RIDE_COMPLETED: 0,
            PAYMENT_PROCESSED: 0,
            DRIVER_BEACON: 0,
            SYSTEM_ANOMALY: 0,
        },
        activeRides: 0,
        completedRides: 0,
        totalRevenue: 0,
        totalTips: 0,
        averageRating: 0,
        driverStatuses: {
            idle: 0,
            heading_to_pickup: 0,
            in_ride: 0,
            resting: 0,
        },
        camelHydrationAverage: 100,
        averageRideDuration: 0,
        averageSpeedKmh: 0,
        recentAnomalies: [],
        pipelineHealth: 'healthy',
    };
    // Track driver statuses, camel hydration, speed, and rides
    drivers = new Map();
    activeRideIds = new Set();
    completedRidesList = [];
    // Listeners for processed events (e.g. to stream to WebSockets)
    eventListeners = [];
    metricsListeners = [];
    constructor() {
        // Start background processing worker loop
        this.startWorker();
        // EPS calculation interval
        setInterval(() => {
            this.eps = this.recentEventsProcessed;
            this.recentEventsProcessed = 0;
        }, 1000);
    }
    /**
     * Ingest a raw event. Pushes it to the in-memory queue.
     */
    ingest(rawEvent) {
        try {
            // Validate schema at the gateway entry
            const parsedEvent = KamelEventSchema.parse(rawEvent);
            this.queue.push(parsedEvent);
            return { success: true };
        }
        catch (err) {
            this.failedCount++;
            return { success: false, error: err.message || 'Validation error' };
        }
    }
    /**
     * Register listener for processed events
     */
    onEvent(callback) {
        this.eventListeners.push(callback);
    }
    /**
     * Register listener for updated metrics
     */
    onMetrics(callback) {
        this.metricsListeners.push(callback);
    }
    /**
     * Get current pipeline status
     */
    getStatus() {
        return {
            queueSize: this.queue.length,
            processedCount: this.processedCount,
            failedCount: this.failedCount,
            eventsPerSecond: this.eps,
        };
    }
    /**
     * Get current aggregated metrics
     */
    getMetrics() {
        // Dynamically calculate averages based on current maps/lists
        let totalHydration = 0;
        let totalSpeed = 0;
        let activeDriversCount = 0;
        const driverStatuses = { idle: 0, heading_to_pickup: 0, in_ride: 0, resting: 0 };
        for (const [_, driver] of this.drivers) {
            totalHydration += driver.hydration;
            totalSpeed += driver.speed;
            activeDriversCount++;
            const stat = driver.status;
            if (driverStatuses[stat] !== undefined) {
                driverStatuses[stat]++;
            }
        }
        this.metrics.driverStatuses = driverStatuses;
        this.metrics.camelHydrationAverage = activeDriversCount > 0
            ? Math.round(totalHydration / activeDriversCount)
            : 100;
        this.metrics.averageSpeedKmh = activeDriversCount > 0
            ? Math.round((totalSpeed / activeDriversCount) * 10) / 10
            : 0;
        // Calculate rating and duration averages
        if (this.completedRidesList.length > 0) {
            const totalRating = this.completedRidesList.reduce((sum, r) => sum + r.rating, 0);
            const totalDuration = this.completedRidesList.reduce((sum, r) => sum + r.duration, 0);
            this.metrics.averageRating = Math.round((totalRating / this.completedRidesList.length) * 10) / 10;
            this.metrics.averageRideDuration = Math.round((totalDuration / this.completedRidesList.length) * 10) / 10;
        }
        this.metrics.totalEventsProcessed = this.processedCount;
        this.metrics.activeRides = this.activeRideIds.size;
        this.metrics.completedRides = this.completedRidesList.length;
        // Update pipeline health based on error rate or recent critical anomalies
        const criticalAnomalies = this.metrics.recentAnomalies.filter(a => a.severity === 'critical');
        if (criticalAnomalies.length > 2 || this.failedCount > (this.processedCount * 0.1) && this.processedCount > 50) {
            this.metrics.pipelineHealth = 'critical';
        }
        else if (criticalAnomalies.length > 0 || this.failedCount > (this.processedCount * 0.02) && this.processedCount > 50) {
            this.metrics.pipelineHealth = 'degraded';
        }
        else {
            this.metrics.pipelineHealth = 'healthy';
        }
        return this.metrics;
    }
    /**
     * Background worker pulling items from queue and updating analytics.
     */
    startWorker() {
        const processBatch = () => {
            // Process a batch of up to 100 events
            const batchSize = Math.min(this.queue.length, 100);
            if (batchSize > 0) {
                const batch = this.queue.splice(0, batchSize);
                for (const event of batch) {
                    this.processEvent(event);
                }
                // Notify metric listeners after batch processing
                const updatedMetrics = this.getMetrics();
                this.metricsListeners.forEach(listener => listener(updatedMetrics));
            }
            // Schedule next run
            const delay = this.queue.length > 500 ? 5 : 50; // Dynamic delay based on queue pressure
            setTimeout(processBatch, delay);
        };
        setTimeout(processBatch, 50);
    }
    /**
     * Process a single event, updating state and metrics.
     */
    processEvent(event) {
        this.processedCount++;
        this.recentEventsProcessed++;
        // Increment count by event type
        const type = event.eventType;
        this.metrics.eventsByType[type] = (this.metrics.eventsByType[type] || 0) + 1;
        const payload = event.payload;
        switch (event.eventType) {
            case 'RIDE_REQUESTED':
                this.activeRideIds.add(payload.rideId);
                break;
            case 'RIDE_ACCEPTED':
                // Setup initial driver state
                this.drivers.set(payload.driverId, {
                    status: 'heading_to_pickup',
                    hydration: 100,
                    speed: 15, // standard starting camel speed (km/h)
                });
                break;
            case 'RIDE_STARTED':
                // Update driver status if associated with this ride
                for (const [driverId, driver] of this.drivers) {
                    // If we want to map driver to ride, we update driver status
                    if (driver.status === 'heading_to_pickup') {
                        driver.status = 'in_ride';
                        this.drivers.set(driverId, driver);
                        break;
                    }
                }
                break;
            case 'RIDE_COMPLETED':
                this.activeRideIds.delete(payload.rideId);
                this.completedRidesList.push({
                    fare: payload.finalFare,
                    duration: payload.durationMinutes,
                    rating: payload.rating,
                    tip: payload.tip,
                });
                // We will increment totalRevenue when payment is processed
                break;
            case 'PAYMENT_PROCESSED':
                if (payload.status === 'success') {
                    this.metrics.totalRevenue = Math.round((this.metrics.totalRevenue + payload.amount) * 100) / 100;
                    // Estimate tip from active list or from this amount
                    // Let's check if we can match the ride completion to isolate tip
                    const matchedRide = this.completedRidesList.find(r => !r.hasOwnProperty('tip_accounted'));
                    if (matchedRide) {
                        this.metrics.totalTips = Math.round((this.metrics.totalTips + matchedRide.tip) * 100) / 100;
                        matchedRide.tip_accounted = true;
                    }
                }
                break;
            case 'DRIVER_BEACON':
                const driverState = this.drivers.get(payload.driverId) || { status: 'idle', hydration: 100, speed: 0 };
                driverState.status = payload.status;
                driverState.hydration = payload.camelWaterPercent;
                driverState.speed = payload.speedKmh;
                this.drivers.set(payload.driverId, driverState);
                break;
            case 'SYSTEM_ANOMALY':
                // Prepend to anomalies
                this.metrics.recentAnomalies.unshift({
                    anomalyId: payload.anomalyId,
                    timestamp: event.timestamp,
                    severity: payload.severity,
                    type: payload.type,
                    message: payload.message,
                });
                // Keep list bounded to 15 entries
                if (this.metrics.recentAnomalies.length > 15) {
                    this.metrics.recentAnomalies.pop();
                }
                // An anomaly can update camel status to resting or error
                if (payload.affectedDriverId) {
                    const dState = this.drivers.get(payload.affectedDriverId);
                    if (dState) {
                        if (payload.type === 'camel_fatigue') {
                            dState.status = 'resting';
                            dState.speed = 0;
                        }
                        else if (payload.type === 'gps_lost') {
                            dState.speed = 0;
                        }
                        this.drivers.set(payload.affectedDriverId, dState);
                    }
                }
                break;
        }
        // Broadcast to listeners (WebSockets)
        this.eventListeners.forEach(listener => listener(event));
    }
}
export const pipeline = new IngestionPipeline();
