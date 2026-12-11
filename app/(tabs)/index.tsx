import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  FlatList,
  Platform,
  Animated,
  Easing,
  BackHandler,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ArrowUpDown,
  Search,
  X,
  Bus,
  Clock,
  MapPin,
  Check,
  RotateCcw,
  Bell,
  Navigation,
  Info,
  ChevronRight,
  Zap,
  GraduationCap,
  Landmark,
  HeartPulse,
  Trees,
  Building,
} from 'lucide-react-native';
import {
  stops,
  popularRoutes,
  getFare,
  calculateJourney,
  getCurrentMinutesOfDay,
  findNearbyDirectAlternatives,
  getNearbyStationsWithService,
} from '../../src/services/tracker';
import {
  ScheduledReminder,
  getActiveReminders,
  SmartTripAlert,
  getActiveTripAlert,
  scheduleSmartTripAlert,
  cancelSmartTripAlert,
  isTripAlertCompleted,
} from '../../src/services/notifications';
import SmartAlertModal from '../../src/components/SmartAlertModal';
import ActiveTripCard from '../../src/components/ActiveTripCard';
import CancelAlarmModal from '../../src/components/CancelAlarmModal';
import RouteBadge, { LADIES_COLOR } from '../../src/components/RouteBadge';
import StopPickerList from '../../src/components/StopPickerList';
import { PulseDot, Rise } from '../../src/components/Motion';
import { Tap, Card, IconButton, Button, SectionHeader, Callout, Chip, EmptyState, Gradient, ART } from '../../src/components/ui';

const HERO_ART = require('../../assets/images/corridor_hero.jpg');
const BANNER_ART = require('../../assets/images/brtshero.webp');

// Popular-route cards: each gets its own colourway and an icon for what's at the destination.
const CARD_TONES = [
  { bg: '#EEF2FF', fg: '#3538CD' },
  { bg: '#ECFDF3', fg: '#067647' },
  { bg: '#FEF6EE', fg: '#B93815' },
  { bg: '#F4F3FF', fg: '#5925DC' },
  { bg: '#FDF2FA', fg: '#C11574' },
  { bg: '#EFF8FF', fg: '#175CD3' },
];
const placeIcon = (name: string) => {
  const n = name.toLowerCase();
  if (/hnlu|iiit|campus|university|college/.test(n)) return GraduationCap;
  if (/hospital|aiims|dks|medical/.test(n)) return HeartPulse;
  if (/safari|muktangan|park|garden/.test(n)) return Trees;
  if (/mantralaya|bhawan|block|secretariat/.test(n)) return Landmark;
  return Building;
};
import { color, radius, routeColor, shadow, space, type } from '../../src/theme/tokens';
import { Stop, ActiveJourney, NearbyDirectAlternative, NearbyServiceStation, PopularRoute } from '../../src/types';


// Module-level in-memory session store: persists during app run, resets when app is closed
let sessionFromStation = '';
let sessionToStation = '';

if (typeof window !== 'undefined') {
  try {
    // Clear old localStorage entries so app close genuinely resets as requested
    window.localStorage?.removeItem('brts_saved_from_station');
    window.localStorage?.removeItem('brts_saved_to_station');
    if (window.sessionStorage) {
      sessionFromStation = window.sessionStorage.getItem('brts_session_from_station') || '';
      sessionToStation = window.sessionStorage.getItem('brts_session_to_station') || '';
    }
  } catch (e) {}
}

