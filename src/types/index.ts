export interface StopCoordinates {
  latitude: number;
  longitude: number;
}

export interface Stop {
  id: string;
  name: string;
  shortName: string;
  code: string;
  hindiName: string;
  type: string;
  corridor: string;
  landmark: string;
  interchange: boolean;
  facilities: string[];
  coordinates: StopCoordinates;
}

export interface TripStop {
  stop: string;
  time: string;
  mins: number;
}

export interface Trip {
  id: string;
  route: string;
  routeNumber: string;
  serviceDay: 'weekday' | 'weekend';
  direction: 'up' | 'down';
  serviceName: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  departureMins: number;
  arrivalMins: number;
  routeType?: 'trunk' | 'feeder';
  ladiesOnly?: boolean;
  stops: TripStop[];
}

export interface UpcomingDeparture {
  tripId: string;
  route: string;
  departureTime: string;
  arrivalTime: string;
  departureMins: number;
  arrivalMins?: number;
  diffMins: number;
  isNextDay: boolean;
  isDeparted?: boolean;
  isLastToday?: boolean;
  isInTransit?: boolean;
  isArrived?: boolean;
  isSelected?: boolean;
  serviceName?: string;
  currentStopIndex?: number;
}

export interface JourneyStopInfo {
  name: string;
  code: string;
  time: string;
  mins: number;
  passed: boolean;
  isCurrentNext: boolean;
  isBoarding: boolean;
  isDropoff: boolean;
}

export interface ActiveJourney {
  trip: Trip;
  fromStop: Stop;
  toStop: Stop;
  fromTime: string;
  toTime: string;
  departureMins: number;
  arrivalMins: number;
  durationMins: number;
  fare: number;
  classFareText: string;
  routeBadge: string;
  countdownText: string;
  timeRemainingText: string;
  progressPercent: number;
  isUpcoming: boolean;
  isInTransit: boolean;
  currentStatusText: string;
  currentStopName?: string;
  nextStopName?: string;
  nextStopETA?: string;
  remainingStopsCount?: number;
  intermediateStopsCount: number;
  intermediateStops: JourneyStopInfo[];
  upcomingDepartures: UpcomingDeparture[];
  allRouteDepartures?: UpcomingDeparture[];
  isTransfer?: boolean;
  transferHub?: string;
  transferWaitMins?: number;
  transferArrivalTime?: string;
  connectingTrip?: Trip;
  connectingFromTime?: string;
  connectingToTime?: string;
  secondLegStops?: JourneyStopInfo[];
  nearbyDirectAlternatives?: NearbyDirectAlternative[];
  optimalProximity?: OptimalProximityHop | null;
  serviceEndedToday?: boolean;
  lastDepartedTodayTime?: string;
  isProximityOptimized?: boolean;
  originalOriginStop?: Stop;
  proximityBoardStop?: Stop;
  proximityBoardWalkFormatted?: string;
  proximityBoardWalkMins?: number;
  targetDestinationStop?: Stop;
  proximityDropStop?: Stop;
  proximityWalkFormatted?: string;
  proximityWalkMins?: number;
  circuitTransferDurationMins?: number;
  circuitTransferFare?: number;
  minutesSaved?: number;
  detourExplanation?: string;
}

export interface OptimalProximityHop {
  isProximityRoute: boolean;
  directDistanceKm: number;
  directDistanceFormatted: string;
  directWalkingMins: number;
  hasShortHopBus: boolean;
  shortHopBus?: {
    busNumber: string;
    routeName: string;
    boardStation: string;
    boardStationShortName?: string;
    walkToBoardKm?: number;
    walkToBoardFormatted?: string;
    walkToBoardMins?: number;
    dropStation: string;
    dropStationShortName: string;
    departureTime: string;
    arrivalTime: string;
    departureMins: number;
    arrivalMins: number;
    busRideMins: number;
    walkFromDropKm: number;
    walkFromDropFormatted: string;
    walkFromDropMins: number;
    totalCommuteMins: number;
    fare: number;
  };
  circuitTransferDurationMins: number;
  minutesSaved: number;
  explanation: string;
}

export interface NearbyStation {
  stop: Stop;
  distanceKm: number;
  walkingMins: number;
  distanceFormatted: string;
  routeTimeMins?: number;
  stopsAway?: number;
}

export interface NearbyServiceStation {
  stop: Stop;
  distanceKm: number;
  walkingMins: number;
  distanceFormatted: string;
  serviceType: 'direct' | 'connecting';
  actionType: 'board' | 'deboard';
  routeNumber: string;
  depMins: number;
  minutesUntilDeparture: number;
  departureTimeText: string;
  isToday: boolean;
  routeSummary: string;
  routeTimeMins?: number;
  stopsAway?: number;
}

export interface NearbyDirectAlternative {
  type: 'nearby_origin' | 'nearby_destination';
  suggestedStop: Stop;
  referenceStop: Stop;
  targetStop: Stop;
  distanceKm: number;
  walkingMins: number;
  distanceFormatted: string;
  routeNumber: string;
  routeName: string;
  departureTime: string;
  arrivalTime: string;
  durationMins: number;
  fare: number;
  depMins: number;
  minutesUntilDeparture: number;
  isToday: boolean;
  previousDepartureTime?: string;
  isReachableNow?: boolean;
  stopsAway?: number;
  routeTimeDeltaMins?: number;
}

export interface PopularRoute {
  id: string;
  from: string;
  to: string;
  fromDisplay: string;
  toDisplay: string;
  tag: string;
  typicalDuration: string;
  fare: number;
}
