import { z } from 'zod';

export const CamelClassSchema = z.enum(['economy', 'luxury', 'cargo']);
export type CamelClass = z.infer<typeof CamelClassSchema>;

export const LocationSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  name: z.string(),
});
export type Location = z.infer<typeof LocationSchema>;

// 1. RIDE_REQUESTED Payload
export const RideRequestedPayloadSchema = z.object({
  rideId: z.string(),
  passengerId: z.string(),
  passengerName: z.string(),
  pickupLocation: LocationSchema,
  dropoffLocation: LocationSchema,
  camelClass: CamelClassSchema,
  estimatedFare: z.number(),
});
export type RideRequestedPayload = z.infer<typeof RideRequestedPayloadSchema>;

// 2. RIDE_ACCEPTED Payload
export const RideAcceptedPayloadSchema = z.object({
  rideId: z.string(),
  driverId: z.string(),
  driverName: z.string(),
  camelName: z.string(),
  etaMinutes: z.number(),
});
export type RideAcceptedPayload = z.infer<typeof RideAcceptedPayloadSchema>;

// 3. RIDE_STARTED Payload
export const RideStartedPayloadSchema = z.object({
  rideId: z.string(),
});
export type RideStartedPayload = z.infer<typeof RideStartedPayloadSchema>;

// 4. RIDE_COMPLETED Payload
export const RideCompletedPayloadSchema = z.object({
  rideId: z.string(),
  distanceKm: z.number(),
  durationMinutes: z.number(),
  finalFare: z.number(),
  tip: z.number(),
  rating: z.number().min(1).max(5),
});
export type RideCompletedPayload = z.infer<typeof RideCompletedPayloadSchema>;

// 5. PAYMENT_PROCESSED Payload
export const PaymentProcessedPayloadSchema = z.object({
  paymentId: z.string(),
  rideId: z.string(),
  amount: z.number(),
  paymentMethod: z.enum(['oasis_pay', 'camel_card', 'desert_cash']),
  status: z.enum(['success', 'failed']),
  errorMessage: z.string().optional(),
});
export type PaymentProcessedPayload = z.infer<typeof PaymentProcessedPayloadSchema>;

// 6. DRIVER_BEACON Payload
export const DriverBeaconPayloadSchema = z.object({
  driverId: z.string(),
  rideId: z.string().optional(),
  location: z.object({
    lat: z.number(),
    lng: z.number(),
  }),
  speedKmh: z.number(),
  camelWaterPercent: z.number().min(0).max(100),
  status: z.enum(['idle', 'heading_to_pickup', 'in_ride', 'resting']),
});
export type DriverBeaconPayload = z.infer<typeof DriverBeaconPayloadSchema>;

// 7. SYSTEM_ANOMALY Payload
export const SystemAnomalyPayloadSchema = z.object({
  anomalyId: z.string(),
  severity: z.enum(['warning', 'critical']),
  type: z.enum(['sandstorm', 'camel_fatigue', 'dune_blockage', 'gps_lost', 'payment_gateway_down']),
  message: z.string(),
  affectedDriverId: z.string().optional(),
});
export type SystemAnomalyPayload = z.infer<typeof SystemAnomalyPayloadSchema>;

// Unified Event Schemas
export const EventTypeSchema = z.enum([
  'RIDE_REQUESTED',
  'RIDE_ACCEPTED',
  'RIDE_STARTED',
  'RIDE_COMPLETED',
  'PAYMENT_PROCESSED',
  'DRIVER_BEACON',
  'SYSTEM_ANOMALY',
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const KamelEventSchema = z.object({
  eventId: z.string(),
  eventType: EventTypeSchema,
  timestamp: z.string(), // ISO String
  payload: z.union([
    RideRequestedPayloadSchema,
    RideAcceptedPayloadSchema,
    RideStartedPayloadSchema,
    RideCompletedPayloadSchema,
    PaymentProcessedPayloadSchema,
    DriverBeaconPayloadSchema,
    SystemAnomalyPayloadSchema,
  ]),
});
export type KamelEvent = z.infer<typeof KamelEventSchema>;

// Ingestion Pipeline Status
export interface PipelineStatus {
  queueSize: number;
  processedCount: number;
  failedCount: number;
  eventsPerSecond: number;
}

// Aggregated Analytics Metrics Interface
export interface AnalyticsMetrics {
  totalEventsProcessed: number;
  eventsByType: Record<EventType, number>;
  activeRides: number;
  completedRides: number;
  totalRevenue: number;
  totalTips: number;
  averageRating: number;
  driverStatuses: {
    idle: number;
    heading_to_pickup: number;
    in_ride: number;
    resting: number;
  };
  camelHydrationAverage: number;
  averageRideDuration: number;
  averageSpeedKmh: number;
  recentAnomalies: Array<{
    anomalyId: string;
    timestamp: string;
    severity: 'warning' | 'critical';
    type: string;
    message: string;
  }>;
  pipelineHealth: 'healthy' | 'degraded' | 'critical';
}