export default function LiveBusScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; to?: string }>();
  const insets = useSafeAreaInsets();

  // Session-persisted station state: stays preserved when clicking Home or switching tabs,
  // but resets when the app is closed.
  const [fromStation, setFromStation] = useState<string>(() => {
    if (params.from) return params.from;
    return sessionFromStation;
  });
  const [toStation, setToStation] = useState<string>(() => {
    if (params.to) return params.to;
    return sessionToStation;
  });

  useEffect(() => {
    if (params.from) {
      setFromStation(params.from);
    }
    if (params.to) {
      setToStation(params.to);
    }
  }, [params.from, params.to]);

  useEffect(() => {
    sessionFromStation = fromStation;
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        if (fromStation) {
          window.sessionStorage.setItem('brts_session_from_station', fromStation);
        } else {
          window.sessionStorage.removeItem('brts_session_from_station');
        }
      } catch (e) {}
    }
  }, [fromStation]);

  useEffect(() => {
    sessionToStation = toStation;
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        if (toStation) {
          window.sessionStorage.setItem('brts_session_to_station', toStation);
        } else {
          window.sessionStorage.removeItem('brts_session_to_station');
        }
      } catch (e) {}
    }
  }, [toStation]);
  
  // Planning Mode: 'next' (Boarding next bus) vs 'onboard' (I'm on this bus / Live Route Tracker)
  const [planningMode, setPlanningMode] = useState<'next' | 'onboard'>('next');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  // Always reset selectedTripId when origin or destination changes
  useEffect(() => {
    setSelectedTripId(null);
  }, [fromStation, toStation]);

  // RECENT SEARCHES STATE & PERSISTENCE
  interface RecentSearchItem {
    from: string;
    to: string;
  }

  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const saved = window.localStorage.getItem('tatpar_recent_searches');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed.slice(0, 5);
        }
      } catch (e) {}
    }
    return [];
  });

  // Auto-save searches when both fromStation and toStation are selected
  useEffect(() => {
    if (fromStation && toStation && fromStation !== toStation) {
      setRecentSearches(prev => {
        const filtered = prev.filter(item => !(item.from === fromStation && item.to === toStation));
        const updated = [{ from: fromStation, to: toStation }, ...filtered].slice(0, 5);
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem('tatpar_recent_searches', JSON.stringify(updated));
          } catch (e) {}
        }
        return updated;
      });
    }
  }, [fromStation, toStation]);

  const clearRecentSearches = () => {
    setRecentSearches([]);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('tatpar_recent_searches');
      } catch (e) {}
    }
  };

  const removeRecentSearch = (from: string, to: string) => {
    setRecentSearches(prev => {
      const updated = prev.filter(item => !(item.from === from && item.to === to));
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem('tatpar_recent_searches', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });
  };

  const applyRecentSearch = (from: string, to: string) => {
    setFromStation(from);
    setToStation(to);
    setSelectedTripId(null);
    triggerCardBounce();
  };

  // Station search modal
  const [modalVisible, setModalVisible] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location?.search?.includes('sheet=open')) {
      return true;
    }
    return false;
  });
  const [activePicker, setActivePicker] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location?.search?.includes('focused=1')) {
      return true;
    }
    return false;
  });

  // Popular routes "View all" modal state
  const [allPopularModalVisible, setAllPopularModalVisible] = useState(false);
  const [popularCategory, setPopularCategory] = useState<'all' | 'secretariat' | 'campus' | 'tourist' | 'hospital' | 'shuttle'>('all');
  const [popularSearchQuery, setPopularSearchQuery] = useState('');

  // Route details popup modal state (View route)
  const [routeDetailsModalVisible, setRouteDetailsModalVisible] = useState(false);
  const [showAllOnboardStops, setShowAllOnboardStops] = useState(false);
  const [departuresExpanded, setDeparturesExpanded] = useState(false);

  // Notification & Smart Alert state
  const [activeReminders, setActiveReminders] = useState<ScheduledReminder[]>([]);
  const [activeTripAlert, setActiveTripAlert] = useState<SmartTripAlert | null>(() => {
    try {
      return getActiveTripAlert();
    } catch (e) {
      return null;
    }
  });
  const [smartAlertModalVisible, setSmartAlertModalVisible] = useState<boolean>(false);
  const [cancelConfirmVisible, setCancelConfirmVisible] = useState<boolean>(false);

  const activeTripAlertRef = useRef<SmartTripAlert | null>(activeTripAlert);
  useEffect(() => {
    activeTripAlertRef.current = activeTripAlert;
  }, [activeTripAlert]);

  useEffect(() => {
    try {
      const alert = getActiveTripAlert();
      setActiveTripAlert(alert);
      if (alert) {
        setActiveReminders(getActiveReminders());
      }
    } catch (e) {}
  }, []);

  // Time simulation
  const [currentTimeMins, setCurrentTimeMins] = useState<number>(() => getCurrentMinutesOfDay());
  const [isLiveClock, setIsLiveClock] = useState(true);

  // Animation hooks
  const swapSpinAnim = useRef(new Animated.Value(0)).current;
  const cardScaleAnim = useRef(new Animated.Value(1)).current;

  // Auto-refresh clock in real-time & auto-dismiss completed journeys
  useEffect(() => {
    if (!isLiveClock) return;
    const updateTime = () => {
      const nowMins = getCurrentMinutesOfDay();
      setCurrentTimeMins(nowMins);

      // Check if active trip journey has completed and auto-turn off notification
      try {
        const alert = getActiveTripAlert();
        if (!alert) {
          if (activeTripAlertRef.current) {
            setActiveTripAlert(null);
            setActiveReminders([]);
          }
        } else if (isTripAlertCompleted(alert)) {
          cancelSmartTripAlert();
          setActiveTripAlert(null);
          setActiveReminders([]);
        }
      } catch (err) {
        console.warn('Error checking trip alert status:', err);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 3000);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', updateTime);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', updateTime);
      }
    }

    return () => {
      clearInterval(interval);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', updateTime);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', updateTime);
        }
      }
    };
  }, [isLiveClock]);

  // Compute active journey based on mode
  const journey: ActiveJourney | null = useMemo(() => {
    if (!fromStation || !toStation) return null;
    return calculateJourney(
      fromStation,
      toStation,
      currentTimeMins,
      planningMode === 'onboard' ? 'onboard' : 'next',
      selectedTripId || undefined
    );
  }, [fromStation, toStation, currentTimeMins, planningMode, selectedTripId]);

  // If no direct or transfer route found, find nearby stations that have direct service
  const noRouteAlternatives: NearbyDirectAlternative[] = useMemo(() => {
    if (journey || !fromStation || !toStation || fromStation === toStation) return [];
    return findNearbyDirectAlternatives(fromStation, toStation, planningMode ? 'weekday' : undefined, currentTimeMins, 2.5);
  }, [journey, fromStation, toStation, planningMode, currentTimeMins]);

  // Nearby stations that specifically offer bus service to destination
  const nearbyServiceStations: NearbyServiceStation[] = useMemo(() => {
    if (journey || !fromStation || !toStation || fromStation === toStation) return [];
    return getNearbyStationsWithService(fromStation, toStation, planningMode ? 'weekday' : undefined, currentTimeMins, 2.5);
  }, [journey, fromStation, toStation, planningMode, currentTimeMins]);

  // Derived next stop details for live operational dashboard
  const nextStopObj = useMemo(() => {
    if (!journey?.nextStopName) return null;
    return stops.find(s => s.name === journey.nextStopName || s.shortName === journey.nextStopName) || null;
  }, [journey?.nextStopName]);

  const nextStopIdx = useMemo(() => {
    if (!journey) return -1;
    return journey.intermediateStops.findIndex(s => s.isCurrentNext);
  }, [journey]);

  const nextStopItem = useMemo(() => {
    if (!journey || nextStopIdx < 0) return null;
    return journey.intermediateStops[nextStopIdx];
  }, [journey, nextStopIdx]);

  const followingStopItem = useMemo(() => {
    if (!journey || nextStopIdx < 0 || nextStopIdx >= journey.intermediateStops.length - 1) return null;
    return journey.intermediateStops[nextStopIdx + 1];
  }, [journey, nextStopIdx]);

  // Onboard departure and arrival states
  const isBeforeDeparture = useMemo(() => {
    if (!journey) return false;
    return currentTimeMins < journey.departureMins;
  }, [journey, currentTimeMins]);

  const isAtDeparture = useMemo(() => {
    if (!journey) return false;
    return currentTimeMins === journey.departureMins;
  }, [journey, currentTimeMins]);

  const isJourneyCompleted = useMemo(() => {
    if (!journey) return false;
    return currentTimeMins >= journey.arrivalMins;
  }, [journey, currentTimeMins]);

  // Complete list of departures for current journey (including past running and upcoming)
  const allAvailableDepartures = useMemo(() => {
    if (!journey) return [];
    if (journey.allRouteDepartures && journey.allRouteDepartures.length > 0) {
      return journey.allRouteDepartures;
    }
    return journey.upcomingDepartures || [];
  }, [journey]);

  // Minimal quick 3-4 departure times around current bus
  const quickDeparturesList = useMemo(() => {
    if (!journey) return [];
    const list = allAvailableDepartures;
    if (list.length <= 4) return list;
    const selIdx = list.findIndex(d => d.tripId === journey.trip.id);
    if (selIdx >= 0) {
      const start = Math.max(0, Math.min(selIdx - 1, list.length - 4));
      return list.slice(start, start + 4);
    }
    const activeIdx = list.findIndex(d => !d.isArrived);
    if (activeIdx >= 0) {
      const start = Math.max(0, Math.min(activeIdx - 1, list.length - 4));
      return list.slice(start, start + 4);
    }
    return list.slice(0, 4);
  }, [journey, allAvailableDepartures]);

  const heroNextStopLabel = useMemo(() => {
    if (!journey) return 'NEXT STOP';
    if (isBeforeDeparture) return 'BOARDING AT';
    if (isAtDeparture) return 'DEPARTING FROM';
    if (isJourneyCompleted) return 'DESTINATION';
    return 'NEXT STOP';
  }, [journey, isBeforeDeparture, isAtDeparture, isJourneyCompleted]);

  // Active current stop index for Onboard
  const activeCurrentStopIdx = useMemo(() => {
    if (!journey) return -1;
    if (nextStopIdx >= 0) return nextStopIdx;
    if (currentTimeMins <= journey.departureMins) return 0;
    if (journey.intermediateStops.every(s => s.passed)) return journey.intermediateStops.length - 1;
    const firstUnpassed = journey.intermediateStops.findIndex(s => !s.passed);
    return firstUnpassed >= 0 ? firstUnpassed : 0;
  }, [journey, nextStopIdx, currentTimeMins]);

  // Stops left count for Onboard
  const onboardStopsLeftCount = useMemo(() => {
    if (!journey) return 0;
    if (isJourneyCompleted) return 0;
    return journey.remainingStopsCount ?? Math.max(1, journey.intermediateStops.length - 1 - Math.max(0, activeCurrentStopIdx));
  }, [journey, isJourneyCompleted, activeCurrentStopIdx]);

  // Dynamic next stop name for Hero
  const heroStationName = useMemo(() => {
    if (!journey) return fromStation || 'Station';
    if (isBeforeDeparture || isAtDeparture) {
      return journey.fromStop.shortName || journey.fromStop.name;
    }
    if (isJourneyCompleted) {
      return journey.toStop.shortName || journey.toStop.name;
    }
    const upcomingStop = journey.intermediateStops.find(s => s.mins >= currentTimeMins);
    if (upcomingStop) {
      return upcomingStop.name;
    }
    if (journey.nextStopName) {
      return journey.nextStopName;
    }
    return journey.toStop.shortName || journey.toStop.name;
  }, [journey, isBeforeDeparture, isAtDeparture, isJourneyCompleted, currentTimeMins, fromStation]);

  // Dynamic ETA badge text for Hero
  const heroEtaBadgeText = useMemo(() => {
    if (!journey) return '● Arriving now';
    if (isBeforeDeparture) {
      const diff = journey.departureMins - currentTimeMins;
      if (diff <= 5 && diff > 0) return `● Departs in ${diff} min`;
      if (diff <= 60 && diff > 0) return `● Departs in ${diff} min (${journey.fromTime})`;
      return `● Scheduled: ${journey.fromTime}`;
    }
    if (isAtDeparture) {
      return '● Departing now';
    }
    if (isJourneyCompleted) {
      return `● Arrived at ${journey.toTime}`;
    }
    const upcomingStop = journey.intermediateStops.find(s => s.mins >= currentTimeMins);
    if (upcomingStop) {
      const etaDiff = Math.max(0, upcomingStop.mins - currentTimeMins);
      if (etaDiff <= 1) return '● Arriving now';
      return `● Arriving in ~${etaDiff} min (${upcomingStop.time})`;
    }
    return '● Arriving now';
  }, [journey, isBeforeDeparture, isAtDeparture, isJourneyCompleted, currentTimeMins]);

  // Complete stops list in journey sequence (user scrolls to view full route timeline)
  const displayedOnboardStops = useMemo(() => {
    if (!journey) return [];
    return journey.intermediateStops.map((stop, originalIndex) => ({ stop, originalIndex }));
  }, [journey]);

  // Hidden upcoming stops count (0 since full route is displayed)
  const hiddenUpcomingCount = 0;

  // Filter stations for modal picker
  const filteredStops = useMemo(() => {
    if (!searchQuery.trim()) return stops;
    const q = searchQuery.toLowerCase();
    return stops.filter(
      s =>
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.hindiName.includes(q) ||
        (s.landmark && s.landmark.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  // Filter popular routes for "View all" modal
  const filteredPopularRoutes = useMemo(() => {
    return popularRoutes.filter(item => {
      if (popularCategory === 'secretariat') {
        const t = (item.tag + ' ' + item.from + ' ' + item.to).toLowerCase();
        if (!t.includes('secretariat') && !t.includes('capital') && !t.includes('mantralaya')) return false;
      } else if (popularCategory === 'campus') {
        const t = (item.tag + ' ' + item.from + ' ' + item.to).toLowerCase();
        if (!t.includes('campus') && !t.includes('hnlu') && !t.includes('iiit')) return false;
      } else if (popularCategory === 'tourist') {
        const t = (item.tag + ' ' + item.from + ' ' + item.to).toLowerCase();
        if (!t.includes('tourist') && !t.includes('safari') && !t.includes('muktangan')) return false;
      } else if (popularCategory === 'hospital') {
        const t = (item.tag + ' ' + item.from + ' ' + item.to).toLowerCase();
        if (!t.includes('hospital') && !t.includes('medical') && !t.includes('balco') && !t.includes('aiims') && !t.includes('sai')) return false;
      } else if (popularCategory === 'shuttle') {
        const t = (item.tag + ' ' + item.from + ' ' + item.to).toLowerCase();
        if (!t.includes('shuttle') && !t.includes('loop') && !t.includes('feeder')) return false;
      }

      if (!popularSearchQuery.trim()) return true;
      const q = popularSearchQuery.toLowerCase();
      return (
        item.from.toLowerCase().includes(q) ||
        item.to.toLowerCase().includes(q) ||
        item.fromDisplay.toLowerCase().includes(q) ||
        item.toDisplay.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q)
      );
    });
  }, [popularCategory, popularSearchQuery]);

  const drawerSlideAnim = useRef(new Animated.Value(420)).current;

  const triggerCardBounce = () => {
    cardScaleAnim.setValue(0.95);
    Animated.spring(cardScaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const spinInterpolate = swapSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const openPicker = (type: 'from' | 'to') => {
    setActivePicker(type);
    setSearchQuery('');
    setModalVisible(true);
    drawerSlideAnim.setValue(600);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const closePicker = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: 600,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setModalVisible(false);
    });
  };

  const selectStation = (station: Stop) => {
    if (activePicker === 'from') {
      setFromStation(station.name);
    } else {
      setToStation(station.name);
    }
    setSelectedTripId(null);
    closePicker();
    triggerCardBounce();
  };

  const swapStations = () => {
    Animated.sequence([
      Animated.timing(swapSpinAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(swapSpinAnim, {
        toValue: 0,
        duration: 0,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    const temp = fromStation;
    setFromStation(toStation);
    setToStation(temp);
    setSelectedTripId(null);
    triggerCardBounce();
  };

  const selectPopularRoute = (route: PopularRoute) => {
    setFromStation(route.from);
    setToStation(route.to);
    setSelectedTripId(null);
    setAllPopularModalVisible(false);
    triggerCardBounce();
  };

  const clearFrom = () => {
    setFromStation('');
    setSelectedTripId(null);
  };
  const clearTo = () => {
    setToStation('');
    setSelectedTripId(null);
  };

  // Comprehensive Back navigation handler (closes modals/sheets/inspectors only)
  const handleBack = useCallback(() => {
    // -1. If smart alert modal is open, close it
    if (smartAlertModalVisible) {
      setSmartAlertModalVisible(false);
      return true;
    }
    // 0. If route details modal is open, close it
    if (routeDetailsModalVisible) {
      setRouteDetailsModalVisible(false);
      return true;
    }
    // 0b. If departures card is expanded, collapse it
    if (departuresExpanded) {
      setDeparturesExpanded(false);
      return true;
    }
    // 1. If station picker sheet is open, close it
    if (modalVisible) {
      closePicker();
      return true;
    }
    // 2. If all popular routes modal is open, close it
    if (allPopularModalVisible) {
      setAllPopularModalVisible(false);
      return true;
    }
    // 3. If inspecting a trip detail inspector, dismiss inspector
    if (selectedTripId) {
      setSelectedTripId(null);
      return true;
    }
    return false;
  }, [smartAlertModalVisible, routeDetailsModalVisible, departuresExpanded, modalVisible, allPopularModalVisible, selectedTripId]);

  const isBackable = smartAlertModalVisible || routeDetailsModalVisible || departuresExpanded || modalVisible || allPopularModalVisible || !!selectedTripId;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__handleActiveScreenBack = handleBack;
      if ((window as any).ReactNativeWebView?.postMessage) {
        try {
          (window as any).ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'CAN_GO_BACK', canGoBack: isBackable })
          );
        } catch (e) {}
      }
    }
  }, [handleBack, isBackable]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleBack();
    });
    return () => sub.remove();
  }, [handleBack]);

  // Browser & Mobile Web history popstate support
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isBackable) {
      if (!window.history.state || !window.history.state.tatparBack) {
        window.history.pushState({ tatparBack: true }, '');
      }
    }

    const onPopState = () => {
      handleBack();
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (typeof window !== 'undefined' && (window as any).__handleActiveScreenBack === handleBack) {
        (window as any).__handleActiveScreenBack = null;
      }
    };
  }, [isBackable, handleBack]);

  // Handle saving Smart Trip Alert (Departure reminder + Wake-up stop alarm)
  const handleSaveSmartAlert = async (config: {
    minutesBeforeDeparture: number | null;
    wakeUpAlarmEnabled: boolean;
  }) => {
    const targetRouteBadge = journey?.routeBadge || activeTripAlert?.routeBadge;
    const targetFrom = journey?.fromStop?.shortName || journey?.fromStop?.name || activeTripAlert?.fromStop;
    const targetTo = journey?.toStop?.shortName || journey?.toStop?.name || activeTripAlert?.toStop;
    const targetDepTime = journey?.fromTime || activeTripAlert?.departureTime;
    const targetArrTime = journey?.toTime || activeTripAlert?.arrivalTime;
    const targetDepMins = journey?.departureMins ?? activeTripAlert?.departureMins ?? 0;
    const targetArrMins = journey?.arrivalMins ?? (journey ? journey.departureMins + journey.durationMins : (activeTripAlert?.arrivalMins ?? 0));

    if (!targetRouteBadge || !targetFrom || !targetTo || !targetDepTime || !targetArrTime) return;

    try {
      const alert = await scheduleSmartTripAlert({
        routeBadge: targetRouteBadge,
        routeName: journey?.trip?.serviceName || journey?.trip?.route || activeTripAlert?.routeName,
        fromStop: targetFrom,
        toStop: targetTo,
        departureTime: targetDepTime,
        arrivalTime: targetArrTime,
        departureMins: targetDepMins,
        arrivalMins: targetArrMins,
        minutesBeforeDeparture: config.minutesBeforeDeparture,
        wakeUpAlarmEnabled: config.wakeUpAlarmEnabled,
      });

      setActiveTripAlert(alert);
      setActiveReminders(getActiveReminders());
    } catch (e) {
      console.error('Error saving smart alert:', e);
    }
  };

  const handleCancelSmartAlert = async () => {
    await cancelSmartTripAlert();
    setActiveTripAlert(null);
    setActiveReminders([]);
  };

  const handleScheduleNotifications = () => {
    setSmartAlertModalVisible(true);
  };

  const handleOpenAbout = () => {
    try {
      router.navigate('/about' as any);
    } catch (e) {
      if (typeof window !== 'undefined') {
        window.location.href = '/about';
      }
    }
    // Fallback for mobile WebView/PWA if client routing doesn't immediately engage
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        if (window.location.pathname !== '/about') {
          window.location.href = '/about';
        }
      }, 80);
    }
  };

  const shortNameOf = (name: string) => stops.find(s => s.name === name)?.shortName || name;
  const departsIn = (depMins: number) => {
    let diff = depMins - currentTimeMins;
    if (diff < 0) diff += 1440;
    if (diff === 0) return { value: 'Now', unit: '' };
    if (diff >= 60) return { value: `${Math.floor(diff / 60)}h ${diff % 60}`, unit: 'min' };
    return { value: String(diff), unit: 'min' };
  };
  const switchStop = (type: 'nearby_origin' | 'nearby_destination' | 'board' | 'deboard', name: string) => {
    if (type === 'nearby_origin' || type === 'board') setFromStation(name);
    else setToStation(name);
    setSelectedTripId(null);
    triggerCardBounce();
  };
  const routeLabel = (route?: string, num?: string) => route || (num ? `BRT ${num}` : 'BRT');

  /* ------------------------------------------------------------------ */
  /*  PLANNER                                                            */
  /* ------------------------------------------------------------------ */
  const renderStationField = (kind: 'from' | 'to') => {
    const value = kind === 'from' ? fromStation : toStation;
    return (
      <View style={s.fieldRow}>
        <Tap
          style={s.field}
          onPress={() => openPicker(kind)}
          accessibilityLabel={
            value ? `${kind === 'from' ? 'From' : 'To'} ${value}. Change` : kind === 'from' ? 'Choose boarding stop' : 'Choose destination'
          }
        >
          <Text style={s.fieldLabel}>{kind === 'from' ? 'From' : 'To'}</Text>
          <Text style={[s.fieldValue, !value && s.fieldPlaceholder]} numberOfLines={1}>
            {value ? shortNameOf(value) : kind === 'from' ? 'Choose boarding stop' : 'Where are you going?'}
          </Text>
        </Tap>
        {value ? (
          <Tap
            onPress={kind === 'from' ? clearFrom : clearTo}
            hitSlop={8}
            style={s.fieldClear}
            accessibilityLabel={kind === 'from' ? 'Clear boarding stop' : 'Clear destination'}
          >
            <X size={16} color={color.textTertiary} strokeWidth={2.4} />
          </Tap>
        ) : null}
      </View>
    );
  };

  const renderTripRow = (key: string, from: string, to: string, meta: string, fare: number | null | undefined, onPress: () => void, icon: React.ReactNode, isLast: boolean) => (
    <Tap key={key} style={[s.listRow, !isLast && s.listRowDivider]} onPress={onPress} accessibilityLabel={`${from} to ${to}`}>
      <View style={s.listIcon}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.listTitle} numberOfLines={1}>
          {from} <Text style={s.listArrow}>→</Text> {to}
        </Text>
        <Text style={s.listMeta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {fare ? <Text style={s.listFare}>₹{fare}</Text> : null}
      <ChevronRight size={18} color={color.borderStrong} />
    </Tap>
  );

  const QUICK = [
    { key: 'stops', title: 'Stops', body: 'Find a shelter', art: ART.pin, bg: '#E0F2FE', fg: '#075985', to: '/stops' },
    { key: 'schedule', title: 'Schedule', body: 'All timings', art: ART.calendar, bg: '#EEF2FF', fg: '#3730A3', to: '/timetable' },
    { key: 'fares', title: 'Fares', body: 'Ticket prices', art: ART.ticket, bg: '#FEF3C7', fg: '#92400E', to: '/fares' },
  ] as const;

  const renderPlannerHome = () => (
    <>
      <View style={s.quickRow}>
        {QUICK.map((q, qi) => (
          <Rise key={q.key} delay={qi * 90} style={{ flex: 1 }}>
          <Tap style={[s.quick, { backgroundColor: q.bg }]} pressedStyle={{ opacity: 0.85 }} onPress={() => router.push(q.to)} accessibilityLabel={`Open ${q.title}`}>
            <Text style={[s.quickTitle, { color: q.fg }]}>{q.title}</Text>
            <Text style={[s.quickBody, { color: q.fg }]}>{q.body}</Text>
            <Image source={q.art} style={s.quickArt} accessibilityIgnoresInvertColors />
          </Tap>
          </Rise>
        ))}
      </View>
      {recentSearches.length > 0 && (
        <>
          <SectionHeader title="Recent" actionLabel="Clear" onAction={clearRecentSearches} />
          <Card>
            {recentSearches.slice(0, 3).map((item, idx, arr) => {
              const j = calculateJourney(item.from, item.to, currentTimeMins, 'next');
              const meta = j
                ? j.serviceEndedToday
                  ? 'No more buses today'
                  : `Next bus ${j.fromTime} · ${j.durationMins} min ride`
                : 'Tap to plan again';
              return renderTripRow(
                `recent_${item.from}_${item.to}`,
                shortNameOf(item.from),
                shortNameOf(item.to),
                meta,
                getFare(item.from, item.to),
                () => applyRecentSearch(item.from, item.to),
                <Clock size={18} color={color.textSecondary} strokeWidth={2.2} />,
                idx === arr.length - 1
              );
            })}
          </Card>
        </>
      )}

      <SectionHeader title="Popular routes" actionLabel="See all" onAction={() => setAllPopularModalVisible(true)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.popRow}>
        {popularRoutes.slice(0, 6).map((r, idx) => {
          const pj = calculateJourney(r.from, r.to, currentTimeMins, 'next');
          const label = pj ? routeLabel(pj.trip.route, pj.trip.routeNumber) : 'BRT';
          const tone = CARD_TONES[idx % CARD_TONES.length];
          const Icon = placeIcon(`${r.toDisplay} ${r.tag}`);
          return (
            <Tap key={r.id} style={s.popCard} pressedStyle={s.cardPressed} onPress={() => selectPopularRoute(r)} accessibilityLabel={`${r.fromDisplay} to ${r.toDisplay}`}>
              <View style={[s.popArt, { backgroundColor: tone.bg }]}>
                <View style={s.popGhost}>
                  <Icon size={110} color={tone.fg} strokeWidth={1.2} opacity={0.12} />
                </View>
                <View style={s.popArtTop}>
                  <View style={s.popIcon}>
                    <Icon size={20} color={tone.fg} strokeWidth={2.2} />
                  </View>
                  <View style={s.popPill}>
                    <View style={[s.popDot, { backgroundColor: routeColor(label) }]} />
                    <Text style={s.popPillText}>{label}</Text>
                  </View>
                </View>
                <Text style={[s.popTag, { color: tone.fg }]} numberOfLines={1}>
                  {r.tag}
                </Text>
              </View>
              <View style={s.popBody}>
                <Text style={s.popTitle} numberOfLines={2}>
                  {r.fromDisplay} → {r.toDisplay}
                </Text>
                <Text style={s.listMeta} numberOfLines={1}>
                  {r.typicalDuration} · ₹{getFare(r.from, r.to) || r.fare}
                </Text>
              </View>
            </Tap>
          );
        })}
      </ScrollView>

      <Tap style={s.explore} pressedStyle={{ opacity: 0.9 }} onPress={() => router.push('/stops')} accessibilityLabel="Explore all stops">
        <Image source={HERO_ART} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Gradient from={color.primaryDeep} to={color.primaryDeep} fromOpacity={0.92} toOpacity={0.1} horizontal />
        <View style={{ maxWidth: '62%' }}>
          <Text style={s.exploreTitle}>39 stops across Nava Raipur</Text>
          <Text style={s.exploreBody}>Find your nearest shelter and its next bus</Text>
          <View style={s.exploreBtn}>
            <MapPin size={14} color={color.primaryDeep} strokeWidth={2.6} />
            <Text style={s.exploreBtnText}>Explore stops</Text>
          </View>
        </View>
      </Tap>
    </>
  );

  const renderDepartureHero = (j: ActiveJourney) => {
    const d = departsIn(j.departureMins);
    const leg1Route = routeLabel(j.trip.route, j.trip.routeNumber);
    const rc = routeColor(leg1Route);
    return (
      <Animated.View style={{ transform: [{ scale: cardScaleAnim }] }}>
        <Tap
          style={[s.cardBase, { overflow: 'hidden' }]}
          pressedStyle={{ opacity: 0.92 }}
          onPress={() => setRouteDetailsModalVisible(true)}
          accessibilityLabel={`${leg1Route} departs at ${j.fromTime}, arrives ${j.toTime}. Open route details`}
        >
          <View style={[s.heroBand, { backgroundColor: rc }]}>
            <Gradient from="#FFFFFF" to="#000000" fromOpacity={0.1} toOpacity={0.28} />
            <View style={s.heroRingLg} />
            <View style={s.heroTop}>
              <View style={s.heroPill}>
                <Bus size={14} color={rc} strokeWidth={2.6} />
                <Text style={[s.heroPillText, { color: rc }]}>{leg1Route}</Text>
                {j.trip.ladiesOnly ? <Text style={[s.heroPillText, { color: LADIES_COLOR }]}> · Ladies</Text> : null}
              </View>
              <Text style={s.bandService} numberOfLines={1}>
                {j.isTransfer ? `1 change at ${j.transferHub}` : j.trip.serviceName || 'AC Express'}
              </Text>
            </View>
            <View style={s.bandMain}>
              <View style={{ flex: 1 }}>
                <View style={s.row}>
                  <PulseDot color="#FFFFFF" size={7} />
                  <Text style={s.bandLabel}>{j.isProximityOptimized ? 'Fastest direct bus in' : 'Leaves in'}</Text>
                </View>
                <View style={s.heroCountRow}>
                  <Text style={s.bandCount}>{d.value}</Text>
                  {d.unit ? <Text style={s.bandUnit}>{d.unit}</Text> : null}
                </View>
              </View>
              <View style={s.bandSide}>
                <Text style={s.bandSideLabel}>Trip time</Text>
                <View style={s.heroCountRow}>
                  <Text style={s.bandSideValue}>{j.durationMins}</Text>
                  <Text style={s.bandSideUnit}>min</Text>
                </View>
                <Text style={s.bandSideLabel}>{j.intermediateStopsCount || j.intermediateStops.length} stops</Text>
              </View>
            </View>
          </View>

          <View style={s.perf}>
            <View style={[s.notch, { left: -12 }]} />
            <View style={s.perfLine} />
            <View style={[s.notch, { right: -12 }]} />
          </View>

          <View style={s.ticketBody}>
            <View style={s.journey}>
              <View style={s.journeyEnd}>
                <Text style={s.jTime}>{j.fromTime}</Text>
                <Text style={s.jStop} numberOfLines={1}>
                  {j.fromStop.shortName}
                </Text>
              </View>
              <View style={s.journeyMid}>
                <View style={[s.legLine, { backgroundColor: rc }]} />
                <Text style={s.jMeta}>Scheduled</Text>
              </View>
              <View style={[s.journeyEnd, { alignItems: 'flex-end' }]}>
                <Text style={s.jTime}>{j.toTime}</Text>
                <Text style={[s.jStop, { textAlign: 'right' }]} numberOfLines={1}>
                  {j.toStop.shortName}
                </Text>
              </View>
            </View>

            {j.originalOriginStop || j.targetDestinationStop ? (
              <Text style={s.heroNote}>
                {j.originalOriginStop ? `Walk ${j.proximityBoardWalkFormatted || ''} from ${j.originalOriginStop.shortName}. ` : ''}
                {j.targetDestinationStop ? `Then ${j.proximityWalkFormatted || 'a short walk'} to ${j.targetDestinationStop.shortName}.` : ''}
              </Text>
            ) : null}

            <View style={s.ticketFoot}>
              <View>
                <Text style={s.jMeta}>Fare</Text>
                <Text style={s.fareBig}>₹{j.fare}</Text>
              </View>
              <View style={s.detailsBtn}>
                <Text style={s.detailsBtnText}>Route details</Text>
                <ChevronRight size={16} color={color.text} strokeWidth={2.4} />
              </View>
            </View>
          </View>
        </Tap>
      </Animated.View>
    );
  };

  const renderNoServiceHero = (j: ActiveJourney) => {
    const tonight = j.nearbyDirectAlternatives?.find(a => a.isToday);
    return (
      <Animated.View style={[s.cardBase, s.hero, { transform: [{ scale: cardScaleAnim }] }]}>
        <View style={s.heroTop}>
          <RouteBadge route={routeLabel(j.trip.route, j.trip.routeNumber)} />
          <View style={[s.scheduledPill, { backgroundColor: color.dangerSoft }]}>
            <Text style={[s.scheduledText, { color: color.danger }]}>Service ended</Text>
          </View>
        </View>
        <Text style={s.heroLabel}>No more buses today</Text>
        <Text style={s.noServiceTitle}>First bus tomorrow at {j.fromTime}</Text>
        <Text style={s.heroMeta}>
          {j.fromStop.shortName} → {j.toStop.shortName} · ₹{j.fare}
        </Text>
        {tonight ? (
          <Callout
            tone="success"
            style={{ marginTop: space.lg, marginBottom: 0 }}
            icon={<Navigation size={16} color={color.success} strokeWidth={2.4} />}
            title={
              tonight.type === 'nearby_destination'
                ? `A bus still runs to ${tonight.suggestedStop.shortName} tonight`
                : `Board from ${tonight.suggestedStop.shortName} tonight`
            }
            body={
              tonight.type === 'nearby_destination'
                ? tonight.stopsAway
                  ? `${tonight.stopsAway} stop${tonight.stopsAway > 1 ? 's' : ''} before ${j.toStop.shortName}`
                  : `${tonight.distanceFormatted} from ${j.toStop.shortName}`
                : `${tonight.distanceFormatted} away · BRT ${tonight.routeNumber} at ${tonight.departureTime}`
            }
            actionLabel="Use this stop"
            onAction={() => switchStop(tonight.type, tonight.suggestedStop.shortName)}
          />
        ) : null}
        <Button
          variant="secondary"
          label="Remind me tomorrow"
          icon={<Bell size={18} color={color.text} strokeWidth={2.2} />}
          onPress={handleScheduleNotifications}
          style={{ marginTop: space.lg }}
        />
      </Animated.View>
    );
  };

  const renderTransferSteps = (j: ActiveJourney) => {
    const r1 = routeLabel(j.trip.route, j.trip.routeNumber);
    const r2 = routeLabel(j.connectingTrip?.route, j.connectingTrip?.routeNumber);
    const legs = [
      { route: r1, from: j.fromStop.shortName, to: j.transferHub, dep: j.fromTime, arr: j.transferArrivalTime },
      { route: r2, from: j.transferHub, to: j.toStop.shortName, dep: j.connectingFromTime, arr: j.toTime },
    ];
    return (
      <>
        <SectionHeader title="Your trip, step by step" />
        <Card style={s.cardPad}>
          {legs.map((leg, i) => (
            <View key={i}>
              {i === 1 ? (
                <View style={s.transferWait}>
                  <Clock size={14} color={color.warning} strokeWidth={2.4} />
                  <Text style={s.transferWaitText}>
                    Change at {j.transferHub} · {j.transferWaitMins} min wait
                  </Text>
                </View>
              ) : null}
              <View style={s.stepRow}>
                <View style={[s.stepRail, { backgroundColor: routeColor(leg.route) }]} />
                <View style={{ flex: 1, gap: space.xs, alignItems: 'flex-start' }}>
                  <RouteBadge route={leg.route} size="sm" />
                  <Text style={s.stepTitle} numberOfLines={1}>
                    {leg.from} → {leg.to}
                  </Text>
                  <Text style={s.listMeta}>
                    Board {leg.dep} · Get off {leg.arr}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </Card>
      </>
    );
  };

  const renderResults = (j: ActiveJourney) => {
    const later = (j.upcomingDepartures || [])
      .filter(
        dep =>
          dep.tripId !== j.trip.id &&
          !dep.isDeparted &&
          !dep.isLastToday &&
          // only buses after the one in the hero card (drops the one that left a minute ago)
          (dep.isNextDay !== !!j.serviceEndedToday || dep.departureMins > j.departureMins)
      )
      .slice(0, 3);

    return (
      <>
        {j.isProximityOptimized ? (
          <Callout
            tone="success"
            icon={<Zap size={16} color={color.success} strokeWidth={2.4} />}
            title="Smart direct route"
            body={`Skips the ${j.circuitTransferDurationMins ? `${j.circuitTransferDurationMins} min ` : ''}detour. Direct bus ${j.trip.routeNumber} gets you there in ${j.durationMins} min for ₹${j.fare}.`}
          />
        ) : null}

        <Rise key={`${j.trip.id}_${fromStation}_${toStation}`}>{j.serviceEndedToday ? renderNoServiceHero(j) : renderDepartureHero(j)}</Rise>

        <View style={s.actionsRow}>
          {activeTripAlert ? (
            <View style={{ flex: 1 }}>
              <ActiveTripCard
                alert={activeTripAlert}
                containerStyle={{ marginHorizontal: 0, marginTop: 0, marginBottom: 0 }}
                onOpenSettings={() => setSmartAlertModalVisible(true)}
                onDismiss={() => setCancelConfirmVisible(true)}
              />
            </View>
          ) : !j.serviceEndedToday ? (
            <>
              <Button
                variant="secondary"
                label="Trip alarm"
                icon={<Bell size={18} color={color.text} strokeWidth={2.2} />}
                onPress={() => setSmartAlertModalVisible(true)}
                style={{ flex: 1 }}
              />
              <Button
                label="I'm on this bus"
                icon={<Navigation size={18} color={color.textOnPrimary} strokeWidth={2.2} />}
                onPress={() => setPlanningMode('onboard')}
                style={{ flex: 1 }}
              />
            </>
          ) : null}
        </View>

        {later.length > 0 ? (
          <>
            <SectionHeader
              title={j.serviceEndedToday ? "Tomorrow's buses" : 'Later buses'}
              actionLabel="All times"
              onAction={() => setDeparturesExpanded(true)}
            />
            <View style={s.tileRow}>
              {later.map((dep, di) => {
                const rc = routeColor(dep.route);
                const h = Math.floor(dep.diffMins / 60);
                return (
                  <Rise key={`${dep.tripId}_${dep.departureTime}`} delay={150 + di * 80} style={s.tile}>
                  <Tap
                    style={s.tileInner}
                    pressedStyle={s.cardPressed}
                    onPress={() => {
                      setSelectedTripId(dep.tripId);
                      triggerCardBounce();
                    }}
                    accessibilityLabel={`Show bus at ${dep.departureTime}`}
                  >
                    {dep.isNextDay ? (
                      <Text style={[s.tileNum, { color: rc, fontSize: 20, lineHeight: 34 }]}>Tmrw</Text>
                    ) : (
                      <View style={s.heroCountRow}>
                        <Text style={[s.tileNum, { color: rc }]}>{h ? h : dep.diffMins}</Text>
                        <Text style={s.tileUnit}>{h ? `h ${dep.diffMins % 60}m` : 'min'}</Text>
                      </View>
                    )}
                    <Text style={s.tileTime}>{dep.departureTime}</Text>
                    <RouteBadge route={dep.route} size="sm" tripId={dep.tripId} />
                  </Tap>
                  </Rise>
                );
              })}
            </View>
          </>
        ) : null}

        {j.isTransfer ? renderTransferSteps(j) : null}

        {j.isTransfer && j.nearbyDirectAlternatives && j.nearbyDirectAlternatives.length > 0 ? (
          <>
            <SectionHeader title="Skip the bus change" />
            <Card>
              {j.nearbyDirectAlternatives.slice(0, 2).map((alt, idx, arr) => (
                <View key={`alt-${idx}`} style={[s.listRow, idx < arr.length - 1 && s.listRowDivider]}>
                  <View style={[s.listIcon, { backgroundColor: color.successSoft }]}>
                    <Navigation size={18} color={color.success} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.listTitle} numberOfLines={1}>
                      {alt.type === 'nearby_origin' ? 'Board at ' : 'Get off at '}
                      {alt.suggestedStop.shortName}
                    </Text>
                    <Text style={s.listMeta} numberOfLines={2}>
                      {alt.stopsAway ? `${alt.stopsAway} stop${alt.stopsAway > 1 ? 's' : ''} away` : `${alt.walkingMins} min walk`} ·{' '}
                      {alt.isToday ? `BRT ${alt.routeNumber} in ${alt.minutesUntilDeparture} min` : `First bus tomorrow ${alt.departureTime}`} · ₹{alt.fare}
                    </Text>
                  </View>
                  {alt.isToday ? (
                    <Tap style={s.smallBtn} onPress={() => switchStop(alt.type, alt.suggestedStop.shortName)} accessibilityLabel="Use this stop">
                      <Text style={s.smallBtnText}>Use</Text>
                    </Tap>
                  ) : null}
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </>
    );
  };

  const renderNoRoute = () => {
    const options = noRouteAlternatives.length
      ? noRouteAlternatives.map(a => ({
          key: `nra-${a.suggestedStop.id}-${a.type}`,
          type: a.type as 'nearby_origin' | 'nearby_destination',
          name: a.suggestedStop.shortName,
          meta: `${a.distanceFormatted} · ~${a.walkingMins} min walk`,
          detail: a.isToday
            ? `BRT ${a.routeNumber} at ${a.departureTime} (in ${a.minutesUntilDeparture} min) · ₹${a.fare}`
            : `First bus tomorrow ${a.departureTime} · ₹${a.fare}`,
        }))
      : nearbyServiceStations.map(n => ({
          key: `nss-${n.stop.id}-${n.actionType}`,
          type: n.actionType,
          name: n.stop.shortName,
          meta: `${n.distanceFormatted} · ~${n.walkingMins} min walk`,
          detail: n.routeSummary,
        }));
    return (
      <>
        <Image source={ART.bus} style={s.emptyArt} accessibilityIgnoresInvertColors />
        <EmptyState
          title="No bus between these stops"
          body={`There's no direct or connecting bus from ${shortNameOf(fromStation)} to ${shortNameOf(toStation)}.`}
        />
        {options.length > 0 ? (
          <>
            <SectionHeader title="Try a stop nearby" />
            <Card>
              {options.map((o, idx) => (
                <View key={o.key} style={[s.listRow, idx < options.length - 1 && s.listRowDivider]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.listTitle} numberOfLines={1}>
                      {o.name}
                    </Text>
                    <Text style={s.listMeta}>{o.meta}</Text>
                    <Text style={s.listMeta}>{o.detail}</Text>
                  </View>
                  <Tap style={s.smallBtn} onPress={() => switchStop(o.type, o.name)} accessibilityLabel={`Use ${o.name}`}>
                    <Text style={s.smallBtnText}>{o.type === 'nearby_origin' || o.type === 'board' ? 'Board here' : 'Get off here'}</Text>
                  </Tap>
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </>
    );
  };

  const renderPlanner = () => (
    <>
      <View style={[s.bleed, s.banner]}>
        <Image source={BANNER_ART} style={s.bannerArt} resizeMode="cover" accessibilityLabel="Nava Raipur BRTS corridor" />
        <Gradient from={color.primaryDeep} to={color.primaryDeep} fromOpacity={0.92} toOpacity={0} style={s.bannerFade} />
        <View style={s.topBar}>
          <View style={s.row}>
            <View style={s.brandMark}>
              <Bus size={16} color={color.primary} strokeWidth={2.6} />
            </View>
            <Text style={s.brandText}>Raipur BRTS</Text>
          </View>
          <IconButton
            style={s.bannerIcon}
            icon={<Info size={20} color={color.textOnPrimary} strokeWidth={2.2} />}
            onPress={handleOpenAbout}
            label="About and support"
          />
        </View>
        <Text style={s.bannerTitle} accessibilityRole="header">
          Where to?
        </Text>
        <Text style={s.bannerSub}>Bus times for Nava Raipur & Raipur BRTS</Text>
      </View>

      <Card style={[s.searchCard, s.searchLift]}>
        <View style={s.rails}>
          <View style={s.railOrigin} />
          <View style={s.railLine} />
          <View style={s.railDest} />
        </View>
        <View style={{ flex: 1 }}>
          {renderStationField('from')}
          <View style={s.hairline} />
          {renderStationField('to')}
        </View>
        <IconButton
          style={s.swapBtn}
          onPress={swapStations}
          label="Swap from and to"
          icon={
            <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
              <ArrowUpDown size={18} color={color.text} strokeWidth={2.2} />
            </Animated.View>
          }
        />
      </Card>

      {activeTripAlert && !journey ? (
        <View style={{ marginTop: space.lg }}>
          <ActiveTripCard
            alert={activeTripAlert}
            containerStyle={{ marginHorizontal: 0, marginTop: 0, marginBottom: 0 }}
            onOpenSettings={() => setSmartAlertModalVisible(true)}
            onDismiss={() => setCancelConfirmVisible(true)}
          />
        </View>
      ) : null}

      <View style={{ marginTop: space.lg }}>
        {!fromStation || !toStation ? renderPlannerHome() : journey ? renderResults(journey) : renderNoRoute()}
      </View>
    </>
  );

  /* ------------------------------------------------------------------ */
  /*  ON BOARD                                                           */
  /* ------------------------------------------------------------------ */
  const renderOnboard = () => {
    const j = journey;
    const header = (
      <View style={s.topBar}>
        <Tap style={s.backBtn} onPress={() => setPlanningMode('next')} accessibilityLabel="Back to trip planner">
          <ArrowLeft size={20} color={color.text} strokeWidth={2.2} />
          <Text style={s.backText}>Trip</Text>
        </Tap>
        {j ? (
          <Tap style={s.textBtn} onPress={() => setDeparturesExpanded(true)} accessibilityLabel="Change bus">
            <Text style={s.linkText}>Change bus</Text>
          </Tap>
        ) : null}
      </View>
    );

    if (!j) {
      return (
        <>
          {header}
          <EmptyState
            icon={<Bus size={24} color={color.textSecondary} strokeWidth={2.2} />}
            title="Pick your stops first"
            body="Choose where you boarded and where you're getting off to follow the bus stop by stop."
            action={<Button label="Plan a trip" onPress={() => setPlanningMode('next')} style={{ marginTop: space.sm, alignSelf: 'stretch' }} />}
          />
        </>
      );
    }

    const route = routeLabel(j.trip.route, j.trip.routeNumber);
    const rc = routeColor(route);
    const total = Math.max(1, j.intermediateStops.length);
    const progress = Math.min(100, Math.max(6, Math.round(((total - onboardStopsLeftCount) / total) * 100)));
    const minsLeft = isBeforeDeparture ? j.durationMins : isJourneyCompleted ? 0 : Math.max(1, j.arrivalMins - currentTimeMins);
    const label = heroNextStopLabel.charAt(0) + heroNextStopLabel.slice(1).toLowerCase();

    return (
      <>
        {header}
        <Text style={s.pageTitle} accessibilityRole="header">
          On board
        </Text>

        <Animated.View style={[s.cardBase, s.hero, { transform: [{ scale: cardScaleAnim }] }]}>
          <View style={s.heroTop}>
            <View style={s.row}>
              <RouteBadge route={route} tripId={j.trip.id} />
              <Text style={s.heroService} numberOfLines={1}>
                to {j.toStop.shortName}
              </Text>
            </View>
            <View style={s.scheduledPill}>
              <Clock size={12} color={color.textSecondary} strokeWidth={2.4} />
              <Text style={s.scheduledText}>Scheduled</Text>
            </View>
          </View>
          <Text style={s.heroLabel}>{label}</Text>
          <Text style={s.onboardStop} numberOfLines={2}>
            {heroStationName}
          </Text>
          <Text style={s.onboardEta}>{heroEtaBadgeText.replace(/^●\s*/, '')}</Text>

          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${progress}%`, backgroundColor: rc }]} />
          </View>
          <View style={s.heroFooterPlain}>
            <Text style={s.heroMeta}>
              {onboardStopsLeftCount} {onboardStopsLeftCount === 1 ? 'stop' : 'stops'} left
            </Text>
            <Text style={s.heroMeta}>Arrive {j.toTime}</Text>
          </View>
        </Animated.View>

        {quickDeparturesList.length > 1 ? (
          <>
            <SectionHeader
              title="Which bus are you on?"
              actionLabel={selectedTripId ? 'Reset' : undefined}
              onAction={
                selectedTripId
                  ? () => {
                      setSelectedTripId(null);
                      triggerCardBounce();
                    }
                  : undefined
              }
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
              {quickDeparturesList.map(dep => (
                <Chip
                  key={`quick_${dep.tripId}_${dep.departureTime}`}
                  label={dep.departureTime}
                  selected={j.trip.id === dep.tripId}
                  onPress={() => {
                    setSelectedTripId(j.trip.id === dep.tripId && selectedTripId ? null : dep.tripId);
                    triggerCardBounce();
                  }}
                />
              ))}
              <Chip label="All times" onPress={() => setDeparturesExpanded(true)} />
            </ScrollView>
          </>
        ) : null}

        <View style={[s.actionsRow, { marginTop: space.lg }]}>
          <Card style={s.metric}>
            <Text style={s.metricLabel}>Time left</Text>
            <Text style={s.metricValue}>
              {minsLeft}
              <Text style={s.metricUnit}> min</Text>
            </Text>
            <Text style={s.listMeta} numberOfLines={1}>
              to {j.toStop.shortName}
            </Text>
          </Card>
          <Card style={s.metric}>
            <Text style={s.metricLabel}>Fare</Text>
            <Text style={s.metricValue}>₹{j.fare}</Text>
            <Text style={s.listMeta} numberOfLines={1}>
              {j.trip.serviceDay === 'weekend' ? 'Weekend service' : j.trip.serviceName || 'AC Express'}
            </Text>
          </Card>
        </View>

        <View style={{ marginTop: space.md }}>
          {activeTripAlert ? (
            <ActiveTripCard
              alert={activeTripAlert}
              containerStyle={{ marginHorizontal: 0, marginTop: 0, marginBottom: 0 }}
              onOpenSettings={() => setSmartAlertModalVisible(true)}
              onDismiss={() => setCancelConfirmVisible(true)}
            />
          ) : (
            <Button
              variant="secondary"
              label="Wake me before my stop"
              icon={<Bell size={18} color={color.text} strokeWidth={2.2} />}
              onPress={() => setSmartAlertModalVisible(true)}
            />
          )}
        </View>

        <SectionHeader
          title="Stops"
          actionLabel={!isLiveClock ? 'Back to now' : 'Route details'}
          onAction={
            !isLiveClock
              ? () => {
                  setIsLiveClock(true);
                  setCurrentTimeMins(getCurrentMinutesOfDay());
                }
              : () => setRouteDetailsModalVisible(true)
          }
        />
        {!isLiveClock ? <Text style={[s.listMeta, { marginBottom: space.sm }]}>Previewing a stop. Times shown as if you were there.</Text> : null}
        <Card style={{ paddingVertical: space.sm }}>
          {displayedOnboardStops.map(({ stop: st, originalIndex: i }, local) => {
            const isCurrent = i === activeCurrentStopIdx;
            const isPassed = i < activeCurrentStopIdx;
            const isLast = i === j.intermediateStops.length - 1;
            const minsDiff = Math.max(0, st.mins - currentTimeMins);
            const status = isBeforeDeparture && i === 0
              ? `Board ${st.time}`
              : isJourneyCompleted && isLast
                ? 'Arrived'
                : isCurrent
                  ? minsDiff <= 1
                    ? 'Arriving now'
                    : `in ${minsDiff} min`
                  : isPassed
                    ? ''
                    : st.time;
            return (
              <Tap
                key={`${st.name}_${i}`}
                style={[s.stopRow, isCurrent && s.stopRowCurrent]}
                onPress={() => {
                  setCurrentTimeMins(st.mins);
                  setIsLiveClock(false);
                }}
                accessibilityLabel={`${st.name}${status ? `, ${status}` : ', passed'}`}
              >
                <View style={s.stopRail}>
                  {local > 0 ? <View style={[s.stopLineTop, { backgroundColor: isPassed || isCurrent ? color.borderStrong : rc }]} /> : null}
                  {local < displayedOnboardStops.length - 1 ? (
                    <View style={[s.stopLineBottom, { backgroundColor: isPassed ? color.borderStrong : rc }]} />
                  ) : null}
                  <View
                    style={[
                      s.stopDot,
                      { borderColor: isPassed ? color.borderStrong : rc },
                      isCurrent && [s.stopDotCurrent, { backgroundColor: rc }],
                      isLast && !isCurrent && { backgroundColor: rc },
                    ]}
                  />
                </View>
                <Text
                  style={[s.stopName, isPassed && s.stopNamePassed, (isCurrent || isLast) && s.stopNameStrong]}
                  numberOfLines={1}
                >
                  {st.name}
                </Text>
                {status ? <Text style={[s.stopTime, isCurrent && { color: rc }]}>{status}</Text> : null}
              </Tap>
            );
          })}
        </Card>
      </>
    );
  };

  /* ------------------------------------------------------------------ */
  /*  SHEETS                                                             */
  /* ------------------------------------------------------------------ */
  const renderSheetHeader = (title: string, subtitle: string | undefined, onClose: () => void) => (
    <>
      <View style={s.sheetHandle} />
      <View style={s.sheetHeader}>
        <View style={{ flex: 1 }}>
          <Text style={s.sheetTitle}>{title}</Text>
          {subtitle ? (
            <Text style={s.listMeta} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <IconButton icon={<X size={20} color={color.textSecondary} strokeWidth={2.2} />} onPress={onClose} label="Close" />
      </View>
    </>
  );

  const renderSearchBar = (value: string, onChange: (t: string) => void, placeholder: string, onBack: () => void, autoFocus: boolean) => (
    <View style={[s.searchHeader, { paddingTop: Math.max(insets.top, space.md) }]}>
      <IconButton icon={<ArrowLeft size={20} color={color.text} strokeWidth={2.2} />} onPress={onBack} label="Back" />
      <View style={[s.searchBox, isSearchFocused && s.searchBoxFocused]}>
        <Search size={18} color={color.textTertiary} strokeWidth={2.2} />
        <TextInput
          style={[s.searchInput, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
          placeholder={placeholder}
          placeholderTextColor={color.textTertiary}
          value={value}
          onChangeText={onChange}
          onFocus={() => setIsSearchFocused(true)}
          onBlur={() => setIsSearchFocused(false)}
          autoFocus={autoFocus}
          accessibilityLabel={placeholder}
        />
        {value ? (
          <Tap onPress={() => onChange('')} hitSlop={10} accessibilityLabel="Clear search">
            <X size={18} color={color.textTertiary} />
          </Tap>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {planningMode === 'next' ? renderPlanner() : renderOnboard()}
      </ScrollView>

      <SmartAlertModal
        visible={smartAlertModalVisible}
        onClose={() => setSmartAlertModalVisible(false)}
        routeBadge={journey?.routeBadge || activeTripAlert?.routeBadge || ''}
        routeName={journey?.trip?.serviceName || journey?.trip?.route || activeTripAlert?.routeName}
        fromStop={journey?.fromStop?.shortName || journey?.fromStop?.name || activeTripAlert?.fromStop || ''}
        toStop={journey?.toStop?.shortName || journey?.toStop?.name || activeTripAlert?.toStop || ''}
        departureTime={journey?.fromTime || activeTripAlert?.departureTime || ''}
        arrivalTime={journey?.toTime || activeTripAlert?.arrivalTime || ''}
        currentAlert={activeTripAlert}
        onSave={handleSaveSmartAlert}
        onCancelAlert={handleCancelSmartAlert}
      />

      <CancelAlarmModal
        visible={cancelConfirmVisible}
        onClose={() => setCancelConfirmVisible(false)}
        onConfirmCancel={handleCancelSmartAlert}
        routeBadge={activeTripAlert?.routeBadge}
        fromStop={activeTripAlert?.fromStop}
        toStop={activeTripAlert?.toStop}
      />

      {/* STOP PICKER */}
      <Modal visible={modalVisible} animationType="none" transparent onRequestClose={closePicker}>
        <View style={s.overlay}>
          <Animated.View style={[s.fullSheet, { transform: [{ translateY: drawerSlideAnim }] }]}>
            {renderSearchBar(
              searchQuery,
              setSearchQuery,
              activePicker === 'from' ? 'Search boarding stop' : 'Search destination',
              closePicker,
              true
            )}
            <StopPickerList
              stops={filteredStops}
              allStops={stops}
              searching={!!searchQuery.trim()}
              query={searchQuery}
              selectedName={activePicker === 'from' ? fromStation : toStation}
              otherName={activePicker === 'from' ? toStation : fromStation}
              otherLabel={activePicker === 'from' ? 'To' : 'From'}
              onSelect={selectStation}
            />
          </Animated.View>
        </View>
      </Modal>

      {/* ALL POPULAR ROUTES */}
      <Modal visible={allPopularModalVisible} animationType="slide" transparent onRequestClose={() => setAllPopularModalVisible(false)}>
        <View style={s.overlay}>
          <View style={s.fullSheet}>
            {renderSearchBar(popularSearchQuery, setPopularSearchQuery, 'Search routes or stops', () => setAllPopularModalVisible(false), false)}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.chipRow, { paddingHorizontal: space.lg }]} style={{ flexGrow: 0 }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'secretariat', label: 'Secretariat' },
                { id: 'campus', label: 'Colleges' },
                { id: 'tourist', label: 'Tourist' },
                { id: 'hospital', label: 'Hospitals' },
                { id: 'shuttle', label: 'Feeder' },
              ].map(c => (
                <Chip key={c.id} label={c.label} selected={popularCategory === c.id} onPress={() => setPopularCategory(c.id as any)} />
              ))}
            </ScrollView>
            <Text style={s.sheetSection}>{filteredPopularRoutes.length} routes</Text>
            <FlatList
              data={filteredPopularRoutes}
              keyExtractor={item => item.id}
              contentContainerStyle={{ paddingBottom: space.xxxl }}
              renderItem={({ item }) => (
                <Tap style={s.pickRow} onPress={() => selectPopularRoute(item)} accessibilityLabel={`${item.fromDisplay} to ${item.toDisplay}`}>
                  <View style={s.listIcon}>
                    <Bus size={18} color={color.primary} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.listTitle} numberOfLines={1}>
                      {item.fromDisplay} <Text style={s.listArrow}>→</Text> {item.toDisplay}
                    </Text>
                    <Text style={s.listMeta} numberOfLines={1}>
                      {item.typicalDuration} · {item.tag}
                    </Text>
                  </View>
                  <Text style={s.listFare}>₹{getFare(item.from, item.to) || item.fare}</Text>
                </Tap>
              )}
              ListEmptyComponent={
                <View style={s.pickEmpty}>
                  <Text style={s.listTitle}>No routes match</Text>
                  <Text style={s.listMeta}>Clear the filter or search by stop name.</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* ROUTE DETAILS */}
      <Modal
        visible={routeDetailsModalVisible && !!journey}
        animationType="slide"
        transparent
        onRequestClose={() => setRouteDetailsModalVisible(false)}
      >
        <View style={s.overlayBottom}>
          <Tap style={StyleSheet.absoluteFill} pressedStyle={null} onPress={() => setRouteDetailsModalVisible(false)} accessibilityLabel="Close" />
          {journey ? (
            <View style={[s.sheet, { maxHeight: '88%' }]}>
              {renderSheetHeader('Route details', `${journey.fromStop.shortName} → ${journey.toStop.shortName}`, () =>
                setRouteDetailsModalVisible(false)
              )}
              <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: Math.max(insets.bottom, space.lg) + space.lg }}>
                <View style={s.summaryRow}>
                  <RouteBadge route={routeLabel(journey.trip.route, journey.trip.routeNumber)} tripId={journey.trip.id} />
                  <Text style={[s.heroService, { flex: 1 }]} numberOfLines={1}>
                    {journey.trip.serviceName || 'AC Express'}
                  </Text>
                  <Text style={s.depTime}>₹{journey.fare}</Text>
                </View>
                <View style={s.statsRow}>
                  {[
                    { k: 'Departs', v: journey.fromTime },
                    { k: 'Arrives', v: journey.toTime },
                    { k: 'Ride', v: `${journey.durationMins} min` },
                    { k: 'Stops', v: String(journey.intermediateStops.length) },
                  ].map(stat => (
                    <View key={stat.k} style={s.stat}>
                      <Text style={s.metricLabel}>{stat.k}</Text>
                      <Text style={s.statValue}>{stat.v}</Text>
                    </View>
                  ))}
                </View>

                {journey.isTransfer && journey.transferHub ? (
                  <Callout
                    tone="warning"
                    icon={<Info size={16} color={color.warning} strokeWidth={2.4} />}
                    title={`Change bus at ${journey.transferHub}`}
                    body={`Take ${journey.connectingTrip?.route || 'the connecting bus'} · about ${journey.transferWaitMins ?? 5} min wait.`}
                    style={{ marginTop: space.lg }}
                  />
                ) : null}

                <View style={{ marginTop: space.lg }}>
                  {journey.intermediateStops.map((st, i) => {
                    const first = i === 0;
                    const last = i === journey.intermediateStops.length - 1;
                    const rc = routeColor(journey.trip.route);
                    return (
                      <View key={`${st.name}_${i}`} style={s.stopRow}>
                        <View style={s.stopRail}>
                          {!first ? <View style={[s.stopLineTop, { backgroundColor: rc }]} /> : null}
                          {!last ? <View style={[s.stopLineBottom, { backgroundColor: rc }]} /> : null}
                          <View style={[s.stopDot, { borderColor: rc }, (first || last) && { backgroundColor: rc }]} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[s.stopName, (first || last) && s.stopNameStrong]} numberOfLines={1}>
                            {st.name}
                          </Text>
                          {first || last ? <Text style={s.listMeta}>{first ? 'Board here' : 'Get off here'}</Text> : null}
                        </View>
                        <Text style={[s.stopTime, (first || last) && { color: color.text }]}>{st.time}</Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={[s.listMeta, { marginTop: space.lg }]}>
                  Times come from the official Tatpar BRTS timetable. Buses can run a few minutes early or late.
                </Text>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* ALL DEPARTURES */}
      <Modal visible={departuresExpanded && !!journey} animationType="slide" transparent onRequestClose={() => setDeparturesExpanded(false)}>
        <View style={s.overlayBottom}>
          <Tap style={StyleSheet.absoluteFill} pressedStyle={null} onPress={() => setDeparturesExpanded(false)} accessibilityLabel="Close" />
          {journey ? (
            <View style={[s.sheet, { maxHeight: '80%', paddingBottom: Math.max(insets.bottom, space.lg) }]}>
              {renderSheetHeader(
                planningMode === 'onboard' ? 'Which bus are you on?' : 'All departures',
                `${journey.fromStop.shortName} → ${journey.toStop.shortName}`,
                () => setDeparturesExpanded(false)
              )}
              {selectedTripId ? (
                <Button
                  variant="ghost"
                  label="Back to next bus"
                  icon={<RotateCcw size={16} color={color.primary} strokeWidth={2.4} />}
                  onPress={() => {
                    setSelectedTripId(null);
                    setDeparturesExpanded(false);
                    triggerCardBounce();
                  }}
                  style={{ alignSelf: 'flex-start', marginLeft: space.sm }}
                />
              ) : null}
              <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
                {allAvailableDepartures.map((dep, idx) => {
                  const sel = journey.trip.id === dep.tripId;
                  const status = sel
                    ? 'Selected'
                    : dep.isArrived
                      ? 'Completed'
                      : dep.isInTransit
                        ? 'On the way'
                        : dep.isDeparted
                          ? 'Left'
                          : `in ${dep.diffMins} min`;
                  return (
                    <Tap
                      key={`${dep.tripId}_${dep.departureTime}`}
                      style={[s.depRow, idx < allAvailableDepartures.length - 1 && s.listRowDivider, sel && s.depRowSelected]}
                      onPress={() => {
                        setSelectedTripId(dep.tripId);
                        setDeparturesExpanded(false);
                        triggerCardBounce();
                      }}
                      accessibilityState={{ selected: sel }}
                      accessibilityLabel={`${dep.departureTime}, ${status}`}
                    >
                      <Text style={[s.depTime, (dep.isArrived || dep.isDeparted) && !sel && { color: color.textTertiary }]}>
                        {dep.departureTime}
                      </Text>
                      <RouteBadge route={dep.route} size="sm" tripId={dep.tripId} />
                      <View style={{ flex: 1 }} />
                      {sel ? <Check size={18} color={color.primary} strokeWidth={2.6} /> : null}
                      <Text
                        style={[
                          s.depStatus,
                          sel && { color: color.primary },
                          dep.isInTransit && !dep.isArrived && !sel && { color: color.success },
                        ]}
                      >
                        {status}
                      </Text>
                    </Tap>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: color.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl + space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, marginTop: space.xs },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { ...type.bodyStrong, color: color.textOnPrimary },
  pageTitle: { ...type.title, color: color.text, marginTop: space.sm, marginBottom: space.lg },
  bannerTitle: { ...type.display, fontSize: 30, lineHeight: 36, color: color.textOnPrimary, marginTop: space.xs },
  bleed: { marginHorizontal: -space.lg },
  quickRow: { flexDirection: 'row', gap: space.md, marginBottom: space.sm },
  quick: { height: 132, borderRadius: radius.md, padding: space.md, overflow: 'hidden' },
  quickTitle: { ...type.bodyStrong },
  quickBody: { ...type.caption, opacity: 0.8 },
  quickArt: { position: 'absolute', right: -10, bottom: -8, width: 78, height: 78 },
  emptyArt: { width: 120, height: 120, alignSelf: 'center', marginTop: space.lg },
  banner: {
    height: 270,
    paddingHorizontal: space.lg,
    overflow: 'hidden',
    backgroundColor: color.primaryDeep,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  bannerArt: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  bannerFade: { top: 0, bottom: 110 },
  bannerSub: { ...type.caption, color: 'rgba(255,255,255,0.9)', marginTop: 2, maxWidth: '55%' },
  bannerIcon: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 0 },
  searchLift: { marginTop: -56 },
  // popular route cards
  popRow: { paddingHorizontal: space.lg, gap: space.md },
  popCard: {
    width: 188,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    overflow: 'hidden',
    ...shadow,
  },
  popArt: { height: 100, padding: space.md, overflow: 'hidden', justifyContent: 'space-between' },
  popArtTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  popGhost: { position: 'absolute', right: -22, bottom: -26 },
  popIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  popPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  popDot: { width: 8, height: 8, borderRadius: 4 },
  popPillText: { ...type.captionStrong, color: color.text },
  popTag: { ...type.captionStrong },
  popBody: { padding: space.md, gap: 2, minHeight: 76 },
  popTitle: { ...type.bodyMedium, color: color.text },
  explore: {
    marginTop: space.xxl,
    borderRadius: radius.md,
    overflow: 'hidden',
    padding: space.lg,
    minHeight: 150,
    justifyContent: 'center',
    backgroundColor: color.primaryDeep,
  },
  exploreTitle: { ...type.heading, color: color.textOnPrimary },
  exploreBody: { ...type.caption, color: 'rgba(255,255,255,0.85)', marginTop: space.xs },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    marginTop: space.md,
    backgroundColor: color.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    minHeight: 36,
  },
  exploreBtnText: { ...type.captionStrong, color: color.primaryDeep },
  // later-bus tiles
  tileRow: { flexDirection: 'row', gap: space.md },
  tile: { flexGrow: 1, flexBasis: 0, maxWidth: '32%' },
  tileInner: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    padding: space.md,
    gap: space.xs,
    overflow: 'hidden',
    alignItems: 'flex-start',
    ...shadow,
  },
  tileNum: { fontFamily: type.display.fontFamily, fontWeight: type.display.fontWeight, fontSize: 32, lineHeight: 38 },
  tileUnit: { ...type.captionStrong, color: color.textSecondary },
  tileTime: { ...type.caption, color: color.textSecondary, marginBottom: space.xs },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44, paddingRight: space.md },
  backText: { ...type.bodyMedium, color: color.text },
  textBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.xs },
  linkText: { ...type.bodyMedium, color: color.primary },

  // search card
  searchCard: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.md },
  rails: { alignItems: 'center', marginRight: space.md, paddingVertical: space.xl },
  railOrigin: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: color.text, backgroundColor: color.surface },
  railLine: { width: 2, height: 36, backgroundColor: color.border, marginVertical: space.xs },
  railDest: { width: 12, height: 12, borderRadius: 3, backgroundColor: color.primary },
  fieldRow: { flexDirection: 'row', alignItems: 'center' },
  field: { flex: 1, minHeight: 64, justifyContent: 'center', paddingVertical: space.sm },
  fieldLabel: { ...type.caption, color: color.textTertiary },
  fieldValue: { ...type.bodyStrong, color: color.text },
  fieldPlaceholder: { color: color.textTertiary, fontFamily: type.body.fontFamily },
  fieldClear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  swapBtn: { marginLeft: space.sm, backgroundColor: color.surfaceMuted, borderWidth: 0 },

  // lists
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.md },
  listRowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  listIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: { ...type.bodyMedium, color: color.text },
  listArrow: { color: color.textTertiary },
  listMeta: { ...type.caption, color: color.textSecondary },
  listFare: { ...type.bodyMedium, color: color.text },
  smallBtn: {
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    backgroundColor: color.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: { ...type.captionStrong, color: color.primary },

  // hero
  cardBase: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    ...shadow,
  },
  cardPressed: { backgroundColor: color.surfaceMuted },
  cardPad: { padding: space.lg },
  hero: { padding: space.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  heroService: { ...type.caption, color: color.textSecondary, flexShrink: 1 },
  bandService: { ...type.caption, color: 'rgba(255,255,255,0.85)', flexShrink: 1, textAlign: 'right' },
  heroBand: { padding: space.xl, paddingBottom: space.lg, overflow: 'hidden' },
  heroRingLg: {
    position: 'absolute',
    right: -60,
    top: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 28,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  bandMain: { flexDirection: 'row', alignItems: 'flex-end', marginTop: space.lg },
  bandSide: {
    alignItems: 'flex-end',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.sm + 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    marginBottom: space.sm,
    minWidth: 96,
  },
  bandSideLabel: { ...type.caption, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  bandSideValue: { fontSize: 30, lineHeight: 34, fontFamily: type.display.fontFamily, fontWeight: type.display.fontWeight, color: '#FFFFFF' },
  bandSideUnit: { ...type.captionStrong, color: '#FFFFFF', marginLeft: 3, marginBottom: 4 },
  perf: { height: 24, justifyContent: 'center', backgroundColor: color.surface },
  perfLine: { marginHorizontal: space.lg, borderTopWidth: 2, borderStyle: 'dashed', borderColor: color.border },
  notch: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: color.bg },
  ticketBody: { paddingHorizontal: space.xl, paddingBottom: space.lg },
  journey: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  journeyEnd: { width: 96 },
  journeyMid: { flex: 1, gap: 2 },
  jTime: { ...type.heading, color: color.text },
  jStop: { ...type.caption, color: color.textSecondary },
  jDuration: { ...type.captionStrong, color: color.text, textAlign: 'center', marginTop: space.xs },
  jMeta: { ...type.caption, color: color.textTertiary, textAlign: 'center' },
  ticketFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg },
  fareBig: { ...type.heading, color: color.text },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 40,
    paddingLeft: space.md,
    paddingRight: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
  },
  detailsBtnText: { ...type.captionStrong, color: color.text },
  heroRingSm: { position: 'absolute', right: 70, bottom: -40, width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.08)' },
  heroGlyph: { position: 'absolute', right: 8, bottom: -18 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: color.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
  heroPillText: { ...type.captionStrong },
  heroGhostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  heroGhostText: { ...type.caption, color: color.textOnPrimary },
  scheduledPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
  },
  scheduledText: { ...type.caption, color: color.textSecondary },
  heroLabel: { ...type.caption, color: color.textSecondary, marginTop: space.xl },
  heroCountRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  heroCount: { ...type.display, color: color.text },
  heroUnit: { ...type.heading, color: color.text },
  bandLabel: { ...type.caption, color: 'rgba(255,255,255,0.9)' },
  bandCount: { ...type.display, fontSize: 56, lineHeight: 62, color: color.textOnPrimary },
  bandUnit: { ...type.heading, color: color.textOnPrimary },
  legRow: { flexDirection: 'row', alignItems: 'center', marginTop: space.xl, gap: space.md },
  legEnd: { flex: 1, minWidth: 0 },
  legTime: { ...type.bodyStrong, color: color.text },
  legStop: { ...type.caption, color: color.textSecondary },
  legMid: { alignItems: 'center', width: 72 },
  legLine: { height: 3, borderRadius: 2, alignSelf: 'stretch' },
  legDuration: { ...type.caption, color: color.textSecondary, marginTop: 4 },
  heroNote: { ...type.caption, color: color.textSecondary, marginTop: space.md },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
    minHeight: 44,
  },
  heroFooterPlain: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  heroMeta: { ...type.caption, color: color.textSecondary },
  noServiceTitle: { ...type.heading, color: color.text, marginTop: 2, marginBottom: space.xs },

  actionsRow: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  depTime: { ...type.bodyStrong, color: color.text },
  depRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  depRowSelected: { backgroundColor: color.primarySoft, marginHorizontal: -space.lg, paddingHorizontal: space.lg },
  depStatus: { ...type.caption, color: color.textSecondary, minWidth: 72, textAlign: 'right' },

  // transfer
  stepRow: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm },
  stepRail: { width: 4, borderRadius: 2 },
  stepTitle: { ...type.bodyMedium, color: color.text },
  transferWait: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: color.warningSoft,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    marginVertical: space.sm,
  },
  transferWaitText: { ...type.captionStrong, color: color.warning },

  // onboard
  onboardStop: { ...type.title, color: color.text, marginTop: 2 },
  onboardEta: { ...type.bodyMedium, color: color.success, marginTop: space.xs },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: color.surfaceMuted, marginTop: space.xl, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  chipRow: { gap: space.sm, paddingVertical: space.xs },
  metric: { flex: 1, padding: space.lg },
  metricLabel: { ...type.caption, color: color.textSecondary },
  metricValue: { ...type.title, color: color.text, marginVertical: 2 },
  metricUnit: { ...type.bodyMedium, color: color.textSecondary },
  stopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: space.lg, gap: space.md },
  stopRowCurrent: { backgroundColor: color.primarySoft },
  stopRail: { width: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  stopLineTop: { position: 'absolute', top: 0, bottom: '50%', width: 3 },
  stopLineBottom: { position: 'absolute', top: '50%', bottom: 0, width: 3 },
  stopDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: color.surface },
  stopDotCurrent: { width: 16, height: 16, borderRadius: 8, borderColor: color.surface, borderWidth: 3 },
  stopName: { ...type.body, color: color.text, flex: 1 },
  stopNamePassed: { color: color.textTertiary },
  stopNameStrong: { ...type.bodyMedium },
  stopTime: { ...type.caption, color: color.textSecondary },

  // sheets
  overlay: { flex: 1, backgroundColor: color.scrim },
  overlayBottom: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end' },
  fullSheet: { flex: 1, backgroundColor: color.surface },
  sheet: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.borderStrong, alignSelf: 'center', marginTop: space.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
  sheetTitle: { ...type.heading, color: color.text },
  sheetSection: { ...type.overline, color: color.textTertiary, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  searchHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.md },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderRadius: radius.sm + 2,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: space.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  searchBoxFocused: { borderColor: color.primary, backgroundColor: color.surface },
  searchInput: { flex: 1, ...type.body, color: color.text, paddingVertical: space.sm },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.sm },
  codePill: {
    ...type.captionStrong,
    color: color.textSecondary,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  pickEmpty: { padding: space.xxl, alignItems: 'center', gap: space.xs },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  statsRow: {
    flexDirection: 'row',
    marginTop: space.lg,
    backgroundColor: color.surfaceMuted,
    borderRadius: radius.md,
    paddingVertical: space.md,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { ...type.bodyStrong, color: color.text },
});
