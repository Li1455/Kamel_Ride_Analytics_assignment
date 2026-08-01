// Random IDs and details helper generators
const PASSENGERS = [
    'Amina Al-Mansoori', 'Yousef Al-Harbi', 'Zainab Qasim', 'Tariq Shaheen',
    'Fatima Nour', 'Omar Khoury', 'Layla Haddad', 'Rami Ghandour',
    'Salma Darwish', 'Hamza Bakir', 'Khalid Al-Saeed', 'Mariam Gibran'
];
const DRIVERS = [
    { id: 'drv_1', name: 'Mustafa Al-Farsi', camel: 'Sandy Swift' },
    { id: 'drv_2', name: 'Jafar El-Sayed', camel: 'Humphrey the Great' },
    { id: 'drv_3', name: 'Farah Mansour', camel: 'Desert Pearl' },
    { id: 'drv_4', name: 'Tariq Al-Sabah', camel: 'Oasis Wind' },
    { id: 'drv_5', name: 'Samira Haddad', camel: 'Mirage Racer' },
    { id: 'drv_6', name: 'Bilal Kassem', camel: 'Dune Dasher' },
    { id: 'drv_7', name: 'Yasmin Al-Jamil', camel: 'Golden Hump' },
    { id: 'drv_8', name: 'Malik Al-Rashed', camel: 'Bedouin Bolt' }
];
const CAMEL_CLASSES = ['economy', 'luxury', 'cargo'];
const LOCATIONS = [
    { lat: 25.2048, lng: 55.2708, name: 'Downtown Oasis' },
    { lat: 25.1124, lng: 55.1390, name: 'Palm Dune Resort' },
    { lat: 25.2769, lng: 55.2962, name: 'Deira Souk' },
    { lat: 25.0772, lng: 55.1305, name: 'Camel Marina' },
    { lat: 25.0483, lng: 55.2289, name: 'Mirage Garden' },
    { lat: 25.2285, lng: 55.3273, name: 'Caravan Terminal' }
];
export class EventSimulator {
    isRunning = false;
    eps = 5; // events per second
    intervalId = null;
    postEventCallback;
    // Simulation states
    activeRides = new Map();
    idleDrivers = DRIVERS.map(d => d.id);
    driverHydrations = new Map(DRIVERS.map(d => [d.id, 100]));
    sandstormActive = false;
    paymentGatewayDown = false;
    constructor(postEventCallback) {
        this.postEventCallback = postEventCallback;
    }
    start(eps = 5) {
        if (this.isRunning)
            return;
        this.isRunning = true;
        this.eps = eps;
        console.log(`Simulator started at ${this.eps} events/sec`);
        // We run a tick every X milliseconds based on the desired EPS
        const tickInterval = Math.max(10, Math.round(1000 / this.eps));
        this.runTickLoop(tickInterval);
    }
    stop() {
        this.isRunning = false;
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }
        console.log('Simulator stopped');
    }
    setEps(eps) {
        this.eps = eps;
        if (this.isRunning) {
            this.stop();
            this.start(eps);
        }
    }
    getIsRunning() {
        return this.isRunning;
    }
    getEps() {
        return this.eps;
    }
    triggerSandstorm() {
        this.sandstormActive = true;
        const anomalyId = 'anom_' + Math.random().toString(36).substring(2, 9);
        // Dispatch system anomaly
        this.emitEvent('SYSTEM_ANOMALY', {
            anomalyId,
            severity: 'critical',
            type: 'sandstorm',
            message: 'Severe sandstorm detected. All camel rides slowed by 50%. Hydration levels depleting faster.',
        });
        // Automatically clear sandstorm after 15 seconds
        setTimeout(() => {
            this.sandstormActive = false;
            this.emitEvent('SYSTEM_ANOMALY', {
                anomalyId: 'anom_' + Math.random().toString(36).substring(2, 9),
                severity: 'warning',
                type: 'sandstorm',
                message: 'Sandstorm has cleared. Operations returning to normal.',
            });
        }, 15000);
    }
    triggerCamelFatigue() {
        // Choose an active driver
        const activeDriverIds = Array.from(this.activeRides.values()).map(r => r.driverId);
        if (activeDriverIds.length === 0)
            return;
        const chosenDriverId = activeDriverIds[Math.floor(Math.random() * activeDriverIds.length)];
        const driverDetails = DRIVERS.find(d => d.id === chosenDriverId);
        this.driverHydrations.set(chosenDriverId, 15); // Dangerously low hydration
        const anomalyId = 'anom_' + Math.random().toString(36).substring(2, 9);
        this.emitEvent('SYSTEM_ANOMALY', {
            anomalyId,
            severity: 'warning',
            type: 'camel_fatigue',
            message: `Camel "${driverDetails?.camel}" is fatigued. Speed reduced. Needs immediate rest at oasis.`,
            affectedDriverId: chosenDriverId,
        });
    }
    triggerPaymentGatewayDown() {
        this.paymentGatewayDown = true;
        const anomalyId = 'anom_' + Math.random().toString(36).substring(2, 9);
        this.emitEvent('SYSTEM_ANOMALY', {
            anomalyId,
            severity: 'critical',
            type: 'payment_gateway_down',
            message: 'OasisPay Gateway experiencing connection timeouts. Card payments failing.',
        });
        // Auto-restore payment gateway after 20 seconds
        setTimeout(() => {
            this.paymentGatewayDown = false;
            this.emitEvent('SYSTEM_ANOMALY', {
                anomalyId: 'anom_' + Math.random().toString(36).substring(2, 9),
                severity: 'warning',
                type: 'payment_gateway_down',
                message: 'OasisPay Gateway connection restored. Re-trying failed payments.',
            });
        }, 20000);
    }
    runTickLoop(intervalMs) {
        if (!this.isRunning)
            return;
        const startTime = Date.now();
        this.tick();
        const elapsed = Date.now() - startTime;
        const delay = Math.max(5, intervalMs - elapsed);
        this.intervalId = setTimeout(() => this.runTickLoop(intervalMs), delay);
    }
    /**
     * Main simulation step logic
     */
    tick() {
        // Make decisions on generating events
        const rand = Math.random();
        // 1. Create a ride request if we have idle drivers
        if (this.idleDrivers.length > 0 && rand < 0.15) {
            this.generateNewRideRequest();
            return;
        }
        // 2. Advance active rides or process their stages
        const activeRidesList = Array.from(this.activeRides.values());
        if (activeRidesList.length > 0) {
            // Pick a random active ride to advance or send beacon for
            const ride = activeRidesList[Math.floor(Math.random() * activeRidesList.length)];
            this.advanceRideState(ride);
        }
    }
    generateNewRideRequest() {
        const rideId = 'ride_' + Math.random().toString(36).substring(2, 9);
        const passengerName = PASSENGERS[Math.floor(Math.random() * PASSENGERS.length)];
        const passengerId = 'psgr_' + Math.random().toString(36).substring(2, 9);
        const camelClass = CAMEL_CLASSES[Math.floor(Math.random() * CAMEL_CLASSES.length)];
        // Choose distinct pickup/dropoff locations
        const pIdx = Math.floor(Math.random() * LOCATIONS.length);
        let dIdx = Math.floor(Math.random() * LOCATIONS.length);
        while (dIdx === pIdx) {
            dIdx = Math.floor(Math.random() * LOCATIONS.length);
        }
        const pickup = LOCATIONS[pIdx];
        const dropoff = LOCATIONS[dIdx];
        // Calculate approximate distance
        const dist = Math.sqrt(Math.pow(pickup.lat - dropoff.lat, 2) + Math.pow(pickup.lng - dropoff.lng, 2)) * 100; // arbitrary scale
        const baseFare = camelClass === 'luxury' ? 25 : camelClass === 'cargo' ? 18 : 10;
        const estimatedFare = Math.round((baseFare + dist * 1.5) * 100) / 100;
        // Build request
        const payload = {
            rideId,
            passengerId,
            passengerName,
            pickupLocation: pickup,
            dropoffLocation: dropoff,
            camelClass,
            estimatedFare,
        };
        this.emitEvent('RIDE_REQUESTED', payload);
        // Immediately trigger driver acceptance
        const driverId = this.idleDrivers.shift();
        if (driverId) {
            const driver = DRIVERS.find(d => d.id === driverId);
            const simRide = {
                rideId,
                driverId,
                driverName: driver.name,
                camelName: driver.camel,
                passengerName,
                passengerId,
                camelClass,
                pickup,
                dropoff,
                fare: estimatedFare,
                currentLat: pickup.lat,
                currentLng: pickup.lng,
                progress: 0,
                hydration: this.driverHydrations.get(driverId) || 100,
                speed: camelClass === 'luxury' ? 28 : camelClass === 'cargo' ? 14 : 20,
                step: 'requested',
            };
            this.activeRides.set(rideId, simRide);
            setTimeout(() => {
                if (!this.isRunning || !this.activeRides.has(rideId))
                    return;
                simRide.step = 'accepted';
                this.emitEvent('RIDE_ACCEPTED', {
                    rideId,
                    driverId: simRide.driverId,
                    driverName: simRide.driverName,
                    camelName: simRide.camelName,
                    etaMinutes: Math.floor(Math.random() * 4) + 1,
                });
                // Start ride after short delay
                setTimeout(() => {
                    if (!this.isRunning || !this.activeRides.has(rideId))
                        return;
                    simRide.step = 'started';
                    this.emitEvent('RIDE_STARTED', { rideId });
                }, 1500);
            }, 800);
        }
    }
    advanceRideState(ride) {
        if (ride.step === 'started') {
            // Driver Beacon or Complete Ride
            if (ride.progress >= 1.0) {
                // Complete ride
                ride.step = 'completed';
                const dist = Math.sqrt(Math.pow(ride.pickup.lat - ride.dropoff.lat, 2) + Math.pow(ride.pickup.lng - ride.dropoff.lng, 2)) * 100;
                const duration = dist * 2 * (this.sandstormActive ? 2 : 1);
                const finalFare = ride.fare;
                const tip = Math.random() < 0.6 ? Math.round((finalFare * (Math.random() * 0.2 + 0.05)) * 100) / 100 : 0;
                const rating = Math.random() < 0.9 ? (Math.random() < 0.15 ? 4 : 5) : Math.floor(Math.random() * 3) + 1;
                this.emitEvent('RIDE_COMPLETED', {
                    rideId: ride.rideId,
                    distanceKm: Math.round(dist * 10) / 10,
                    durationMinutes: Math.round(duration * 10) / 10,
                    finalFare,
                    tip,
                    rating,
                });
                // Trigger payment processing shortly after
                setTimeout(() => {
                    if (!this.isRunning)
                        return;
                    const status = (this.paymentGatewayDown && Math.random() < 0.8) ? 'failed' : 'success';
                    this.emitEvent('PAYMENT_PROCESSED', {
                        paymentId: 'pay_' + Math.random().toString(36).substring(2, 9),
                        rideId: ride.rideId,
                        amount: Math.round((finalFare + tip) * 100) / 100,
                        paymentMethod: ['oasis_pay', 'camel_card', 'desert_cash'][Math.floor(Math.random() * 3)],
                        status,
                        errorMessage: status === 'failed' ? 'Connection timeout with OasisPay gateway' : undefined,
                    });
                    if (status === 'success') {
                        this.activeRides.delete(ride.rideId);
                        // Send driver to rest or idle
                        const currentHydration = ride.hydration;
                        if (currentHydration < 40) {
                            // Resting to hydrate
                            this.emitEvent('DRIVER_BEACON', {
                                driverId: ride.driverId,
                                location: { lat: ride.dropoff.lat, lng: ride.dropoff.lng },
                                speedKmh: 0,
                                camelWaterPercent: 100,
                                status: 'resting',
                            });
                            setTimeout(() => {
                                this.idleDrivers.push(ride.driverId);
                                this.driverHydrations.set(ride.driverId, 100);
                            }, 4000);
                        }
                        else {
                            // Back to idle
                            this.idleDrivers.push(ride.driverId);
                            this.driverHydrations.set(ride.driverId, currentHydration);
                            this.emitEvent('DRIVER_BEACON', {
                                driverId: ride.driverId,
                                location: { lat: ride.dropoff.lat, lng: ride.dropoff.lng },
                                speedKmh: 0,
                                camelWaterPercent: currentHydration,
                                status: 'idle',
                            });
                        }
                    }
                    else {
                        // If payment failed, retry after 5 seconds
                        setTimeout(() => {
                            if (!this.isRunning)
                                return;
                            // Re-run state change or retry payment
                            this.emitEvent('PAYMENT_PROCESSED', {
                                paymentId: 'pay_' + Math.random().toString(36).substring(2, 9),
                                rideId: ride.rideId,
                                amount: Math.round((finalFare + tip) * 100) / 100,
                                paymentMethod: 'oasis_pay',
                                status: 'success',
                            });
                            this.activeRides.delete(ride.rideId);
                            this.idleDrivers.push(ride.driverId);
                            this.driverHydrations.set(ride.driverId, 100);
                        }, 5000);
                    }
                }, 1000);
            }
            else {
                // Increment progress
                const speedMultiplier = this.sandstormActive ? 0.5 : 1.0;
                const speedVal = ride.speed * speedMultiplier;
                // Hydration loss
                const hydrationLoss = (this.sandstormActive ? 6 : 3) * Math.random();
                ride.hydration = Math.max(0, Math.round(ride.hydration - hydrationLoss));
                this.driverHydrations.set(ride.driverId, ride.hydration);
                ride.progress += 0.2 + Math.random() * 0.1;
                // Interpolate location
                ride.currentLat = ride.pickup.lat + (ride.dropoff.lat - ride.pickup.lat) * Math.min(1, ride.progress);
                ride.currentLng = ride.pickup.lng + (ride.dropoff.lng - ride.pickup.lng) * Math.min(1, ride.progress);
                this.emitEvent('DRIVER_BEACON', {
                    driverId: ride.driverId,
                    rideId: ride.rideId,
                    location: { lat: ride.currentLat, lng: ride.currentLng },
                    speedKmh: Math.round(speedVal * (0.9 + Math.random() * 0.2)),
                    camelWaterPercent: ride.hydration,
                    status: 'in_ride',
                });
            }
        }
    }
    emitEvent(type, payload) {
        const event = {
            eventId: 'evt_' + Math.random().toString(36).substring(2, 9),
            eventType: type,
            timestamp: new Date().toISOString(),
            payload,
        };
        this.postEventCallback(event);
    }
}
