import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Vehicle, TripType, Booking } from '../types';
import {
  Car,
  MapPin,
  Calendar,
  Users,
  Search,
  ShieldCheck,
  Clock,
  PhoneCall,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Compass,
  Plane,
  Building,
  HeartHandshake,
  CreditCard,
  MessageCircle,
  Database,
  Award,
  Navigation,
  FileCheck,
  X,
  Menu,
  Lock,
  Check,
  RotateCcw,
  Star,
  Phone,
  Info,
  Luggage,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Briefcase,
  GraduationCap,
  Bell,
  Smartphone,
  ExternalLink,
  Shield,
  Zap,
  Home,
  Mail
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { LocationSuggestionField } from './LocationSuggestionField';
import { FareQuote, getFareQuotes, LOCAL_PACKAGE_OPTIONS, SAVAARI_LOCAL_TARIFFS, OFFICIAL_FLEET_IDS } from '../services/fareQuotes';
import { calculateRouteSync, isAirportLocation, isOutstationDestination } from '../services/distanceService';
import { payBookingWithRazorpay } from '../utils/razorpayBookingCheckout';

const API_BASE = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? `${window.location.protocol}//${window.location.hostname}:5000`
  : '');

const toLocalDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDaysToDateInput = (value: string, days: number) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toLocalDateInput(date);
};

export const CustomerWebsite: React.FC = () => {
  const {
    vehicles,
    createBooking,
    refreshData,
    openClientMailModal,
    setActiveView,
    currentUser,
    setLoginModalOpen
  } = useApp();

  // Search Parameters
  const [tripType, setTripType] = useState<TripType>('OUTSTATION');
  const [localPackageHours, setLocalPackageHours] = useState<number>(8);
  const [airportDirection, setAirportDirection] = useState<'DROP' | 'PICKUP'>('DROP');
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [journeyDate, setJourneyDate] = useState(() => toLocalDateInput(new Date()));
  const [returnDate, setReturnDate] = useState(() => addDaysToDateInput(toLocalDateInput(new Date()), 1));
  const [pickupTime, setPickupTime] = useState('07:00 AM');
  const [passengers, setPassengers] = useState<number>(4);
  const [selectedCategory, setSelectedCategory] = useState<string>('RELATED');
  const [showOtherFleetBelow, setShowOtherFleetBelow] = useState<boolean>(true);
  const [showBookingResults, setShowBookingResults] = useState<boolean>(false);

  // Savaari-Style 2-Step Checkout, Part/Full Pay, Toll/GST & Add-On State
  const [checkoutStep, setCheckoutStep] = useState<'SELECT_CAR' | 'REVIEW_BOOKING'>('SELECT_CAR');
  const [paymentMode, setPaymentMode] = useState<'PART_PAY' | 'FULL_PAY'>('PART_PAY');
  const [luggageCarrierMap, setLuggageCarrierMap] = useState<Record<string, boolean>>({});
  const [expandedInclusionCardId, setExpandedInclusionCardId] = useState<string | null>(null);
  const [showAltEmail, setShowAltEmail] = useState(false);
  const [alternateEmail, setAlternateEmail] = useState('');
  const [showGstFields, setShowGstFields] = useState(false);
  const [gstCompany, setGstCompany] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [showExclusionsAccordion, setShowExclusionsAccordion] = useState(false);
  const [showTermsAccordion, setShowTermsAccordion] = useState(false);
  const [showFareBreakup, setShowFareBreakup] = useState(true);

  // Customer Contact Fields (Always starts blank for user to enter their real details)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Location & Exact Doorstep Address
  const [liveLocationLoading, setLiveLocationLoading] = useState(false);
  const [pickupGoogleMapsUrl, setPickupGoogleMapsUrl] = useState('');
  const [exactAddress, setExactAddress] = useState('');
  const [pickupLat, setPickupLat] = useState<number | null>(null);
  const [pickupLng, setPickupLng] = useState<number | null>(null);

  // Live Tracking Modal State
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [trackingInputCode, setTrackingInputCode] = useState('');
  const [trackingResult, setTrackingResult] = useState<any | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');

  // Ola-style Intercept Switch Modal State (Book Ola/SJT Outstation Popup)
  const [switchPromptModal, setSwitchPromptModal] = useState<{
    isOpen: boolean;
    type: 'OUTSTATION' | 'AIRPORT' | 'CITY';
    detectedLocation: string;
    detectedDistanceKm?: number;
    detectedDurationText?: string;
    targetTripType: TripType;
  } | null>(null);

  // Selected Vehicle & Quotes
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [fareQuotes, setFareQuotes] = useState<Record<string, FareQuote>>({});
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [routeDistanceRange, setRouteDistanceRange] = useState<string | null>(null);
  const [routeDurationText, setRouteDurationText] = useState<string | null>(null);
  const [routeVia, setRouteVia] = useState<string | null>(null);
  const [isOutstationRoute, setIsOutstationRoute] = useState(false);
  const [quotingFare, setQuotingFare] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');

  // Booking Flow & Real-time Driver State
  const [confirmedBooking, setConfirmedBooking] = useState<any | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [driverAcceptSimulating, setDriverAcceptSimulating] = useState(false);
  const [rideEndSimulating, setRideEndSimulating] = useState(false);
  const [bookingPayLoading, setBookingPayLoading] = useState(false);
  const [bookingPayError, setBookingPayError] = useState('');
  const [paymentEmailNotice, setPaymentEmailNotice] = useState<{ sent: boolean; pay_url: string; message?: string; email?: string } | null>(null);
  const pollingRef = useRef<any>(null);

  const isLocalOrCityTrip = (t?: string) => {
    const upper = String(t || tripType || '').toUpperCase();
    return upper === 'POINT_TO_POINT' || upper === 'LOCAL';
  };

  useEffect(() => {
    if (isLocalOrCityTrip(tripType) && paymentMode !== 'FULL_PAY') {
      setPaymentMode('FULL_PAY');
    }
  }, [tripType, paymentMode]);

  // FAQ Accordion State
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // User App Launching Soon Banner State
  const [userAppPhone, setUserAppPhone] = useState('');
  const [userAppNotified, setUserAppNotified] = useState(false);

  // Contextual Quick Destinations based on Trip Type (Ola / Uber style)
  const popularCityDestinations = [
    'Indiranagar', 'Koramangala', 'Whitefield', 'Electronic City', 'HSR Layout',
    'Jayanagar', 'Hebbal', 'Yelahanka', 'Banashankari', 'Majestic'
  ];
  const popularOutstationDestinations = [
    'Rameshwaram', 'Mysore', 'Coorg', 'Ooty', 'Chikmagalur', 'Tirupati', 'Hampi', 'Wayanad', 'Mangalore'
  ];
  const popularAirportDestinations = [
    'Indiranagar', 'Whitefield', 'Electronic City', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Hebbal', 'Yelahanka'
  ];
  const popularLocalDestinations = [
    '2 hrs | 20 km', '4 hrs | 40 km', '6 hrs | 60 km', '8 hrs | 80 km', '10 hrs | 100 km', '12 hrs | 120 km'
  ];

  const currentPopularList = tripType === 'POINT_TO_POINT'
    ? popularCityDestinations
    : tripType === 'AIRPORT'
      ? popularAirportDestinations
      : tripType === 'LOCAL'
        ? popularLocalDestinations
        : popularOutstationDestinations;

  // Geolocation Handler: Captures live coordinates and constructs direct Google Maps link for driver
  const handleDetectLiveLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLiveLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPickupLat(lat);
        setPickupLng(lng);
        const mapsLink = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        setPickupGoogleMapsUrl(mapsLink);

        let locationName = `Live Location (${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E)`;
        let suggestedDoorstep = '';

        const buildExactParts = (nameVal: string, addr: Record<string, any>) => {
          const buildingPart = [addr.house_number ? `#${addr.house_number}` : '', nameVal || addr.building || addr.house_name || addr.amenity || addr.residential || ''].filter(Boolean).join(' ').trim();
          const streetPart = [addr.road || addr.street || addr.pedestrian || addr.footway || addr.path || '', addr.neighbourhood || addr.quarter || ''].filter(Boolean).join(', ').trim();
          const localityPart = addr.suburb || addr.subdistrict || addr.city_district || '';
          const cityPart = addr.city || addr.town || addr.village || addr.county || 'Bengaluru';
          const statePinPart = [addr.state || 'Karnataka', addr.postcode || ''].filter(Boolean).join(' ').trim();

          const allParts = [buildingPart, streetPart, localityPart, cityPart, statePinPart]
            .filter(Boolean)
            .filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i);
          const doorstepParts = [buildingPart, streetPart, localityPart, addr.postcode ? `PIN: ${addr.postcode}` : '']
            .filter(Boolean)
            .filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i);

          return {
            fullAddress: allParts.join(', '),
            doorstepOnly: doorstepParts.join(', ')
          };
        };

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&namedetails=1`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'SJT-Travels-Cabs/1.0' }
          });
          clearTimeout(timeoutId);
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const poiName = data.name || data.namedetails?.name || '';
            const built = buildExactParts(poiName, addr);
            if (built.fullAddress) {
              locationName = built.fullAddress;
            } else if (data.display_name) {
              locationName = String(data.display_name).split(',').slice(0, 5).map((s: string) => s.trim()).join(', ');
            }
            if (built.doorstepOnly) {
              suggestedDoorstep = built.doorstepOnly;
            }
          }
        } catch {
          try {
            const bdcRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
            if (bdcRes.ok) {
              const bdc = await bdcRes.json();
              const parts = [bdc.locality, bdc.city || 'Bengaluru', bdc.principalSubdivision || 'Karnataka', bdc.postcode].filter(Boolean);
              if (parts.length > 0) locationName = parts.join(', ');
            }
          } catch {
            locationName = `Bengaluru (GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)})`;
          }
        }

        setPickup(locationName);
        if (suggestedDoorstep) {
          setExactAddress(suggestedDoorstep);
        } else {
          setExactAddress(locationName);
        }
        setLiveLocationLoading(false);
        if (destination.trim() || tripType === 'LOCAL') {
          const destForLocal = destination.trim() || `Local Rental (${localPackageHours} hrs | ${localPackageHours * 10} km)`;
          fetchQuotes(tripType, locationName, destForLocal, passengers, localPackageHours);
        }
      },
      (err) => {
        setLiveLocationLoading(false);
        alert(`Could not fetch live location: ${err.message}. Please select your pickup area in Karnataka from the suggestion list.`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Track Booking Handler
  const handleTrackBooking = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = trackingInputCode.trim().toUpperCase();
    if (!code) {
      setTrackingError('Please enter your Booking Code (e.g. SJT-654321).');
      return;
    }
    setTrackingLoading(true);
    setTrackingError('');
    setTrackingResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/bookings/track/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No booking found with this code.');
      }
      setTrackingResult(data);
    } catch (err: any) {
      setTrackingError(err.message || 'Could not find booking.');
    } finally {
      setTrackingLoading(false);
    }
  };

  // Request ID and debounce refs to prevent race conditions from keystroke requests
  const latestQuoteRequestIdRef = useRef(0);
  const debounceTimerRef = useRef<any>(null);

  // Auto-fetch quotes for accurate pricing
  const fetchQuotes = async (
    currentTripType = tripType,
    currentPickup = pickup,
    currentDest = destination,
    currentPass = passengers,
    currentPkgHours = localPackageHours
  ) => {
    const effectiveDest = currentTripType === 'LOCAL'
      ? (currentDest.trim() || `Local Rental (${currentPkgHours} hrs | ${currentPkgHours * 10} km)`)
      : currentDest.trim();
    if (!currentPickup.trim() || (!effectiveDest && currentTripType !== 'LOCAL')) return;

    setShowBookingResults(true);
    // Instant local route sync preview
    const syncRoute = calculateRouteSync(currentPickup, effectiveDest, currentTripType);
    setRouteDistanceKm(syncRoute.distanceKm);
    setRouteDistanceRange(syncRoute.distanceRange || null);
    setRouteDurationText(syncRoute.durationText || null);
    setRouteVia(syncRoute.routeVia || null);
    setIsOutstationRoute(Boolean(syncRoute.isOutstation || syncRoute.distanceKm > 45));

    const reqId = ++latestQuoteRequestIdRef.current;
    setQuotingFare(true);
    setSearchMessage('');

    try {
      const result = await getFareQuotes({
        pickup: currentPickup,
        destination: effectiveDest,
        tripType: currentTripType,
        passengers: currentPass,
        journeyDate,
        returnDate: currentTripType === 'ROUND_TRIP' ? returnDate : undefined,
        packageHours: currentTripType === 'LOCAL' ? currentPkgHours : undefined,
        packageKm: currentTripType === 'LOCAL' ? currentPkgHours * 10 : undefined
      });

      // Ignore if a newer request was dispatched while this was in-flight
      if (reqId !== latestQuoteRequestIdRef.current) return;

      const quoteMap = Object.fromEntries(result.quotes.map(q => [String(q.vehicle_id), q]));
      setFareQuotes(quoteMap);
      setRouteDistanceKm(result.distance_km);
      setRouteDistanceRange(result.distance_range || null);
      setRouteDurationText(result.duration_text || null);
      setRouteVia(result.route_via || null);
      setIsOutstationRoute(Boolean(result.is_outstation_route || (result.distance_km && result.distance_km > 45)));

      const matchingVeh = vehicles.find(v => Number(v.seats) >= currentPass && quoteMap[String(v._id || v.id)]);
      if (matchingVeh) {
        setSelectedVehicle(matchingVeh);
      }
    } catch (err: any) {
      if (reqId === latestQuoteRequestIdRef.current) {
        setSearchMessage(err.message || 'Could not calculate route fare.');
      }
    } finally {
      if (reqId === latestQuoteRequestIdRef.current) {
        setQuotingFare(false);
      }
    }
  };

  const debouncedFetchQuotes = (
    currentTripType = tripType,
    currentPickup = pickup,
    currentDest = destination,
    currentPass = passengers,
    currentPkgHours = localPackageHours
  ) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      fetchQuotes(currentTripType, currentPickup, currentDest, currentPass, currentPkgHours);
    }, 280);
  };

  useEffect(() => {
    if (vehicles.length > 0 && !selectedVehicle) {
      const defaultVeh = vehicles.find(v => v.id === 'innova' || v.id === 'etios') || vehicles[0];
      setSelectedVehicle(defaultVeh);
    }
  }, [vehicles, selectedVehicle]);

  useEffect(() => {
    if (vehicles.length > 0 && Object.keys(fareQuotes).length === 0 && pickup.trim() && destination.trim()) {
      fetchQuotes();
    }
  }, [vehicles.length]);

  // Restore booking from email ?pay_booking=SJT-XXXX link or localStorage on mount
  useEffect(() => {
    const payBookingCode = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('pay_booking') : null;
    const targetCode = (payBookingCode || localStorage.getItem('sjt_last_booking_code') || '').trim();
    if (targetCode && !confirmedBooking) {
      fetch(`${API_BASE}/api/bookings/track/${encodeURIComponent(targetCode)}`)
        .then(res => res.json())
        .then(raw => {
          const data = raw?.booking || raw;
          if (data && data.booking_code && !data.error && data.status !== 'CANCELLED') {
            setConfirmedBooking(data);
            if (data.pickup) setPickup(data.pickup);
            if (data.destination) setDestination(data.destination);
            setShowBookingResults(true);
            if (payBookingCode) {
              setTimeout(() => document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
            }
          }
        })
        .catch(() => { });
    }
  }, []);

  const sendPaymentLinkEmail = async (bookingObj: any, trigger: 'PAYMENT_INTERRUPTED' | 'DRIVER_ACCEPTED' | 'MANUAL_RESEND', modeOverride?: 'PART_PAY' | 'FULL_PAY') => {
    if (!bookingObj?.booking_code) return null;
    try {
      const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://www.sjttravels.com';
      const isLocal = isLocalOrCityTrip(bookingObj.trip_type || bookingObj.tripType);
      const res = await fetch(`${API_BASE}/api/bookings/send-payment-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_code: bookingObj.booking_code,
          customer_email: bookingObj.customer_email || customerEmail.trim(),
          payment_mode: isLocal ? 'FULL_PAY' : (modeOverride || paymentMode),
          trigger,
          origin_url: originUrl
        })
      });
      const data = await res.json().catch(() => null);
      if (data && data.pay_url) {
        setPaymentEmailNotice({
          sent: Boolean(data.sent),
          pay_url: data.pay_url,
          email: data.email || bookingObj.customer_email || customerEmail.trim(),
          message: data.message
        });
      }
      return data;
    } catch {
      return null;
    }
  };

  // Polling confirmed booking for real-time driver acceptance
  useEffect(() => {
    if (!confirmedBooking?.booking_code) return;
    const code = confirmedBooking.booking_code;

    const checkStatus = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/bookings/track/${code}`);
        if (!res.ok) return;
        const raw = await res.json();
        const data = raw.booking || raw;
        if (
          data.assigned_driver_id !== confirmedBooking.assigned_driver_id ||
          data.status !== confirmedBooking.status ||
          data.admin_message !== confirmedBooking.admin_message ||
          Number(data.advance_paid || 0) !== Number(confirmedBooking.advance_paid || 0) ||
          data.payment_status !== confirmedBooking.payment_status
        ) {
          setConfirmedBooking(data);
          if (data.assigned_driver_id && !confirmedBooking.assigned_driver_id) {
            confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
            if (Number(data.advance_paid || 0) <= 0 && (data.customer_email || customerEmail.trim())) {
              sendPaymentLinkEmail(data, 'DRIVER_ACCEPTED');
            }
          }
        }
      } catch (e) {
        console.error('Status poll error:', e);
      }
    };

    pollingRef.current = setInterval(checkStatus, 2500);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [confirmedBooking?.booking_code, confirmedBooking?.assigned_driver_id, confirmedBooking?.admin_message, confirmedBooking?.status, confirmedBooking?.advance_paid, confirmedBooking?.payment_status]);

  // Sort all available vehicles strictly ascending by seating capacity & tier (Sedan -> MUV -> MPV -> Tempo -> Mini Bus -> Coach)
  const getVehicleSortOrder = (v: Vehicle) => {
    const seats = Number(v.seats) || 4;
    const n = `${v.name || ''} ${v.id || ''}`.toLowerCase();
    if (seats <= 4) return 10;
    if (/ertiga|muv/.test(n) || (seats === 6 && !/hycross/.test(n))) return 20;
    if (/hycross|premium mpv/.test(n)) return 26;
    if (/innova|executive mpv/.test(n) || seats === 7) return 24;
    if (seats <= 12) return 30;
    if (seats <= 17) return 40;
    if (seats <= 25) return 50;
    return 60;
  };

  const officialVehiclesPool = vehicles.filter(v =>
    OFFICIAL_FLEET_IDS.includes(String(v.id || v._id || '').toLowerCase())
  );
  const fleetPool = officialVehiclesPool.length > 0 ? officialVehiclesPool : vehicles;

  const sortedVehiclesForTrip = [...fleetPool]
    .filter(v => {
      const seats = Number(v.seats);
      const vehicleName = `${v.name} ${v.category || ''}`.toLowerCase();
      if (tripType === 'POINT_TO_POINT') {
        const isSedan = seats <= 4 || /sedan|etios|dzire/.test(vehicleName);
        const isSuv = (seats >= 5 && seats <= 7) || /ertiga|innova|suv|mpv|hycross/.test(vehicleName);
        return isSedan || isSuv;
      }
      return true;
    })
    .sort((a, b) => getVehicleSortOrder(a) - getVehicleSortOrder(b));

  const matchesFormSelection = (v: Vehicle) => {
    const seats = Number(v.seats);
    const vehicleName = `${v.name} ${v.category || ''}`.toLowerCase();
    if (tripType === 'POINT_TO_POINT') {
      const isSedan = seats <= 4 || /sedan|etios|dzire/.test(vehicleName);
      return passengers <= 4 ? isSedan : !isSedan;
    }
    if (passengers <= 4) return seats <= 4;
    if (passengers <= 6) return seats >= 5 && seats <= 6;
    if (passengers === 7) return seats === 7;
    if (passengers <= 12) return seats >= 8 && seats <= 12;
    if (passengers <= 17) return seats >= 13 && seats <= 17;
    if (passengers <= 25) return seats >= 18 && seats <= 25;
    return seats > 25;
  };

  const matchedFormVehicles = sortedVehiclesForTrip.filter(matchesFormSelection);
  const matchedVehicleIdSet = new Set(matchedFormVehicles.map(v => String(v._id || v.id)));
  const otherAvailableVehicles = sortedVehiclesForTrip.filter(v => !matchedVehicleIdSet.has(String(v._id || v.id)));

  const filteredVehicles = sortedVehiclesForTrip.filter(v => {
    const seats = Number(v.seats);
    const vehicleName = `${v.name} ${v.category || ''}`.toLowerCase();

    if (tripType === 'POINT_TO_POINT') {
      const isSedan = seats <= 4 || /sedan|etios|dzire/.test(vehicleName);
      const isSuv = (seats >= 5 && seats <= 7) || /ertiga|innova|suv|mpv|hycross/.test(vehicleName);
      if (selectedCategory === 'SEDAN') return isSedan;
      if (selectedCategory === 'SUV') return isSuv;
      if (selectedCategory === 'ALL') return isSedan || isSuv;
      return passengers <= 4 ? isSedan : isSuv;
    }

    if (selectedCategory === 'ALL') return true;
    if (selectedCategory === 'SEDAN') return seats <= 4 || /sedan|etios|dzire/.test(vehicleName);
    if (selectedCategory === 'SUV') return (seats >= 5 && seats <= 7) || /innova|ertiga|hycross|suv|mpv/.test(vehicleName);
    if (selectedCategory === 'TEMPO') return (seats >= 8 && seats <= 17) || /tempo|traveller/.test(vehicleName);
    if (selectedCategory === 'MINI_BUS') return seats >= 18 || /mini.?bus|coach|\bbus\b/.test(vehicleName);
    if (selectedCategory === 'BUS') return seats > 25 || /\bbus\b|coach/.test(vehicleName);

    return matchesFormSelection(v);
  });

  // Automatically keep selectedVehicle in sync with the filtered list
  useEffect(() => {
    if (filteredVehicles.length > 0) {
      const isStillInFiltered = selectedVehicle && filteredVehicles.some(
        v => String(v._id || v.id) === String(selectedVehicle._id || selectedVehicle.id)
      );
      if (!isStillInFiltered) {
        setSelectedVehicle(filteredVehicles[0]);
      }
    }
  }, [filteredVehicles, selectedVehicle]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim() || (tripType !== 'LOCAL' && !destination.trim())) {
      if (!pickup.trim() && tripType !== 'LOCAL' && !destination.trim()) {
        setSearchMessage('Please enter both pickup location and destination to see vehicles and fares.');
        document.getElementById('customer-pickup-location')?.focus();
      } else if (!pickup.trim()) {
        setSearchMessage('Please enter your pickup location in Karnataka.');
        document.getElementById('customer-pickup-location')?.focus();
      } else {
        setSearchMessage('Please enter your destination city or landmark.');
        document.getElementById('customer-destination-location')?.focus();
      }
      return;
    }

    const trimmedPickup = pickup.trim();
    const localDestLabel = `Local Rental (${localPackageHours} hrs | ${localPackageHours * 10} km)`;
    const trimmedDest = tripType === 'LOCAL' ? (destination.trim() || localDestLabel) : destination.trim();
    if (tripType === 'LOCAL' && !destination.trim()) {
      setDestination(localDestLabel);
    }

    // Ola-Style Intercept Modal Triggers (Matches book.olacabs.com behavior)
    if (tripType === 'POINT_TO_POINT') {
      if (isAirportLocation(trimmedDest)) {
        const route = calculateRouteSync(trimmedPickup, trimmedDest, 'AIRPORT');
        setSwitchPromptModal({
          isOpen: true,
          type: 'AIRPORT',
          targetTripType: 'AIRPORT',
          detectedLocation: trimmedDest,
          detectedDistanceKm: route.distanceKm,
          detectedDurationText: route.durationText
        });
        return;
      }

      if (isOutstationDestination(trimmedDest, trimmedPickup)) {
        const route = calculateRouteSync(trimmedPickup, trimmedDest, 'OUTSTATION');
        setSwitchPromptModal({
          isOpen: true,
          type: 'OUTSTATION',
          targetTripType: 'OUTSTATION',
          detectedLocation: trimmedDest,
          detectedDistanceKm: route.distanceKm,
          detectedDurationText: route.durationText
        });
        return;
      }
    } else if (tripType === 'AIRPORT') {
      const hasAirport = isAirportLocation(trimmedPickup) || isAirportLocation(trimmedDest);
      if (!hasAirport) {
        if (isOutstationDestination(trimmedDest, trimmedPickup)) {
          const route = calculateRouteSync(trimmedPickup, trimmedDest, 'OUTSTATION');
          setSwitchPromptModal({
            isOpen: true,
            type: 'OUTSTATION',
            targetTripType: 'OUTSTATION',
            detectedLocation: trimmedDest,
            detectedDistanceKm: route.distanceKm,
            detectedDurationText: route.durationText
          });
          return;
        } else {
          const route = calculateRouteSync(trimmedPickup, trimmedDest, 'POINT_TO_POINT');
          setSwitchPromptModal({
            isOpen: true,
            type: 'CITY',
            targetTripType: 'POINT_TO_POINT',
            detectedLocation: trimmedDest,
            detectedDistanceKm: route.distanceKm,
            detectedDurationText: route.durationText
          });
          return;
        }
      }
    } else if (tripType === 'OUTSTATION' || tripType === 'ROUND_TRIP') {
      const route = calculateRouteSync(trimmedPickup, trimmedDest, tripType);
      if (route.distanceKm <= 35 && !isOutstationDestination(trimmedDest) && !isAirportLocation(trimmedDest)) {
        setSwitchPromptModal({
          isOpen: true,
          type: 'CITY',
          targetTripType: 'POINT_TO_POINT',
          detectedLocation: trimmedDest,
          detectedDistanceKm: route.distanceKm,
          detectedDurationText: route.durationText
        });
        return;
      }
    }

    setSearchMessage('');
    setSelectedCategory('RELATED');
    setCheckoutStep('SELECT_CAR');
    setConfirmedBooking(null);
    setShowBookingResults(true);
    fetchQuotes(tripType, trimmedPickup, trimmedDest, passengers);
    document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getCleanCarTitle = (veh: Vehicle) => {
    const n = `${veh.name || ''} ${veh.id || ''}`.toLowerCase();
    const s = Number(veh.seats) || 4;
    if (/bus/.test(n) && s > 25) return '45 Seater Luxury Coach AC';
    if (/mini.?bus/.test(n) || (s >= 18 && s <= 25)) return '25 Seater Mini Bus AC';
    if ((/tempo/.test(n) && s >= 14) || s === 17) return '17 Seater Tempo Traveller AC';
    if (/tempo/.test(n) || (s >= 8 && s <= 13)) return '12 Seater Tempo Traveller AC';
    if (/hycross/.test(n)) return '6 Seater Premium MPV AC Cab';
    if (/innova/.test(n) || s === 7) return '7 Seater Executive MPV AC Cab';
    if (/ertiga|mpv/.test(n) || s === 6) return '6 Seater MUV / SUV AC Cab';
    return '4 Seater Sedan AC Cab';
  };

  const handleRequestBooking = async () => {
    if (!selectedVehicle) {
      alert('Please select a car from the list.');
      return;
    }
    if (!pickup.trim() || !destination.trim()) {
      alert('Please enter both your pickup location and destination before submitting a booking.');
      document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
      if (!pickup.trim()) {
        document.getElementById('customer-pickup-location')?.focus();
      } else {
        document.getElementById('customer-destination-location')?.focus();
      }
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      alert('Please enter your full name and mobile number.');
      return;
    }

    const vKey = String(selectedVehicle._id || selectedVehicle.id);
    const breakdown = getVehicleFareBreakdown(selectedVehicle);
    const hasCarrier = Boolean(luggageCarrierMap[vKey]);
    const carrierFee = hasCarrier ? breakdown.luggageCarrierFee : 0;
    const totalBeforeCoupon = breakdown.fare + carrierFee;
    const discountAmt = appliedCoupon ? appliedCoupon.discount : 0;
    const finalFare = Math.max(150, totalBeforeCoupon - discountAmt);

    setSubmittingBooking(true);
    setBookingPayError('');
    setPaymentEmailNotice(null);
    try {
      const cleanPick = pickup.replace(/\(📍.*?\)/g, '').replace(/📍/g, '').trim();
      const doorstepText = exactAddress.trim();
      const combinedPickup = doorstepText && !cleanPick.toLowerCase().includes(doorstepText.toLowerCase().slice(0, 12))
        ? `${doorstepText}, ${cleanPick}`
        : cleanPick;

      const mapsDir = pickupLat && pickupLng
        ? `https://www.google.com/maps/dir/?api=1&destination=${pickupLat},${pickupLng}`
        : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(combinedPickup)}`;

      const mapsPin = pickupLat && pickupLng
        ? `https://www.google.com/maps/search/?api=1&query=${pickupLat},${pickupLng}`
        : (pickupGoogleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(combinedPickup)}`);

      const isLocalOrCity = isLocalOrCityTrip(tripType);
      const effectivePaymentMode: 'PART_PAY' | 'FULL_PAY' = isLocalOrCity ? 'FULL_PAY' : paymentMode;

      const noteParts: string[] = [];
      noteParts.push(
        isLocalOrCity
          ? 'Preferred Mode: Full Pay (100%) [Unlocks After Ride Completion]'
          : `Preferred Mode: ${effectivePaymentMode === 'FULL_PAY' ? 'Full Pay (100%)' : 'Part Pay (25%)'} [Unlocks on Driver Accept]`
      );
      noteParts.push(`Toll & State Tax Incl: ₹${breakdown.tollCharges}`);
      noteParts.push(`5% GST Incl: ₹${breakdown.gstAmount}`);
      if (hasCarrier) noteParts.push(`Luggage Carrier: +₹${carrierFee}`);
      if (appliedCoupon) noteParts.push(`Coupon ${appliedCoupon.code}: -₹${appliedCoupon.discount}`);
      if (gstNumber.trim()) noteParts.push(`GSTIN: ${gstNumber.trim().toUpperCase()} (${gstCompany.trim() || 'Corporate'})`);
      if (alternateEmail.trim()) noteParts.push(`Alt Email: ${alternateEmail.trim()}`);
      if (doorstepText) noteParts.push(`🏠 Exact Doorstep Address: ${doorstepText}`);
      if (pickupLat && pickupLng) {
        noteParts.push(`📍 GPS: ${pickupLat},${pickupLng}`);
        noteParts.push(`🧭 Navigation: ${mapsDir}`);
      } else {
        noteParts.push(`📍 Driver Google Maps: ${mapsPin}`);
      }
      if (notes.trim()) noteParts.push(`📝 Notes: ${notes.trim()}`);
      const finalNotes = noteParts.join(' | ');

      const created = await createBooking({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        pickup: combinedPickup,
        destination: tripType === 'LOCAL'
          ? (destination.trim() || `Local Rental (${localPackageHours} hrs | ${localPackageHours * 10} km)`)
          : destination.trim(),
        journeyDate,
        returnDate: tripType === 'ROUND_TRIP' ? returnDate : undefined,
        journeyTime: pickupTime,
        tripType,
        vehicleId: vKey,
        vehicleName: getCleanCarTitle(selectedVehicle),
        passengers,
        quotedAmount: finalFare,
        advancePaid: 0,
        balance_amount: finalFare,
        paymentMethod: effectivePaymentMode,
        paymentMode: effectivePaymentMode,
        paymentStatus: 'PENDING',
        deferred_until_driver_accept: true,
        luggage_carrier: hasCarrier,
        coupon_code: appliedCoupon?.code || undefined,
        gst_number: gstNumber.trim() || undefined,
        gst_company: gstCompany.trim() || undefined,
        gst_charges_note: `Toll Incl: ₹${breakdown.tollCharges} | 5% GST Incl: ₹${breakdown.gstAmount}`,
        notes: finalNotes,
        exact_address: doorstepText,
        pickup_lat: pickupLat,
        pickup_lng: pickupLng
      } as any);

      setConfirmedBooking(created);
      if (created?.booking_code) {
        localStorage.setItem('sjt_last_booking_code', created.booking_code);
      }
      if (customerEmail.trim()) {
        void sendPaymentLinkEmail(created, 'PAYMENT_INTERRUPTED', effectivePaymentMode);
      }
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
    } catch (err: any) {
      alert(`Booking Error: ${err.message}`);
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handlePayConfirmedBookingWithRazorpay = async (modeOverride?: 'PART_PAY' | 'FULL_PAY') => {
    if (!confirmedBooking) return;
    if (!confirmedBooking.assigned_driver_id) {
      setBookingPayError('Please wait until a SJT Captain accepts your booking before making online payment.');
      return;
    }
    const confirmedIsLocalOrCity = isLocalOrCityTrip(confirmedBooking.trip_type || confirmedBooking.tripType);
    const isRideCompleted = String(confirmedBooking.status || '').toUpperCase() === 'COMPLETED';
    if (confirmedIsLocalOrCity && !isRideCompleted) {
      setBookingPayError('For City Ride & Local rentals, online Full Payment unlocks right after your SJT Captain ends the ride.');
      return;
    }
    const quoted = Number(confirmedBooking.quoted_amount || confirmedBooking.quotedAmount || 0);
    const alreadyPaid = Number(confirmedBooking.advance_paid ?? confirmedBooking.advancePaid ?? 0);
    const remaining = Math.max(0, quoted - alreadyPaid);
    if (remaining <= 0) return;

    const chosenMode = confirmedIsLocalOrCity
      ? 'FULL_PAY'
      : (modeOverride || (String(confirmedBooking.payment_method || paymentMode).toUpperCase() === 'FULL_PAY' ? 'FULL_PAY' : 'PART_PAY'));
    const payableRupees = chosenMode === 'FULL_PAY'
      ? remaining
      : Math.min(remaining, Math.max(100, Math.round(quoted * 0.25)));

    setBookingPayLoading(true);
    setBookingPayError('');
    try {
      const result = await payBookingWithRazorpay({
        bookingCode: confirmedBooking.booking_code || confirmedBooking.id,
        bookingId: confirmedBooking.id,
        customerName: confirmedBooking.customer_name || customerName.trim(),
        customerPhone: confirmedBooking.customer_phone || customerPhone.trim(),
        customerEmail: confirmedBooking.customer_email || customerEmail.trim(),
        pickup: confirmedBooking.pickup || pickup,
        destination: confirmedBooking.destination || destination,
        paymentMode: chosenMode,
        payableRupees
      });

      if (result.booking) {
        setConfirmedBooking(result.booking);
      } else {
        setConfirmedBooking((prev: any) =>
          prev
            ? {
                ...prev,
                advance_paid: alreadyPaid + payableRupees,
                balance_amount: Math.max(0, quoted - (alreadyPaid + payableRupees)),
                payment_method: chosenMode,
                payment_status: alreadyPaid + payableRupees >= quoted ? 'PAID' : 'PARTIAL'
              }
            : prev
        );
      }
      setPaymentEmailNotice(null);
      if (refreshData) await refreshData(true);
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    } catch (err: any) {
      const msg = err?.message || 'Razorpay payment could not be completed.';
      setBookingPayError(msg);
      if (err?.cancelled) {
        void sendPaymentLinkEmail(confirmedBooking, 'PAYMENT_INTERRUPTED', chosenMode);
      }
    } finally {
      setBookingPayLoading(false);
    }
  };

  const handleSimulateDriverAccept = async () => {
    if (!confirmedBooking?.booking_code) return;
    setDriverAcceptSimulating(true);
    try {
      const res = await fetch(`${API_BASE}/api/bookings/simulate-driver-accept/${confirmedBooking.booking_code}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.booking) {
        setConfirmedBooking(data.booking);
        if (refreshData) await refreshData(true);
        confetti({ particleCount: 90, spread: 90, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setDriverAcceptSimulating(false);
    }
  };

  const handleSimulateEndRide = async () => {
    if (!confirmedBooking?.booking_code) return;
    setRideEndSimulating(true);
    try {
      const res = await fetch(`${API_BASE}/api/bookings/${encodeURIComponent(confirmedBooking.booking_code)}/complete-trip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          end_odometer: 14580,
          amount_collected: 0,
          payment_method: 'RAZORPAY'
        })
      });
      const data = await res.json();
      if (res.ok && data.booking) {
        setConfirmedBooking(data.booking);
        if (refreshData) await refreshData(true);
        confetti({ particleCount: 90, spread: 90, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setRideEndSimulating(false);
    }
  };

  const getTripTypeLabel = () => {
    switch (tripType) {
      case 'POINT_TO_POINT': return 'City Ride';
      case 'LOCAL': return `Local • ${localPackageHours} hrs / ${localPackageHours * 10} km Rental`;
      case 'AIRPORT': return 'Airport Transfer';
      case 'ROUND_TRIP': return 'Round Trip';
      case 'OUTSTATION': return 'Outstation • One Way';
      default: return 'City Ride';
    }
  };

  const getVehicleFareBreakdown = (veh: Vehicle) => {
    const quote = fareQuotes[String(veh._id || veh.id)];
    const seats = Number(veh.seats) || 4;
    const isSedan = seats <= 4 || /sedan|etios|dzire/i.test(veh.name);
    const isErtiga = /ertiga|muv/i.test(veh.name) || (seats === 6 && !/hycross/i.test(`${veh.name} ${veh.id || ''}`));
    const isHycross = /hycross|premium mpv/i.test(`${veh.name} ${veh.id || ''}`);
    const isInnova = /innova|executive mpv/i.test(veh.name) || seats === 7;
    const isTempo12 = (/tempo/i.test(veh.name) && seats <= 13) || (seats >= 8 && seats <= 13);
    const isTempo17 = (/tempo/i.test(veh.name) && seats >= 14 && seats <= 17) || (seats >= 14 && seats <= 17);
    const isMiniBus = /mini.?bus/i.test(veh.name) || (seats >= 18 && seats <= 25);
    const isBus = seats > 25 || (/\bbus\b|coach/i.test(veh.name) && !isMiniBus);

    const cityPerKmRate = isSedan ? 22 : isErtiga ? 28 : isHycross ? 38 : isInnova ? 34 : isTempo12 ? 45 : isTempo17 ? 52 : isMiniBus ? 65 : 85;
    const outstationPerKmRate = isSedan ? 12 : isErtiga ? 15 : isHycross ? 22 : isInnova ? 18 : isTempo12 ? 24 : isTempo17 ? 28 : isMiniBus ? 34 : 42;
    const postLimitKmRate = isSedan ? 18 : isErtiga ? 21 : isInnova ? 22 : isHycross ? 22 : isTempo12 ? 24 : isTempo17 ? 28 : isMiniBus ? 34 : 42;
    const defaultBata = isSedan ? 400 : isErtiga ? 450 : isHycross ? 550 : isInnova ? 500 : isTempo12 ? 600 : isTempo17 ? 700 : isMiniBus ? 800 : 1000;
    const defaultDiscountPct = isSedan ? 9 : isErtiga ? 23 : (isInnova || isHycross) ? 32 : (isTempo12 || isTempo17) ? 18 : 15;
    const defaultCarrierFee = isSedan ? 149 : isErtiga ? 199 : (isInnova || isHycross) ? 249 : (isTempo12 || isTempo17) ? 299 : 499;
    const isIntercity = Boolean(isOutstationRoute || quote?.is_outstation_route || (routeDistanceKm && routeDistanceKm > 45));
    const dist = routeDistanceKm || 145;

    let baseFare = quote?.base_fare;
    let runningFare = quote?.running_fare;
    let driverAllowance = quote?.driver_allowance ?? (isIntercity || tripType === 'OUTSTATION' || tripType === 'ROUND_TRIP' ? defaultBata : 0);
    let billableKm = quote?.billable_km || (tripType === 'LOCAL' ? localPackageHours * 10 : tripType === 'AIRPORT' ? Math.max(40, dist) : dist);
    let tollCharges = quote?.toll_charges;

    if (baseFare === undefined) {
      if (tripType === 'POINT_TO_POINT') {
        if (isIntercity) {
          runningFare = Math.round(dist * outstationPerKmRate);
          driverAllowance = defaultBata;
          baseFare = runningFare + driverAllowance;
        } else {
          const cityMinFare = isSedan ? 399 : isErtiga ? 549 : isInnova ? 749 : isHycross ? 899 : isTempo12 ? 1499 : isTempo17 ? 1899 : isMiniBus ? 2999 : 4499;
          const extraKm = Math.max(0, dist - 6);
          runningFare = Math.round(cityMinFare + extraKm * cityPerKmRate);
          driverAllowance = 0;
          baseFare = runningFare;
        }
      } else if (tripType === 'LOCAL') {
        const localKey = isSedan ? 'etios' : isErtiga ? 'ertiga' : isHycross ? 'hycross' : isInnova ? 'innova' : isTempo12 ? 'tempo' : isTempo17 ? 'tempo17' : isMiniBus ? 'minibus' : 'bus';
        baseFare = (SAVAARI_LOCAL_TARIFFS[localKey] && SAVAARI_LOCAL_TARIFFS[localKey][localPackageHours]) || SAVAARI_LOCAL_TARIFFS.etios[localPackageHours] || 2464;
        runningFare = baseFare;
        driverAllowance = 0;
        billableKm = localPackageHours * 10;
      } else if (tripType === 'AIRPORT') {
        baseFare = isSedan ? 1399 : isErtiga ? 1799 : isHycross ? 2999 : isInnova ? 2399 : isTempo12 ? 3500 : isTempo17 ? 4500 : isMiniBus ? 6500 : 9500;
        runningFare = baseFare;
        driverAllowance = 0;
        billableKm = Math.max(40, dist);
      } else if (tripType === 'ROUND_TRIP') {
        const days = 2;
        billableKm = Math.max(dist * 2, (isSedan || isErtiga ? 250 : isBus ? 400 : 300) * days);
        const rtRate = isSedan ? 13.5 : isErtiga ? 16.5 : isInnova ? 19.5 : isHycross ? 22.5 : isTempo12 ? 24 : isTempo17 ? 28 : isMiniBus ? 34 : 42;
        runningFare = Math.round(billableKm * rtRate);
        driverAllowance = defaultBata * days;
        baseFare = runningFare + driverAllowance;
      } else {
        // Outstation One-Way (Savaari calibrated)
        billableKm = Math.max(60, Math.round(dist));
        const oneWayRate = isSedan ? 13.35 : isErtiga ? 19.193 : isHycross ? 25.793 : isInnova ? 25.51 : isTempo12 ? 28 : isTempo17 ? 32 : isMiniBus ? 38 : 45;
        const minBase = isSedan ? 1850 : isErtiga ? 2550 : isHycross ? 3450 : isInnova ? 3300 : isTempo12 ? 4200 : isTempo17 ? 5200 : isMiniBus ? 6800 : 8500;
        baseFare = Math.max(minBase, Math.round(billableKm * oneWayRate));
        driverAllowance = defaultBata;
        runningFare = Math.max(0, baseFare - driverAllowance);
      }
    }

    if (runningFare === undefined) {
      runningFare = Math.max(0, baseFare - driverAllowance);
    }

    if (tollCharges === undefined) {
      if (tripType === 'OUTSTATION' || (tripType === 'POINT_TO_POINT' && isIntercity)) {
        const perKmToll = isErtiga ? 3.13 : (isInnova || isHycross) ? 2.662 : 2.64;
        tollCharges = Math.max(180, Math.round(billableKm * perKmToll));
      } else if (tripType === 'ROUND_TRIP') {
        tollCharges = Math.max(250, Math.round(dist * 2.2));
      } else if (tripType === 'AIRPORT') {
        tollCharges = isSedan ? 120 : isErtiga ? 125 : 135;
      } else if (tripType === 'LOCAL') {
        tollCharges = 0;
      } else {
        tollCharges = 0;
      }
    }

    const gstAmount = quote?.gst_amount ?? Math.round(baseFare * 0.05);
    const chargesAndTaxes = quote?.charges_and_taxes ?? (tollCharges + gstAmount);
    const fare = quote?.fare ?? (baseFare + chargesAndTaxes);
    const discountPercent = quote?.discount_percent ?? defaultDiscountPct;
    const mrpFare = quote?.mrp_fare ?? Math.round(baseFare / (1 - discountPercent / 100));
    const luggageCarrierFee = quote?.luggage_carrier_fee ?? defaultCarrierFee;
    const extraKmRate = quote?.extra_km_rate || postLimitKmRate;
    const extraHrRate = quote?.extra_hour_rate || (seats <= 4 ? 200 : seats <= 7 ? 250 : 400);
    const minKmText = tripType === 'OUTSTATION'
      ? `${billableKm} kms included`
      : tripType === 'ROUND_TRIP'
        ? `${billableKm} kms included`
        : tripType === 'POINT_TO_POINT'
          ? 'Per-KM Drop'
          : tripType === 'LOCAL'
            ? `${localPackageHours} hrs / ${localPackageHours * 10} km`
            : `${billableKm} kms included`;

    return {
      fare,
      baseFare,
      runningFare,
      driverAllowance,
      tollCharges,
      gstAmount,
      chargesAndTaxes,
      discountPercent,
      mrpFare,
      luggageCarrierFee,
      partPayAmount: Math.round(fare * 0.25),
      billableKm,
      isIntercity,
      extraKmRate,
      extraHrRate,
      minKmText,
      cityPerKmRate,
      rateNote: quote?.rate_note || `${billableKm} kms included • Post limit: ₹${extraKmRate}/km • Toll & 5% GST included`
    };
  };

  const selectedBreakdown = selectedVehicle ? getVehicleFareBreakdown(selectedVehicle) : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-sans w-full max-w-full overflow-x-hidden">


      {/* ======================================================== */}
      {/* 1. SINGLE CLEAN LUXURY HEADER (UNIFIED & UNCLUTTERED) */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-sm transition-all w-full max-w-full overflow-hidden">
        {/* Main Single-Line Navbar */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-20 gap-2 sm:gap-4">
            {/* Brand Logo & Slogan */}
            <a href="#booking-form" className="flex items-center gap-2 sm:gap-3 group shrink-0">
              <div className="h-9 w-9 sm:h-11 sm:w-11 bg-white rounded-2xl shadow-md p-1 border border-slate-100 flex items-center justify-center transition-transform group-hover:scale-105 shrink-0">
                <img src="/sjt_logo.png" alt="SJT Logo" decoding="async" className="h-full w-full object-contain" />
              </div>
              <div>
                <div className="text-base sm:text-2xl font-black tracking-tight text-[#071B49] leading-none whitespace-nowrap">
                  SJT <span className="text-[#ED1735]">CABS</span>
                </div>
                <span className="hidden sm:block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mt-0.5 whitespace-nowrap">
                  Karnataka Commercial Fleet
                </span>
              </div>
            </a>

            {/* Nav Menu Links (Desktop) */}
            <nav className="hidden xl:flex items-center gap-4 2xl:gap-5 text-xs font-bold text-slate-700 whitespace-nowrap">
              <a href="#booking-form" className="text-[#ED1735] hover:text-[#ED1735] transition-colors whitespace-nowrap">Home</a>
              <button
                type="button"
                onClick={() => { setTripType('POINT_TO_POINT'); if (pickup.trim() && destination.trim()) fetchQuotes('POINT_TO_POINT'); }}
                className={`transition-colors cursor-pointer font-black whitespace-nowrap ${tripType === 'POINT_TO_POINT' ? 'text-[#ED1735]' : 'hover:text-[#ED1735] text-blue-600'}`}
              >
                City Ride
              </button>
              <button
                type="button"
                onClick={() => { setTripType('LOCAL'); if (pickup.trim() && destination.trim()) fetchQuotes('LOCAL'); }}
                className={`transition-colors cursor-pointer whitespace-nowrap ${tripType === 'LOCAL' ? 'text-[#ED1735]' : 'hover:text-[#ED1735]'}`}
              >
                Local (8hr/80km)
              </button>
              <button
                type="button"
                onClick={() => { setTripType('AIRPORT'); if (pickup.trim() && destination.trim()) fetchQuotes('AIRPORT'); }}
                className={`transition-colors cursor-pointer whitespace-nowrap ${tripType === 'AIRPORT' ? 'text-[#ED1735]' : 'hover:text-[#ED1735]'}`}
              >
                Airport Transfers
              </button>
              <button
                type="button"
                onClick={() => { setTripType('OUTSTATION'); if (pickup.trim() && destination.trim()) fetchQuotes('OUTSTATION'); }}
                className={`transition-colors cursor-pointer whitespace-nowrap ${tripType === 'OUTSTATION' ? 'text-[#ED1735]' : 'hover:text-[#ED1735]'}`}
              >
                Outstation
              </button>
              <button
                type="button"
                onClick={() => { setTripType('ROUND_TRIP'); if (pickup.trim() && destination.trim()) fetchQuotes('ROUND_TRIP'); }}
                className={`transition-colors cursor-pointer whitespace-nowrap ${tripType === 'ROUND_TRIP' ? 'text-[#ED1735]' : 'hover:text-[#ED1735]'}`}
              >
                Round Trip
              </button>
              <a href="#fleet-section" className="hover:text-[#ED1735] transition-colors whitespace-nowrap">Fleet Matrix</a>
              <button type="button" onClick={() => setTrackingModalOpen(true)} className="flex items-center gap-1 text-blue-600 hover:text-blue-800 transition-colors cursor-pointer font-extrabold whitespace-nowrap">
                <Navigation className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Track Ride
              </button>
            </nav>

            {/* Actions: Dispatch Hotline (Single-Line Button) & Book a Cab CTA */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Single Button Type Central Dispatch Hotline (Never Wraps) */}
              <a
                href="tel:+919900975920"
                className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-black text-slate-800 bg-slate-100 hover:bg-slate-200 px-2 sm:px-4 py-1.5 sm:py-2.5 rounded-xl border border-slate-200 shadow-xs transition-all font-mono whitespace-nowrap shrink-0 cursor-pointer"
                title="Call 24x7 SJT Dispatch Hotline: +91 99009 75920"
              >
                <PhoneCall className="w-3.5 h-3.5 text-[#ED1735] shrink-0" />
                <span className="whitespace-nowrap font-black tracking-tight">+91 99009 75920</span>
              </a>

              {/* Book a Cab CTA */}
              <a
                href="#booking-form"
                className="hidden md:inline-flex bg-[#ED1735] hover:bg-[#c91029] text-white px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl font-black text-xs shadow-md shadow-red-500/25 active:scale-95 transition-all whitespace-nowrap cursor-pointer items-center gap-1.5 shrink-0"
              >
                <span>Book a Cab</span>
              </a>

              {/* Mobile Hamburger Menu Toggle (for < xl screens) */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="xl:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer shrink-0"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5 text-slate-800" /> : <Menu className="w-5 h-5 text-slate-800" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer (when hamburger clicked) */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2.5 shadow-xl animate-fade-in">
            <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-700">
              <a
                href="#booking-form"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-[#ED1735] flex items-center gap-1.5"
              >
                🏠 Home
              </a>
              <button
                type="button"
                onClick={() => { setTripType('POINT_TO_POINT'); setMobileMenuOpen(false); if (pickup.trim() && destination.trim()) fetchQuotes('POINT_TO_POINT'); }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-left font-black text-blue-600 flex items-center gap-1.5 cursor-pointer"
              >
                ⚡ City Ride
              </button>
              <button
                type="button"
                onClick={() => { setTripType('LOCAL'); setMobileMenuOpen(false); if (pickup.trim() && destination.trim()) fetchQuotes('LOCAL'); }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
              >
                ⏱️ Local (8hr/80km)
              </button>
              <button
                type="button"
                onClick={() => { setTripType('AIRPORT'); setMobileMenuOpen(false); if (pickup.trim() && destination.trim()) fetchQuotes('AIRPORT'); }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
              >
                ✈️ Airport Transfers
              </button>
              <button
                type="button"
                onClick={() => { setTripType('OUTSTATION'); setMobileMenuOpen(false); if (pickup.trim() && destination.trim()) fetchQuotes('OUTSTATION'); }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
              >
                🛣️ Outstation
              </button>
              <button
                type="button"
                onClick={() => { setTripType('ROUND_TRIP'); setMobileMenuOpen(false); if (pickup.trim() && destination.trim()) fetchQuotes('ROUND_TRIP'); }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
              >
                🔄 Round Trip
              </button>
              <a
                href="#fleet-section"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100"
              >
                🚗 Fleet Matrix
              </a>
              <button
                type="button"
                onClick={() => { setTrackingModalOpen(true); setMobileMenuOpen(false); }}
                className="p-2.5 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center gap-1.5 cursor-pointer text-left"
              >
                <Navigation className="w-3.5 h-3.5 text-blue-600" /> Track Ride
              </button>
            </div>
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <a
                href="#booking-form"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 bg-[#ED1735] hover:bg-[#c91029] text-white py-2.5 rounded-xl font-black text-xs text-center shadow-md shadow-red-500/20"
              >
                Book a Cab Now
              </a>
            </div>
          </div>
        )}
      </header>

      {/* ======================================================== */}
      {/* 2. HERO SECTION WITH SEARCH WIDGET */}
      {/* ======================================================== */}
      <section className="relative bg-gradient-to-br from-[#071B49] via-[#0B2568] to-[#174E9A] text-white py-6 sm:py-12 overflow-hidden">
        <div className="absolute inset-0 opacity-15 mix-blend-overlay pointer-events-none">
          <img
            src="/sjt_banner.jpg"
            alt="SJT Travels Karnataka Fleet"
            decoding="async"
            fetchPriority="low"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="max-w-7xl mx-auto px-3 sm:px-4 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-5 sm:mb-8">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[10px] sm:text-xs text-blue-200 mb-2.5 sm:mb-3 shadow-inner">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Bangalore's #1 Commercial Fleet Partner for Outstation, Local &amp; Airport</span>
            </div>
            <h1 className="text-[22px] sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              Cabs, Innova Crysta, Tempo Traveller &amp; Luxury Coach Rentals in Bangalore &amp; Karnataka
            </h1>
            <p className="mt-2 sm:mt-3 text-xs sm:text-base text-blue-100 max-w-2xl mx-auto leading-relaxed">
              Transparent per-km commercial fares, sanitized yellow-board commercial fleet, and trusted verified chauffeurs for pilgrimages, corporate duty &amp; family tours.
            </p>
          </div>

          {/* Interactive Search Card */}
          <div id="booking-form" className="max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-3.5 sm:p-7 text-slate-800 border border-slate-100">
            {/* Trip Type Tabs: Clean wrap on mobile so all 5 trip types remain visible */}
            <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 sm:gap-2 pb-3 mb-4 sm:pb-5 sm:mb-5 border-b border-slate-100">
              {[
                { id: 'POINT_TO_POINT', label: 'City Ride' },
                { id: 'LOCAL', label: `Local (${localPackageHours}hr/${localPackageHours * 10}km)` },
                { id: 'AIRPORT', label: 'Airport Transfers' },
                { id: 'OUTSTATION', label: 'Outstation' },
                { id: 'ROUND_TRIP', label: 'Round Trip' },
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    const nextType = t.id as TripType;
                    setTripType(nextType);
                    if (nextType === 'AIRPORT') {
                      setAirportDirection('DROP');
                      setDestination('Kempegowda International Airport (BLR T1 / T2)');
                      const cleanPick = isAirportLocation(pickup) ? '' : pickup.trim();
                      setPickup(cleanPick);
                      if (cleanPick) {
                        fetchQuotes(nextType, cleanPick, 'Kempegowda International Airport (BLR T1 / T2)', passengers);
                      } else {
                        setShowBookingResults(false);
                        setFareQuotes({});
                        setRouteDistanceKm(null);
                        setRouteDistanceRange(null);
                        setRouteDurationText(null);
                        setRouteVia(null);
                      }
                      return;
                    }
                    if (nextType === 'LOCAL') {
                      const localDest = `Local Rental (${localPackageHours} hrs | ${localPackageHours * 10} km)`;
                      setDestination(localDest);
                      if (pickup.trim()) {
                        fetchQuotes('LOCAL', pickup.trim(), localDest, passengers, localPackageHours);
                      } else {
                        setShowBookingResults(false);
                        setFareQuotes({});
                        setRouteDistanceKm(localPackageHours * 10);
                      }
                      return;
                    }
                    const nextDest = destination.startsWith('Local Rental (') ? '' : destination;
                    if (nextDest !== destination) setDestination(nextDest);
                    if (pickup.trim() && nextDest.trim()) {
                      fetchQuotes(nextType, pickup, nextDest, passengers);
                    } else {
                      setShowBookingResults(false);
                      setFareQuotes({});
                      setRouteDistanceKm(null);
                    }
                  }}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${tripType === t.id
                    ? 'bg-[#ED1735] text-white shadow-md shadow-red-500/30'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Airport Transfer Dedicated Direction Toggle */}
            {tripType === 'AIRPORT' && (
              <div className="mb-5 p-3.5 bg-blue-50/90 border border-blue-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-ping"></span>
                  <div>
                    <span className="text-xs font-black text-blue-950 uppercase tracking-wider block">
                      ✈️ Kempegowda Airport (BLR) Exclusive Corridor
                    </span>
                    <span className="text-[11px] text-blue-700 font-medium block">
                      Airport Transfer is strictly for drops to or pickups from BLR Airport (T1 & T2).
                    </span>
                  </div>
                </div>
                <div className="flex items-center bg-white p-1 rounded-xl border border-blue-200 text-xs font-bold shadow-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAirportDirection('DROP');
                      const curDest = 'Kempegowda International Airport (BLR T1 / T2)';
                      const curPick = isAirportLocation(pickup) ? '' : pickup.trim();
                      setPickup(curPick);
                      setDestination(curDest);
                      if (curPick) {
                        fetchQuotes('AIRPORT', curPick, curDest, passengers);
                      } else {
                        setShowBookingResults(false);
                        setFareQuotes({});
                        setRouteDistanceKm(null);
                        setRouteDistanceRange(null);
                        setRouteDurationText(null);
                        setRouteVia(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${airportDirection === 'DROP' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-blue-600'}`}
                  >
                    <span>🛫 Drop to Airport</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAirportDirection('PICKUP');
                      const curPick = 'Kempegowda International Airport (BLR T1 / T2)';
                      const curDest = isAirportLocation(destination) ? '' : destination.trim();
                      setPickup(curPick);
                      setDestination(curDest);
                      if (curDest) {
                        fetchQuotes('AIRPORT', curPick, curDest, passengers);
                      } else {
                        setShowBookingResults(false);
                        setFareQuotes({});
                        setRouteDistanceKm(null);
                        setRouteDistanceRange(null);
                        setRouteDurationText(null);
                        setRouteVia(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${airportDirection === 'PICKUP' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-blue-600'}`}
                  >
                    <span>🛬 Pickup from Airport</span>
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSearchSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                {/* Pickup Location */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                    <MapPin className="w-3.5 h-3.5 text-[#ED1735] shrink-0" />
                    <span>Pickup Location</span>
                  </label>
                  <LocationSuggestionField
                    id="customer-pickup-location"
                    value={pickup}
                    onChange={val => {
                      setPickup(val);
                      if (pickupGoogleMapsUrl && !val.includes('📍 Live GPS')) {
                        setPickupGoogleMapsUrl('');
                      }
                      if (!val.trim() || (tripType !== 'LOCAL' && !destination.trim())) {
                        setShowBookingResults(false);
                        setFareQuotes({});
                        setRouteDistanceKm(null);
                        setRouteDistanceRange(null);
                        setRouteDurationText(null);
                        setRouteVia(null);
                        setIsOutstationRoute(false);
                        return;
                      }
                      const activeDest = tripType === 'LOCAL'
                        ? (destination.trim() || `Local Rental (${localPackageHours} hrs | ${localPackageHours * 10} km)`)
                        : destination;
                      const syncRoute = calculateRouteSync(val, activeDest, tripType);
                      setRouteDistanceKm(syncRoute.distanceKm);
                      setRouteDistanceRange(syncRoute.distanceRange || null);
                      setRouteDurationText(syncRoute.durationText || null);
                      setRouteVia(syncRoute.routeVia || null);
                      debouncedFetchQuotes(tripType, val, activeDest, passengers, localPackageHours);
                    }}
                    onUseLiveLocation={handleDetectLiveLocation}
                    isLocating={liveLocationLoading}
                    placeholder={
                      tripType === 'AIRPORT'
                        ? (airportDirection === 'PICKUP'
                            ? 'Kempegowda International Airport (BLR T1 / T2)'
                            : 'Type your pickup location / address in Bangalore')
                        : 'Enter pickup locality or landmark'
                    }
                    required
                  />
                  {pickupGoogleMapsUrl && (
                    <div className="mt-1 flex items-center justify-between text-[10px] text-emerald-800 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                      <span className="flex items-center gap-1 truncate">
                        <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>GPS Pin: {pickupLat && pickupLng ? `${pickupLat.toFixed(4)}°N, ${pickupLng.toFixed(4)}°E` : 'Live Coordinates'}</span>
                      </span>
                      <a
                        href={pickupGoogleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-0.5 font-bold shrink-0 ml-1.5"
                      >
                        Pin <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Destination or Local Hourly Package Selector (Savaari Style) */}
                {tripType === 'LOCAL' ? (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Select Package</span>
                    </label>
                    <select
                      id="customer-local-package"
                      value={localPackageHours}
                      onChange={e => {
                        const hrs = Number(e.target.value);
                        setLocalPackageHours(hrs);
                        const pkgLabel = `Local Rental (${hrs} hrs | ${hrs * 10} km)`;
                        setDestination(pkgLabel);
                        if (pickup.trim()) {
                          fetchQuotes('LOCAL', pickup.trim(), pkgLabel, passengers, hrs);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      {LOCAL_PACKAGE_OPTIONS.map(opt => (
                        <option key={opt.hours} value={opt.hours}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Destination</span>
                    </label>
                    <LocationSuggestionField
                      id="customer-destination-location"
                      value={destination}
                      onChange={val => {
                        setDestination(val);
                        if (!val.trim() || !pickup.trim()) {
                          setShowBookingResults(false);
                          setFareQuotes({});
                          setRouteDistanceKm(null);
                          setRouteDistanceRange(null);
                          setRouteDurationText(null);
                          setRouteVia(null);
                          setIsOutstationRoute(false);
                          return;
                        }
                        if (pickup.trim()) {
                          if (tripType === 'POINT_TO_POINT') {
                            if (isAirportLocation(val)) {
                              const route = calculateRouteSync(pickup.trim(), val, 'AIRPORT');
                              setSwitchPromptModal({
                                isOpen: true,
                                type: 'AIRPORT',
                                targetTripType: 'AIRPORT',
                                detectedLocation: val,
                                detectedDistanceKm: route.distanceKm,
                                detectedDurationText: route.durationText
                              });
                              return;
                            }
                            if (isOutstationDestination(val, pickup.trim())) {
                              const route = calculateRouteSync(pickup.trim(), val, 'OUTSTATION');
                              setSwitchPromptModal({
                                isOpen: true,
                                type: 'OUTSTATION',
                                targetTripType: 'OUTSTATION',
                                detectedLocation: val,
                                detectedDistanceKm: route.distanceKm,
                                detectedDurationText: route.durationText
                              });
                              return;
                            }
                          } else if (tripType === 'AIRPORT') {
                            const hasAirport = isAirportLocation(pickup.trim()) || isAirportLocation(val);
                            if (!hasAirport) {
                              if (isOutstationDestination(val, pickup.trim())) {
                                const route = calculateRouteSync(pickup.trim(), val, 'OUTSTATION');
                                setSwitchPromptModal({
                                  isOpen: true,
                                  type: 'OUTSTATION',
                                  targetTripType: 'OUTSTATION',
                                  detectedLocation: val,
                                  detectedDistanceKm: route.distanceKm,
                                  detectedDurationText: route.durationText
                                });
                                return;
                              } else {
                                const route = calculateRouteSync(pickup.trim(), val, 'POINT_TO_POINT');
                                setSwitchPromptModal({
                                  isOpen: true,
                                  type: 'CITY',
                                  targetTripType: 'POINT_TO_POINT',
                                  detectedLocation: val,
                                  detectedDistanceKm: route.distanceKm,
                                  detectedDurationText: route.durationText
                                });
                                return;
                              }
                            }
                          } else if ((tripType === 'OUTSTATION' || tripType === 'ROUND_TRIP') && isAirportLocation(val)) {
                            const route = calculateRouteSync(pickup.trim(), val, 'AIRPORT');
                            setSwitchPromptModal({
                              isOpen: true,
                              type: 'AIRPORT',
                              targetTripType: 'AIRPORT',
                              detectedLocation: val,
                              detectedDistanceKm: route.distanceKm,
                              detectedDurationText: route.durationText
                            });
                            return;
                          }
                          // Instant synchronous preview for instant UI response
                          const syncRoute = calculateRouteSync(pickup.trim(), val, tripType);
                          setRouteDistanceKm(syncRoute.distanceKm);
                          setRouteDistanceRange(syncRoute.distanceRange || null);
                          setRouteDurationText(syncRoute.durationText || null);
                          setRouteVia(syncRoute.routeVia || null);
                          setIsOutstationRoute(Boolean(syncRoute.isOutstation || syncRoute.distanceKm > 45));

                          debouncedFetchQuotes(tripType, pickup.trim(), val, passengers);
                        }
                      }}
                      placeholder={
                        tripType === 'AIRPORT'
                          ? (airportDirection === 'DROP'
                              ? 'Kempegowda International Airport (BLR T1 / T2)'
                              : 'Type your drop location / address in Bangalore')
                          : 'Enter destination city or landmark'
                      }
                      required
                    />
                  </div>
                )}

                {/* Journey Date */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Journey Date</span>
                  </label>
                  <input
                    type="date"
                    min={toLocalDateInput(new Date())}
                    value={journeyDate}
                    onChange={e => {
                      const nextDate = e.target.value;
                      setJourneyDate(nextDate);
                      if (returnDate <= nextDate) setReturnDate(addDaysToDateInput(nextDate, 1));
                    }}
                    required
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none bg-white transition shadow-xs"
                  />
                </div>

                {/* Return Date (if Round Trip) OR Pickup Time */}
                {tripType === 'ROUND_TRIP' ? (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Return Date</span>
                    </label>
                    <input
                      type="date"
                      min={journeyDate}
                      value={returnDate}
                      onChange={e => setReturnDate(e.target.value)}
                      required
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none bg-white transition shadow-xs"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Pickup Time</span>
                    </label>
                    <select
                      value={pickupTime}
                      onChange={e => setPickupTime(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none bg-white transition shadow-xs cursor-pointer"
                    >
                      {['05:00 AM', '06:00 AM', '07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM', '08:00 PM', '10:00 PM'].map(time => (
                        <option key={time} value={time}>{time}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Passengers Dropdown */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5 h-5">
                  <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>Passengers & Seating Category</span>
                </label>
                <select
                  value={passengers}
                  onChange={e => {
                    const count = Number(e.target.value);
                    setPassengers(count);
                    setSelectedCategory('RELATED');
                    setCheckoutStep('SELECT_CAR');
                    if (pickup.trim() && destination.trim()) {
                      fetchQuotes(tripType, pickup, destination, count);
                    }
                  }}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none bg-white transition shadow-xs cursor-pointer"
                >
                  {tripType === 'POINT_TO_POINT' ? (
                    <>
                      <option value={4}>1 - 4 Passengers (4 Seater Sedan AC Cab · ₹12/km)</option>
                      <option value={6}>5 - 6 Passengers (6 Seater MUV AC Cab · ₹15/km)</option>
                      <option value={7}>7 Passengers (7 Seater Executive MPV · ₹18/km)</option>
                    </>
                  ) : (
                    <>
                      <option value={4}>1 - 4 Passengers (4 Seater Sedan AC Cab)</option>
                      <option value={6}>5 - 6 Passengers (6 Seater MUV / SUV AC Cab)</option>
                      <option value={7}>7 Passengers (7 Seater Executive MPV AC Cab)</option>
                      <option value={12}>8 - 12 Passengers (12 Seater Tempo Traveller AC)</option>
                      <option value={17}>13 - 17 Passengers (17 Seater Tempo Traveller AC)</option>
                      <option value={25}>18 - 25 Passengers (25 Seater Mini Bus AC)</option>
                      <option value={45}>26 - 50 Passengers (45 Seater Luxury Coach AC)</option>
                    </>
                  )}
                </select>
              </div>

              {searchMessage && (
                <p className="text-xs font-bold text-[#ED1735] bg-red-50 p-2.5 rounded-xl border border-red-200">
                  {searchMessage}
                </p>
              )}

              {/* Submit CTA */}
              <div>
                <button
                  type="submit"
                  disabled={quotingFare}
                  className="w-full bg-[#ED1735] hover:bg-[#c91029] text-white py-3.5 rounded-xl font-black text-sm shadow-xl shadow-red-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-70 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>{quotingFare ? 'Calculating Vehicles & Live Fare…' : 'Search Vehicles & Fare'}</span>
                </button>
              </div>
            </form>

            {/* Contextual quick route suggestions matching Ola / Uber */}
            <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center gap-2 flex-wrap text-xs">
              <span className="text-slate-400 font-bold text-[11px]">
                {tripType === 'POINT_TO_POINT'
                  ? 'Popular Bangalore Drops:'
                  : tripType === 'AIRPORT'
                    ? (airportDirection === 'DROP' ? 'Popular Bangalore Pickup Areas:' : 'Popular Bangalore Drop Areas:')
                    : tripType === 'LOCAL'
                      ? 'Popular City Packages:'
                      : 'Popular from Bangalore:'}
              </span>
              {currentPopularList.map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                    if (tripType === 'AIRPORT') {
                      if (airportDirection === 'DROP') {
                        const newPick = `${d}, Bengaluru`;
                        setPickup(newPick);
                        const curDest = 'Kempegowda International Airport (BLR T1 / T2)';
                        setDestination(curDest);
                        const syncRoute = calculateRouteSync(newPick, curDest, 'AIRPORT');
                        setRouteDistanceKm(syncRoute.distanceKm);
                        setRouteDistanceRange(syncRoute.distanceRange || null);
                        setRouteDurationText(syncRoute.durationText || null);
                        setRouteVia(syncRoute.routeVia || null);
                        setIsOutstationRoute(false);
                        fetchQuotes('AIRPORT', newPick, curDest, passengers);
                      } else {
                        const newDest = `${d}, Bengaluru`;
                        setDestination(newDest);
                        const curPick = 'Kempegowda International Airport (BLR T1 / T2)';
                        setPickup(curPick);
                        const syncRoute = calculateRouteSync(curPick, newDest, 'AIRPORT');
                        setRouteDistanceKm(syncRoute.distanceKm);
                        setRouteDistanceRange(syncRoute.distanceRange || null);
                        setRouteDurationText(syncRoute.durationText || null);
                        setRouteVia(syncRoute.routeVia || null);
                        setIsOutstationRoute(false);
                        fetchQuotes('AIRPORT', curPick, newDest, passengers);
                      }
                      return;
                    }

                    if (tripType === 'LOCAL') {
                      const hrsMatch = d.match(/^(\d+)/);
                      const pkgHrs = hrsMatch ? Number(hrsMatch[1]) : 8;
                      setLocalPackageHours(pkgHrs);
                      const pkgLabel = `Local Rental (${pkgHrs} hrs | ${pkgHrs * 10} km)`;
                      setDestination(pkgLabel);
                      const currentPick = pickup.trim();
                      if (currentPick) {
                        fetchQuotes('LOCAL', currentPick, pkgLabel, passengers, pkgHrs);
                      } else {
                        setSearchMessage(`Package set to ${d}. Now enter your Pickup Location above and click Search.`);
                        document.getElementById('customer-pickup-location')?.focus();
                      }
                      return;
                    }

                    const dest = tripType === 'POINT_TO_POINT'
                      ? `${d}, Bengaluru`
                      : (d.includes('Package') ? d : (
                          d === 'Rameshwaram' ? 'Rameshwaram, Tamil Nadu' :
                          d === 'Ooty' ? 'Ooty, Tamil Nadu' :
                          d === 'Tirupati' ? 'Tirupati, Andhra Pradesh' :
                          d === 'Wayanad' ? 'Wayanad, Kerala' :
                          d === 'Goa' ? 'Goa' :
                          d === 'Chennai' ? 'Chennai, Tamil Nadu' :
                          d === 'Hyderabad' ? 'Hyderabad, Telangana' :
                          `${d}, Karnataka`
                        ));
                    setDestination(dest);
                    const currentPick = pickup.trim();

                    if (tripType === 'POINT_TO_POINT') {
                      if (isAirportLocation(dest)) {
                        const route = calculateRouteSync(currentPick || 'Uttarahalli, Bengaluru', dest, 'AIRPORT');
                        setSwitchPromptModal({
                          isOpen: true,
                          type: 'AIRPORT',
                          targetTripType: 'AIRPORT',
                          detectedLocation: dest,
                          detectedDistanceKm: route.distanceKm,
                          detectedDurationText: route.durationText
                        });
                        return;
                      }
                      if (isOutstationDestination(dest, currentPick)) {
                        const route = calculateRouteSync(currentPick || 'Uttarahalli, Bengaluru', dest, 'OUTSTATION');
                        setSwitchPromptModal({
                          isOpen: true,
                          type: 'OUTSTATION',
                          targetTripType: 'OUTSTATION',
                          detectedLocation: dest,
                          detectedDistanceKm: route.distanceKm,
                          detectedDurationText: route.durationText
                        });
                        return;
                      }
                    }

                    if (currentPick) {
                      const syncRoute = calculateRouteSync(currentPick, dest, tripType);
                      setRouteDistanceKm(syncRoute.distanceKm);
                      setRouteDistanceRange(syncRoute.distanceRange || null);
                      setRouteDurationText(syncRoute.durationText || null);
                      setRouteVia(syncRoute.routeVia || null);
                      setIsOutstationRoute(Boolean(syncRoute.isOutstation || syncRoute.distanceKm > 45));
                      fetchQuotes(tripType, currentPick, dest, passengers);
                    } else {
                      setSearchMessage(`Destination set to ${dest}. Now enter your Pickup Location above and click Search.`);
                      document.getElementById('customer-pickup-location')?.focus();
                    }
                  }}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Social Proof Rating Badges */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 max-w-4xl mx-auto text-xs text-white">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-3 rounded-2xl flex items-center gap-3">
              <Star className="w-6 h-6 text-amber-400 fill-amber-400 shrink-0" />
              <div>
                <strong className="block text-sm font-black">4.9 / 5.0 Rating</strong>
                <span className="text-[11px] text-blue-200">2,800+ Verified Google Reviews</span>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-3 rounded-2xl flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <strong className="block text-sm font-black">100% Yellow Board</strong>
                <span className="text-[11px] text-blue-200">RTO Commercial Passenger Compliant</span>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-3 rounded-2xl flex items-center gap-3">
              <Clock className="w-6 h-6 text-blue-300 shrink-0" />
              <div>
                <strong className="block text-sm font-black">24x7 Help Desk</strong>
                <span className="text-[11px] text-blue-200">Booking assistance & dispatch</span>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-3 rounded-2xl flex items-center gap-3">
              <Award className="w-6 h-6 text-amber-300 shrink-0" />
              <div>
                <strong className="block text-sm font-black">Zero Hidden Costs</strong>
                <span className="text-[11px] text-blue-200">Fixed Rates, Tolls at Actuals</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. SAVAARI-STYLE 2-STAGE BOOKING ENGINE (ONLY AFTER USER ENTERS ROUTE) */}
      {/* ======================================================== */}
      {(() => {
        const hasActiveRouteResults = Boolean(confirmedBooking || (showBookingResults && pickup.trim() && (tripType === 'LOCAL' || destination.trim())));
        if (!hasActiveRouteResults) {
          return (
            <section id="booking-results-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
              <div id="fleet-section" className="bg-white rounded-2xl border border-sky-200 p-5 sm:p-7 shadow-sm space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0284C7] bg-sky-50 border border-sky-200 px-3 py-1 rounded-full mb-2">
                      SJT Commercial Fleet Showcase
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black text-[#071B49]">
                      Enter Your Pickup &amp; Destination Above to View Live Fares
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Select your trip type, pickup location, drop destination, and passenger count in the form above — matching vehicles and transparent toll + 5% GST quotes will appear right here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      setTimeout(() => document.getElementById('customer-pickup-location')?.focus(), 250);
                    }}
                    className="px-5 py-3 rounded-xl bg-[#ED1735] hover:bg-[#c91029] text-white font-black text-xs sm:text-sm shadow-md cursor-pointer whitespace-nowrap self-start md:self-center"
                  >
                    Enter Trip Details ↑
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {sortedVehiclesForTrip.map(veh => {
                    const cleanTitle = getCleanCarTitle(veh);
                    const seatsCount = Number(veh.seats) || 4;
                    const formPaxValue =
                      seatsCount <= 4 ? 4 : seatsCount <= 6 ? 6 : seatsCount === 7 ? 7 : seatsCount <= 12 ? 12 : seatsCount <= 17 ? 17 : seatsCount <= 25 ? 25 : 45;
                    return (
                      <div key={String(veh._id || veh.id)} className="rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-sky-300 hover:shadow-md transition p-4 flex flex-col justify-between gap-3">
                        <div>
                          <div className="h-24 bg-white rounded-xl border border-slate-100 flex items-center justify-center p-2 mb-3">
                            <img src={veh.image} alt={cleanTitle} loading="lazy" decoding="async" className="max-h-20 w-auto object-contain" />
                          </div>
                          <h3 className="text-sm font-black text-[#0F2A5A]">{cleanTitle}</h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">{seatsCount} Seater AC Commercial • Driver Allowance Opt.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPassengers(formPaxValue);
                            setSelectedCategory('RELATED');
                            document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            setTimeout(() => document.getElementById('customer-pickup-location')?.focus(), 250);
                          }}
                          className="w-full py-2 rounded-xl bg-sky-50 hover:bg-[#0284C7] text-[#0284C7] hover:text-white border border-sky-200 font-bold text-xs transition cursor-pointer"
                        >
                          Enter Route to Check Fare ↑
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        }

        return (
      <section id="booking-results-section" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-10 space-y-5 sm:space-y-6">

        {/* Breadcrumb & Active Trip Route Header Bar */}
        <div className="bg-white rounded-2xl border border-sky-200 p-3.5 sm:p-5 shadow-sm space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-1.5 font-semibold">
              <a href="#booking-form" className="hover:text-[#0284C7] transition">Home</a>
              <span>&gt;</span>
              <button
                type="button"
                onClick={() => { setConfirmedBooking(null); setCheckoutStep('SELECT_CAR'); }}
                className={`cursor-pointer transition ${!confirmedBooking && checkoutStep === 'SELECT_CAR' ? 'font-black text-[#0284C7]' : 'hover:text-[#0284C7]'}`}
              >
                Select Car
              </button>
              {checkoutStep === 'REVIEW_BOOKING' && !confirmedBooking && (
                <>
                  <span>&gt;</span>
                  <span className="font-black text-[#0284C7]">Booking</span>
                </>
              )}
              {confirmedBooking && (
                <>
                  <span>&gt;</span>
                  <span className="font-black text-emerald-700">Confirmed #{confirmedBooking.booking_code}</span>
                </>
              )}
            </div>

            {!confirmedBooking && checkoutStep === 'REVIEW_BOOKING' && (
              <button
                type="button"
                onClick={() => setCheckoutStep('SELECT_CAR')}
                className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
              >
                ← Change Selected Car
              </button>
            )}
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black text-[#071B49] break-words leading-snug">
                {pickup.trim()} — {destination.trim()}
              </h2>
              <p className="text-xs text-slate-500 mt-1 break-words">
                {routeDistanceKm ? `${routeDistanceKm} km approx. road distance` : 'Fast instant quote'} {routeDurationText ? `• ${routeDurationText}` : ''} {routeVia ? `• ${routeVia}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 sm:gap-6 text-xs shrink-0 pt-2 md:pt-0 border-t border-slate-100 md:border-t-0">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Trip Type</span>
                <strong className="text-slate-900">{getTripTypeLabel()}</strong>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Pick up</span>
                <strong className="text-slate-900">{journeyDate}</strong>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Time</span>
                <strong className="text-slate-900">{pickupTime}</strong>
              </div>
              <a
                href="#booking-form"
                className="px-3.5 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#0284C7] font-bold text-xs transition text-center"
              >
                Modify Booking
              </a>
            </div>
          </div>

          {/* Savaari Trust Banner */}
          <div className="bg-gradient-to-r from-[#0284C7] via-[#0369A1] to-[#1D4ED8] text-white rounded-xl px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center font-black shrink-0">₹</span>
              <div>
                <div className="font-bold">Book Now</div>
                <div className="text-[11px] text-sky-100">
                  {isLocalOrCityTrip() ? 'Full Pay After Ride Ends' : 'Part Pay 25% or Full Pay'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold">Free Cancellations</div>
                <div className="text-[11px] text-sky-100">Upto 1 Hour before pickup</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <PhoneCall className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold">24x7 Customer Support</div>
                <div className="text-[11px] text-sky-100">Toll, State Tax & 5% GST transparent</div>
              </div>
            </div>
          </div>
        </div>

        {/* CONFIRMED BOOKING & LIVE DRIVER DISPATCH SCREEN */}
        {confirmedBooking && (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border-2 border-emerald-300 shadow-xl space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                  <CheckCircle2 className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-xl font-black text-[#071B49]">
                    Booking Confirmed — Ref #{confirmedBooking.booking_code || confirmedBooking.bookingCode}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {confirmedBooking.pickup} → {confirmedBooking.destination} • {confirmedBooking.vehicle_name || confirmedBooking.vehicleName}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                {confirmedBooking.assigned_driver_id ? '✓ Driver Assigned' : '⏳ Assigning Nearest Captain'}
              </span>
            </div>

            {/* Stepper */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs bg-sky-50/70 border border-sky-200 rounded-2xl p-4">
              <div className="space-y-1">
                <div className="w-7 h-7 mx-auto rounded-full flex items-center justify-center font-bold text-xs bg-emerald-600 text-white">
                  <Check className="w-4 h-4" />
                </div>
                <div className="font-bold text-[11px] text-slate-800">Booking Received</div>
                <div className="text-[10px] text-slate-500">Sent to verified captains</div>
              </div>
              <div className="space-y-1">
                <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-bold text-xs ${confirmedBooking.assigned_driver_id ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white animate-pulse'}`}>
                  {confirmedBooking.assigned_driver_id ? <Check className="w-4 h-4" /> : '2'}
                </div>
                <div className="font-bold text-[11px] text-slate-800">Captain Accepts</div>
                <div className="text-[10px] text-slate-500">Driver details & OTP</div>
              </div>
              <div className="space-y-1">
                <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-bold text-xs ${confirmedBooking.assigned_driver_id ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                  {confirmedBooking.assigned_driver_id ? <Check className="w-4 h-4" /> : '3'}
                </div>
                <div className="font-bold text-[11px] text-slate-800">Ride & Balance</div>
                <div className="text-[10px] text-slate-500">Cash / UPI to driver</div>
              </div>
            </div>

            {/* Payment & Tax Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Fare (Toll + 5% GST Incl.)</span>
                <strong className="text-xl font-black text-[#0284C7] font-mono">
                  ₹{Number(confirmedBooking.quoted_amount || confirmedBooking.quotedAmount || 0).toLocaleString('en-IN')}
                </strong>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Mode: <strong>{String(confirmedBooking.payment_method || confirmedBooking.paymentMethod || paymentMode).replace(/_/g, ' ')}</strong>
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Advance / Online Allocation</span>
                <strong className="text-xl font-black text-emerald-800 font-mono">
                  ₹{Number(confirmedBooking.advance_paid ?? confirmedBooking.advancePaid ?? 0).toLocaleString('en-IN')}
                </strong>
                <div className="text-[10px] text-emerald-700 mt-0.5">
                  Status: {Number(confirmedBooking.advance_paid ?? confirmedBooking.advancePaid ?? 0) <= 0 && !confirmedBooking.assigned_driver_id
                    ? 'AWAITING DRIVER'
                    : (confirmedBooking.payment_status || confirmedBooking.paymentStatus || 'PENDING')}
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                <span className="text-[10px] uppercase font-bold text-amber-800 block">Balance Payable to Driver</span>
                <strong className="text-xl font-black text-amber-900 font-mono">
                  ₹{Math.max(0, Number(confirmedBooking.balance_amount ?? (Number(confirmedBooking.quoted_amount || 0) - Number(confirmedBooking.advance_paid || 0)))).toLocaleString('en-IN')}
                </strong>
                <div className="text-[10px] text-amber-700 mt-0.5">
                  {isLocalOrCityTrip(confirmedBooking.trip_type || confirmedBooking.tripType)
                    ? 'Pay full fare via Razorpay or Cash/UPI after ride ends'
                    : 'Pay directly via Cash or UPI'}
                </div>
              </div>
            </div>

            {!confirmedBooking.assigned_driver_id ? (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3">
                {confirmedBooking.admin_message && (
                  <div className="p-3 bg-white rounded-xl border border-amber-300 text-xs font-bold text-slate-800">
                    Dispatch Update: "{confirmedBooking.admin_message}"
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-900 font-black text-xs sm:text-sm">
                    <Clock className="w-4 h-4 text-amber-600 animate-spin shrink-0" />
                    <span>Step 2: Waiting for SJT Captain to Accept Your Ride…</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-black text-amber-900">
                    {isLocalOrCityTrip(confirmedBooking.trip_type || confirmedBooking.tripType)
                      ? '🔒 Full Pay Unlocks After Ride Ends'
                      : '🔒 Online Payment Unlocks After Driver Accepts'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isLocalOrCityTrip(confirmedBooking.trip_type || confirmedBooking.tripType)
                    ? 'For City & Local rides, Full Payment (100%) via Razorpay unlocks once your SJT Captain accepts and ends the ride (or pay Cash/UPI directly at drop).'
                    : 'For your safety, Part Pay (25%) or Full Pay (100%) via Razorpay unlocks the moment a verified SJT Captain accepts this booking.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => sendPaymentLinkEmail(confirmedBooking, 'PAYMENT_INTERRUPTED')}
                    className="px-4 py-2 bg-white hover:bg-sky-50 border border-sky-300 text-[#0284C7] rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send Resume Payment Link to Email</span>
                  </button>
                  {import.meta.env.DEV && (
                    <button
                      type="button"
                      disabled={driverAcceptSimulating}
                      onClick={handleSimulateDriverAccept}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      {driverAcceptSimulating ? 'Simulating…' : '⚡ Simulate Driver Acceptance (Test Flow)'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-black text-sm text-[#071B49]">{confirmedBooking.assigned_driver_name || 'Assigned SJT Captain'}</div>
                      <div className="text-xs font-mono text-slate-600">
                        Cab Reg: <strong>{confirmedBooking.vehicle_reg || 'Allocated'}</strong>
                      </div>
                    </div>
                    {confirmedBooking.start_otp && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-amber-900 mr-1">Start PIN:</span>
                        {String(confirmedBooking.start_otp).padStart(4, '0').slice(0, 4).split('').map((d: string, i: number) => (
                          <span key={i} className="w-8 h-9 bg-white border-2 border-amber-400 rounded-lg flex items-center justify-center font-mono font-black text-base text-slate-900">
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                    {confirmedBooking.assigned_driver_phone && (
                      <a
                        href={`tel:${confirmedBooking.assigned_driver_phone}`}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Captain</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* RAZORPAY PAYMENT GATE (OUTSTATION/AIRPORT: AFTER DRIVER ACCEPTS | CITY/LOCAL: AFTER RIDE ENDS) */}
                {(() => {
                  const quoted = Number(confirmedBooking.quoted_amount || confirmedBooking.quotedAmount || 0);
                  const advPaid = Number(confirmedBooking.advance_paid ?? confirmedBooking.advancePaid ?? 0);
                  const remaining = Math.max(0, quoted - advPaid);
                  const confirmedIsLocalOrCity = isLocalOrCityTrip(confirmedBooking.trip_type || confirmedBooking.tripType);
                  const isRideCompleted = String(confirmedBooking.status || '').toUpperCase() === 'COMPLETED';
                  const partAmt = Math.min(remaining, Math.max(100, Math.round(quoted * 0.25)));
                  const effectiveConfirmedMode = confirmedIsLocalOrCity ? 'FULL_PAY' : paymentMode;
                  const selectedPayRupees = effectiveConfirmedMode === 'FULL_PAY' ? remaining : partAmt;

                  if (remaining <= 0) {
                    return (
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span>Full Fare Paid Online via SJT Travels Razorpay Account! Zero balance payable to driver.</span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-black text-[10px]">PAID 100%</span>
                      </div>
                    );
                  }

                  if (confirmedIsLocalOrCity && !isRideCompleted) {
                    return (
                      <div className="p-5 rounded-2xl bg-sky-50 border-2 border-sky-300 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[#0F2A5A] font-black text-xs sm:text-sm">
                            <Clock className="w-4 h-4 text-[#0284C7] shrink-0" />
                            <span>
                              {String(confirmedBooking.status || '').toUpperCase() === 'ON_TRIP'
                                ? 'Ride In Progress • Online Full Pay Unlocks on Ride End'
                                : 'Captain Assigned • Ready for Pickup'}
                            </span>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-white border border-sky-300 text-[10px] font-black text-[#0284C7]">
                            🔒 Full Pay (₹{remaining.toLocaleString('en-IN')}) After Ride Ends
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          For City &amp; Local rides, there is <strong>no Part Pay</strong>. Once your SJT Captain ends the trip at destination, the Razorpay <strong>Pay Full Fare (₹{remaining.toLocaleString('en-IN')})</strong> option unlocks here automatically (or pay Cash/UPI directly).
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => sendPaymentLinkEmail(confirmedBooking, 'MANUAL_RESEND', 'FULL_PAY')}
                            className="px-4 py-2 bg-white hover:bg-sky-100 border border-sky-300 text-[#0284C7] rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Email Full Pay Link</span>
                          </button>
                          {import.meta.env.DEV && (
                            <button
                              type="button"
                              disabled={rideEndSimulating}
                              onClick={handleSimulateEndRide}
                              className="px-4 py-2 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-xl text-xs font-bold cursor-pointer"
                            >
                              {rideEndSimulating ? 'Completing Ride…' : '⚡ Simulate End Ride (Unlock Full Pay)'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-sky-50 via-white to-indigo-50 border-2 border-[#0284C7] shadow-md space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300 mb-1">
                            {confirmedIsLocalOrCity
                              ? '✓ Ride Completed • Full Payment Unlocked'
                              : '✓ Captain Accepted • Payment Unlocked'}
                          </span>
                          <h4 className="text-base font-black text-[#0F2A5A]">
                            {advPaid > 0
                              ? `Pay Remaining Balance (₹${remaining.toLocaleString('en-IN')})`
                              : confirmedIsLocalOrCity
                                ? `Pay Full Ride Fare (₹${remaining.toLocaleString('en-IN')}) via Razorpay`
                                : 'Pay Online via SJT Travels Razorpay Account'}
                          </h4>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-500 block font-bold">Payable Now</span>
                          <strong className="text-xl font-black font-mono text-[#0284C7]">
                            ₹{selectedPayRupees.toLocaleString('en-IN')}
                          </strong>
                        </div>
                      </div>

                      {advPaid === 0 && !confirmedIsLocalOrCity && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setPaymentMode('PART_PAY')}
                            className={`p-3 rounded-xl border-2 text-left flex items-center justify-between cursor-pointer transition ${
                              paymentMode === 'PART_PAY' ? 'border-[#0284C7] bg-sky-50' : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div>
                              <div className="font-black text-[#0F2A5A]">Part Pay (25%)</div>
                              <div className="text-[10px] text-slate-500">Rest ₹{(quoted - partAmt).toLocaleString('en-IN')} to driver</div>
                            </div>
                            <strong className="font-mono font-black text-[#0284C7]">₹{partAmt.toLocaleString('en-IN')}</strong>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentMode('FULL_PAY')}
                            className={`p-3 rounded-xl border-2 text-left flex items-center justify-between cursor-pointer transition ${
                              paymentMode === 'FULL_PAY' ? 'border-[#0284C7] bg-sky-50' : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div>
                              <div className="font-black text-[#0F2A5A]">Full Pay (100%)</div>
                              <div className="text-[10px] text-slate-500">Zero balance on ride</div>
                            </div>
                            <strong className="font-mono font-black text-[#0284C7]">₹{remaining.toLocaleString('en-IN')}</strong>
                          </button>
                        </div>
                      )}

                      {bookingPayError && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>{bookingPayError}</span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          disabled={bookingPayLoading}
                          onClick={() => handlePayConfirmedBookingWithRazorpay(confirmedIsLocalOrCity || advPaid > 0 ? 'FULL_PAY' : paymentMode)}
                          className="flex-1 py-3.5 px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-black text-sm shadow-lg transition cursor-pointer flex items-center justify-center gap-2"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>
                            {bookingPayLoading
                              ? 'Opening Razorpay Checkout…'
                              : `Pay ₹${selectedPayRupees.toLocaleString('en-IN')} Now via Razorpay →`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => sendPaymentLinkEmail(confirmedBooking, 'MANUAL_RESEND')}
                          className="px-4 py-3 rounded-xl bg-white hover:bg-sky-50 border border-sky-300 text-[#0284C7] font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Mail className="w-4 h-4" />
                          <span>Email Pay Link</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {paymentEmailNotice && (
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-[#0F2A5A] flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-[#0284C7]" />
                    <span>
                      {paymentEmailNotice.sent
                        ? `Payment link emailed to ${paymentEmailNotice.email}`
                        : `Direct Payment Link Ready${paymentEmailNotice.email ? ` for ${paymentEmailNotice.email}` : ''}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(paymentEmailNotice.pay_url);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-[#0284C7] font-bold text-[10px] cursor-pointer hover:bg-sky-100"
                  >
                    Copy Pay Link
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <a href={paymentEmailNotice.pay_url} className="text-[#0284C7] font-mono underline break-all">
                    {paymentEmailNotice.pay_url}
                  </a>
                  {!paymentEmailNotice.sent && paymentEmailNotice.email && (
                    <a
                      href={`mailto:${encodeURIComponent(paymentEmailNotice.email)}?subject=${encodeURIComponent(`Complete Your SJT Travels Booking #${confirmedBooking.booking_code}`)}&body=${encodeURIComponent(`Hello ${confirmedBooking.customer_name || ''},\n\nClick the link below to pay via Razorpay (Part Pay / Full Pay) for booking #${confirmedBooking.booking_code}:\n${paymentEmailNotice.pay_url}\n\nThank you,\nSJT Tours & Travels Pvt. Ltd.`)}`}
                      className="px-3 py-1 rounded-lg bg-[#0284C7] text-white font-bold text-[10px] shrink-0"
                    >
                      Open Email Client →
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => openClientMailModal(confirmedBooking)}
                className="px-5 py-2.5 bg-sky-100 hover:bg-sky-200 text-[#0284C7] rounded-xl text-xs font-bold cursor-pointer"
              >
                Email Booking Voucher ✉️
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedBooking(null);
                  setCheckoutStep('SELECT_CAR');
                }}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Book Another Cab
              </button>
            </div>
          </div>
        )}

        {/* STAGE 1: SAVAARI SELECT CAR LIST (NO FUEL RADIO, NO MODEL CLUTTER, BASE + TAXES/GST + LUGGAGE CARRIER + SELECT CAR) */}
        {!confirmedBooking && checkoutStep === 'SELECT_CAR' && (
          <div className="space-y-5">
            {/* Quick Mode & Category Switchers */}
            {tripType === 'LOCAL' && (
              <div className="bg-sky-50/80 border border-sky-200 rounded-2xl p-2 sm:p-2.5 flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
                <span className="text-[11px] font-black text-[#0F2A5A] uppercase tracking-wider px-2 shrink-0">
                  Local Packages:
                </span>
                {LOCAL_PACKAGE_OPTIONS.map(opt => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => {
                      setLocalPackageHours(opt.hours);
                      const pkgLabel = `Local Rental (${opt.hours} hrs | ${opt.km} km)`;
                      setDestination(pkgLabel);
                      if (pickup.trim()) {
                        fetchQuotes('LOCAL', pickup.trim(), pkgLabel, passengers, opt.hours);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shrink-0 ${localPackageHours === opt.hours
                      ? 'bg-[#0284C7] text-white shadow-md'
                      : 'bg-white border border-sky-200 text-slate-700 hover:bg-sky-100'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'RELATED', label: `Selected Car (${passengers <= 4 ? 'Sedan' : passengers <= 6 ? '6-Seater SUV' : passengers === 7 ? '7-Seater MPV' : passengers <= 12 ? '12-Seater Tempo' : passengers <= 17 ? '17-Seater Tempo' : passengers <= 25 ? '25-Seater Mini Bus' : '45-Seater Coach'})` },
                  { id: 'ALL', label: `All Available Vehicles (${sortedVehiclesForTrip.length})` },
                  { id: 'SEDAN', label: '4 Seater Sedan' },
                  { id: 'SUV', label: '6-7 Seater SUV / MPV' },
                  ...(tripType === 'POINT_TO_POINT' ? [] : [
                    { id: 'TEMPO', label: 'Tempo Traveller (12-17)' },
                    { id: 'MINI_BUS', label: 'Mini Bus & Coach (25+)' }
                  ])
                ].map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${selectedCategory === cat.id
                      ? 'bg-[#0284C7] text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-sky-50'
                      }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {(tripType === 'OUTSTATION' || tripType === 'ROUND_TRIP') && (
                <div className="inline-flex bg-white border border-sky-200 p-1 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => { setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', pickup, destination, passengers); }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${tripType === 'OUTSTATION' ? 'bg-[#0284C7] text-white' : 'text-slate-600'}`}
                  >
                    One Way
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTripType('ROUND_TRIP'); fetchQuotes('ROUND_TRIP', pickup, destination, passengers); }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${tripType === 'ROUND_TRIP' ? 'bg-[#0284C7] text-white' : 'text-slate-600'}`}
                  >
                    Round Trip
                  </button>
                </div>
              )}
            </div>

            {quotingFare && (
              <div className="text-xs font-bold text-[#0284C7] bg-sky-50 border border-sky-200 rounded-xl px-4 py-2 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <span>Calculating instant market fares, toll & 5% GST…</span>
              </div>
            )}

            {/* Single Car Card Renderer */}
            {(() => {
              const renderSelectCarCard = (veh: Vehicle, isPrimaryMatch = false) => {
                const vId = String(veh._id || veh.id);
                const breakdown = getVehicleFareBreakdown(veh);
                const cleanTitle = getCleanCarTitle(veh);
                const hasCarrier = Boolean(luggageCarrierMap[vId]);
                const isIncExpanded = expandedInclusionCardId === vId;
                const seats = Number(veh.seats) || 4;

                return (
                  <div
                    key={vId}
                    className={`bg-white rounded-2xl border transition-all overflow-hidden ${isPrimaryMatch
                      ? 'border-2 border-[#0284C7] shadow-lg ring-2 ring-sky-200/70'
                      : 'border-slate-200 hover:border-sky-300 shadow-sm hover:shadow-md'
                      }`}
                  >
                    {isPrimaryMatch && (
                      <div className="bg-gradient-to-r from-[#0284C7] to-[#1D4ED8] text-white text-[11px] font-black px-5 py-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                          <span>MAIN SELECTED VEHICLE • MATCHED TO YOUR FORM CHOICE</span>
                        </span>
                        <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px]">Ready for Dispatch</span>
                      </div>
                    )}

                    <div className="p-4 sm:p-6 flex flex-col md:flex-row items-center gap-5">
                      {/* Left Car Image */}
                      <div className="w-full md:w-44 h-28 bg-slate-50 rounded-xl p-2 flex items-center justify-center shrink-0">
                        <img src={veh.image} alt={cleanTitle} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                      </div>

                      {/* Middle Details */}
                      <div className="flex-1 min-w-0 space-y-2 w-full">
                        <div>
                          <h3 className="text-lg font-black text-[#0F2A5A] leading-tight">
                            {cleanTitle}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {seats} seater AC Cab • Comfort commercial fleet
                          </p>
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-700 pt-1">
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                            <span>Driver allowance included</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Navigation className="w-4 h-4 text-[#0284C7] shrink-0" />
                            <span>
                              {tripType === 'LOCAL' ? (
                                <>
                                  <strong>{localPackageHours} hrs | {localPackageHours * 10} kms</strong> included | Post limit: <strong>₹{breakdown.extraKmRate}/km</strong> • <strong>₹{breakdown.extraHrRate}/hr</strong>
                                </>
                              ) : (
                                <>
                                  <strong>{breakdown.billableKm} kms</strong> included | Post limit: <strong>₹{breakdown.extraKmRate}/km</strong>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Toll, state tax &amp; 5% GST transparent breakdown</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedInclusionCardId(isIncExpanded ? null : vId)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] hover:underline pt-1 cursor-pointer"
                        >
                          <span>Inclusions and Exclusions</span>
                          {isIncExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Right Pricing & Select Car CTA */}
                      <div className="w-full md:w-60 shrink-0 text-left md:text-right md:border-l md:border-slate-100 md:pl-5 space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-xs">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-black">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            {breakdown.discountPercent}% OFF
                          </span>
                          <span className="line-through text-slate-400 font-semibold">
                            ₹{breakdown.mrpFare.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="text-3xl font-black text-[#0284C7] tracking-tight">
                          ₹{breakdown.baseFare.toLocaleString('en-IN')}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          + ₹{breakdown.chargesAndTaxes.toLocaleString('en-IN')} Charges and Taxes
                        </div>
                        <div className="text-[11px] text-slate-400">
                          (Includes ₹{breakdown.tollCharges} Toll &amp; State Tax + ₹{breakdown.gstAmount} GST 5%)
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVehicle(veh);
                            setCheckoutStep('REVIEW_BOOKING');
                            document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="w-full py-3 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-white font-black text-sm shadow-md cursor-pointer transition-all"
                        >
                          SELECT CAR
                        </button>
                      </div>
                    </div>

                    {isIncExpanded && (
                      <div className="bg-slate-50 border-t border-slate-200 px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-1">
                          <div className="font-black text-emerald-700 uppercase text-[10px]">Inclusions</div>
                          <ul className="space-y-1 text-slate-600">
                            <li>✓ {breakdown.billableKm} kms &amp; fuel charges included</li>
                            <li>✓ Driver allowance (Bata) included</li>
                            <li>✓ Toll &amp; State Tax (₹{breakdown.tollCharges}) + 5% GST (₹{breakdown.gstAmount}) included</li>
                            <li>✓ Up to 45 mins pickup waiting grace period</li>
                          </ul>
                        </div>
                        <div className="space-y-1">
                          <div className="font-black text-amber-700 uppercase text-[10px]">Exclusions / Beyond Limit</div>
                          <ul className="space-y-1 text-slate-600">
                            <li>• Extra km beyond {breakdown.billableKm} kms charged at ₹{breakdown.extraKmRate}/km</li>
                            <li>• Waiting beyond 45 mins or multiple off-route stops</li>
                            <li>• Airport parking beyond initial pickup window (if applicable)</li>
                          </ul>
                        </div>
                      </div>
                    )}

                    <label className="bg-sky-50/90 hover:bg-sky-100/80 border-t border-sky-200 px-5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer transition">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={hasCarrier}
                          onChange={e => setLuggageCarrierMap(prev => ({ ...prev, [vId]: e.target.checked }))}
                          className="rounded border-sky-400 text-[#0284C7] focus:ring-[#0284C7] cursor-pointer"
                        />
                        <Luggage className="w-4 h-4 text-[#0284C7]" />
                        <span>Cab with Luggage Carrier @ ₹{breakdown.luggageCarrierFee}</span>
                      </span>
                      {hasCarrier && (
                        <span className="text-[11px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          Added (+₹{breakdown.luggageCarrierFee}) ✓
                        </span>
                      )}
                    </label>
                  </div>
                );
              };

              if (selectedCategory === 'RELATED') {
                return (
                  <div className="space-y-6">
                    {/* MAIN SECTION: ONLY THE CAR SELECTED IN FORM */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm sm:text-base font-black text-[#0F2A5A]">
                            Selected Vehicle for Your Trip ({matchedFormVehicles.length > 0 ? getCleanCarTitle(matchedFormVehicles[0]) : 'Matched Cab'})
                          </h3>
                          <p className="text-xs text-slate-500">
                            Showing only your selected car category from the booking form
                          </p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        {matchedFormVehicles.map(veh => renderSelectCarCard(veh, true))}
                      </div>
                    </div>

                    {/* SECONDARY SECTION AFTERWARDS: OTHER AVAILABLE VEHICLES IN FLEET */}
                    {otherAvailableVehicles.length > 0 && (
                      <div className="pt-4 border-t-2 border-dashed border-sky-200 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50 border border-sky-200 rounded-xl px-4 py-3">
                          <div>
                            <h3 className="text-sm font-black text-[#0F2A5A]">
                              Other Available Vehicles in SJT Fleet ({otherAvailableVehicles.length} Available)
                            </h3>
                            <p className="text-[11px] text-slate-600">
                              All other commercial cabs, SUVs, Tempo Travellers &amp; Buses available for your trip
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowOtherFleetBelow(!showOtherFleetBelow)}
                            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-sky-100 border border-sky-300 text-xs font-bold text-[#0284C7] cursor-pointer transition"
                          >
                            {showOtherFleetBelow ? 'Hide Other Vehicles ▲' : `Show All Available (${otherAvailableVehicles.length}) ▼`}
                          </button>
                        </div>

                        {showOtherFleetBelow && (
                          <div className="space-y-4">
                            {otherAvailableVehicles.map(veh => renderSelectCarCard(veh, false))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {filteredVehicles.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center bg-white">
                      <Car className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                      <p className="font-bold text-slate-700">No vehicles match this category filter.</p>
                    </div>
                  ) : (
                    filteredVehicles.map(veh => renderSelectCarCard(veh, false))
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* STAGE 2: SAVAARI REVIEW YOUR BOOKING & PART PAY / FULL PAY CHECKOUT (Matches Screenshot 1!) */}
        {!confirmedBooking && checkoutStep === 'REVIEW_BOOKING' && selectedVehicle && (() => {
          const vId = String(selectedVehicle._id || selectedVehicle.id);
          const breakdown = getVehicleFareBreakdown(selectedVehicle);
          const cleanTitle = getCleanCarTitle(selectedVehicle);
          const hasCarrier = Boolean(luggageCarrierMap[vId]);
          const carrierFee = hasCarrier ? breakdown.luggageCarrierFee : 0;
          const grossBeforeCoupon = breakdown.fare + carrierFee;
          const discountAmt = appliedCoupon ? appliedCoupon.discount : 0;
          const totalPayableAmount = Math.max(150, grossBeforeCoupon - discountAmt);
          const partPayAmount = Math.round(totalPayableAmount * 0.25);
          const balanceAfterPartPay = Math.max(0, totalPayableAmount - partPayAmount);

          const handleApplyCoupon = () => {
            const code = couponInput.trim().toUpperCase();
            if (!code) {
              setCouponMsg('Enter a coupon code (e.g. SJT5 or FIRST100).');
              return;
            }
            if (code === 'SJT5' || code === 'SAVE5') {
              const disc = Math.round(grossBeforeCoupon * 0.05);
              setAppliedCoupon({ code, discount: disc });
              setCouponMsg(`Applied ${code}: Saved ₹${disc} (5% OFF)!`);
            } else if (code === 'FIRST100') {
              const disc = Math.min(100, Math.round(grossBeforeCoupon * 0.2));
              setAppliedCoupon({ code, discount: disc });
              setCouponMsg(`Applied FIRST100: Saved ₹${disc}!`);
            } else if (code === 'SJT200' && grossBeforeCoupon >= 2000) {
              setAppliedCoupon({ code, discount: 200 });
              setCouponMsg('Applied SJT200: Saved ₹200!');
            } else {
              setCouponMsg('Invalid code. Try SJT5 (5% OFF), FIRST100, or SJT200.');
            }
          };

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN (7 Cols): Review Banner + Summary + Contact & Pickup Details + Inclusions */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-gradient-to-r from-[#29B6F6] to-[#0284C7] text-white font-black text-sm px-5 py-3 rounded-xl shadow-sm">
                  Review Your Booking
                </div>

                {/* Trip Summary Card (No Fuel Row, Clean Car Title) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-black text-[#0F2A5A] break-words min-w-0">
                      {pickup.trim() || 'Bangalore'} → {destination.trim() || 'Mysore'} <span className="text-xs sm:text-sm font-semibold text-slate-500">({getTripTypeLabel()})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('SELECT_CAR')}
                      className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Change Car
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div>Car Type: <strong className="text-slate-900">{cleanTitle}</strong></div>
                    <div>
                      Pickup Date: <strong className="text-slate-900">{journeyDate}, {pickupTime}</strong>
                      {' • '}
                      Kms Included: <strong className="text-slate-900">{breakdown.billableKm} kms</strong>
                    </div>
                  </div>
                </div>

                {/* Contact & Pickup Details Card (Screenshot 1) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
                  <h4 className="text-sm font-black text-[#0F2A5A]">Contact &amp; Pickup Details</h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name *</label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        placeholder="Full Name"
                        required
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-[#0284C7] focus:outline-none font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Mobile No. (+91) *</label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        placeholder="10-digit Mobile No."
                        required
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-[#0284C7] focus:outline-none font-semibold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-full sm:w-auto sm:flex-1 sm:min-w-[200px]">
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={e => setCustomerEmail(e.target.value)}
                        placeholder="Email ID (Optional)"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-[#0284C7] focus:outline-none font-semibold"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAltEmail(!showAltEmail)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${showAltEmail ? 'bg-[#0284C7] text-white border-[#0284C7]' : 'bg-sky-50 text-[#0284C7] border-sky-200 hover:bg-sky-100'}`}
                    >
                      + Alternate email
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGstFields(!showGstFields)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${showGstFields ? 'bg-[#0284C7] text-white border-[#0284C7]' : 'bg-sky-50 text-[#0284C7] border-sky-200 hover:bg-sky-100'}`}
                    >
                      + Add GST
                    </button>
                  </div>

                  {showAltEmail && (
                    <input
                      type="email"
                      value={alternateEmail}
                      onChange={e => setAlternateEmail(e.target.value)}
                      placeholder="Alternate Email ID for trip voucher"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-sky-200 bg-sky-50/50 focus:bg-white focus:ring-2 focus:ring-[#0284C7] focus:outline-none font-semibold"
                    />
                  )}

                  {showGstFields && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-sky-50 border border-sky-200">
                      <input
                        type="text"
                        value={gstCompany}
                        onChange={e => setGstCompany(e.target.value)}
                        placeholder="Registered Company Name"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-sky-200 bg-white focus:outline-none font-semibold"
                      />
                      <input
                        type="text"
                        value={gstNumber}
                        onChange={e => setGstNumber(e.target.value.toUpperCase())}
                        placeholder="15-Digit Company GSTIN"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-sky-200 bg-white font-mono uppercase focus:outline-none font-semibold"
                      />
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Pickup Location</label>
                      <input
                        type="text"
                        value={pickup}
                        onChange={e => setPickup(e.target.value)}
                        placeholder="Pickup street, house/building, locality"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-semibold"
                      />
                      {pickupGoogleMapsUrl && (
                        <div className="mt-1 flex items-center justify-between text-[10px] text-emerald-800 font-bold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          <span>GPS Exact Doorstep Coordinates Locked ({pickupLat?.toFixed(5)}°N, {pickupLng?.toFixed(5)}°E)</span>
                          <a href={pickupGoogleMapsUrl} target="_blank" rel="noreferrer" className="text-[#0284C7] hover:underline flex items-center gap-1">
                            View on Google Maps <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Exact Doorstep / Landmark Address</label>
                      <input
                        type="text"
                        value={exactAddress}
                        onChange={e => setExactAddress(e.target.value)}
                        placeholder="Flat / House No., Apartment / Gate, Landmark"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Drop Location</label>
                      <input
                        type="text"
                        value={destination}
                        onChange={e => setDestination(e.target.value)}
                        placeholder="Drop city or address"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* INCLUSIONS CARD (Exact Screenshot 1 Rows) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-800">INCLUSIONS</div>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-start gap-3">
                      <Navigation className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">{breakdown.billableKm} Km included</div>
                        <div className="text-slate-500">₹{breakdown.extraKmRate}/km will apply beyond the included kms</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <FileCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">Toll, tax and charges</div>
                        <div className="text-slate-500">Toll and state tax charges (₹{breakdown.tollCharges}) are included</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Users className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">Driver allowance</div>
                        <div className="text-slate-500">Driver food and stay charges are included</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Zap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">Fuel charges included</div>
                        <div className="text-slate-500">Fuel cost for your trip is included in the fare</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <CreditCard className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">GST included</div>
                        <div className="text-slate-500">5% GST (₹{breakdown.gstAmount}) is included in the fare</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Clock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-slate-900">Waiting time up to 45 mins for pickup</div>
                        <div className="text-slate-500">Extra charges apply after 45 mins of waiting</div>
                      </div>
                    </div>
                  </div>

                  {/* Exclusions Accordion */}
                  <div className="border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowExclusionsAccordion(!showExclusionsAccordion)}
                      className="w-full flex items-center justify-between text-xs font-black uppercase text-slate-700 cursor-pointer"
                    >
                      <span>EXCLUSIONS</span>
                      {showExclusionsAccordion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {showExclusionsAccordion && (
                      <ul className="mt-2 space-y-1 text-xs text-slate-600 pl-2">
                        <li>• Distance exceeding {breakdown.billableKm} km charged at ₹{breakdown.extraKmRate}/km</li>
                        <li>• Additional waiting beyond 45 mins or extra city detours not in route</li>
                        <li>• Special parking / entry fees at private resorts or hills</li>
                      </ul>
                    )}
                  </div>

                  {/* T&C Accordion */}
                  <div className="border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowTermsAccordion(!showTermsAccordion)}
                      className="w-full flex items-center justify-between text-xs font-bold text-[#0284C7] cursor-pointer"
                    >
                      <span>Read Terms and Conditions</span>
                      {showTermsAccordion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {showTermsAccordion && (
                      <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                        Free cancellation up to 1 hour before departure. 100% commercial Karnataka yellow-board cabs with reviewed driver KYC. Opening and closing odometer readings are shared on trip start and completion.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN (5 Cols): Free Cancellation + Payment Options (Part Pay 25% / Full Pay 100%) + Coupon + PROCEED + Fare Breakup */}
              <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Free cancellation till 1 hr of departure</span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-lg space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-base font-black text-[#0F2A5A]">Payment Options</h4>
                    {isLocalOrCityTrip() && (
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-black text-[#0284C7]">
                        Full Payment Only
                      </span>
                    )}
                  </div>

                  {/* Radio 1: Part Pay (Hidden on City Ride & Local 8hr/80km) */}
                  {!isLocalOrCityTrip() && (
                    <button
                      type="button"
                      onClick={() => setPaymentMode('PART_PAY')}
                      className={`w-full p-4 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                        paymentMode === 'PART_PAY'
                          ? 'border-[#0284C7] bg-sky-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          paymentMode === 'PART_PAY' ? 'border-[#0284C7]' : 'border-slate-300'
                        }`}>
                          {paymentMode === 'PART_PAY' && <span className="w-2 h-2 rounded-full bg-[#0284C7]" />}
                        </span>
                        <div>
                          <div className="text-sm font-black text-[#0F2A5A]">Part Pay</div>
                          <div className="text-[11px] text-slate-500">Pay 25% now and rest (₹{balanceAfterPartPay.toLocaleString('en-IN')}) to the driver</div>
                        </div>
                      </div>
                      <strong className="text-lg font-black text-[#0F2A5A] font-mono">
                        ₹{partPayAmount.toLocaleString('en-IN')}
                      </strong>
                    </button>
                  )}

                  {/* Radio 2: Full Pay (Only option on City Ride / Local, unlocks after ride ends) */}
                  {(() => {
                    const effectiveIsFullPay = isLocalOrCityTrip() || paymentMode === 'FULL_PAY';
                    return (
                      <button
                        type="button"
                        onClick={() => setPaymentMode('FULL_PAY')}
                        className={`w-full p-4 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                          effectiveIsFullPay
                            ? 'border-[#0284C7] bg-sky-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            effectiveIsFullPay ? 'border-[#0284C7]' : 'border-slate-300'
                          }`}>
                            {effectiveIsFullPay && <span className="w-2 h-2 rounded-full bg-[#0284C7]" />}
                          </span>
                          <div>
                            <div className="text-sm font-black text-[#0F2A5A]">Full Pay (100%)</div>
                            <div className="text-[11px] text-slate-500">
                              {isLocalOrCityTrip()
                                ? 'Pay full amount online via Razorpay or Cash/UPI once your Captain ends the ride'
                                : 'Full inclusive amount (Zero balance to driver)'}
                            </div>
                          </div>
                        </div>
                        <strong className="text-lg font-black text-[#0F2A5A] font-mono">
                          ₹{totalPayableAmount.toLocaleString('en-IN')}
                        </strong>
                      </button>
                    );
                  })()}

                  {/* Luggage Carrier Quick Toggle inside Checkout */}
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={hasCarrier}
                        onChange={e => setLuggageCarrierMap(prev => ({ ...prev, [vId]: e.target.checked }))}
                        className="rounded border-sky-400 text-[#0284C7]"
                      />
                      <span>Roof Luggage Carrier</span>
                    </span>
                    <span className="font-bold text-[#0284C7]">+₹{breakdown.luggageCarrierFee}</span>
                  </label>

                  {/* Coupon & Offers */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-[#0F2A5A]">Coupon &amp; Offers</label>
                      <button
                        type="button"
                        onClick={() => { setCouponInput('SJT5'); }}
                        className="text-[10px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                      >
                        Use SJT5 (5% OFF)
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={e => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="ENTER A COUPON"
                        className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-mono uppercase focus:outline-none focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-xs cursor-pointer"
                      >
                        APPLY
                      </button>
                    </div>
                    {couponMsg && (
                      <div className={`text-[11px] font-bold flex items-center justify-between ${appliedCoupon ? 'text-emerald-700' : 'text-amber-700'}`}>
                        <span>{couponMsg}</span>
                        {appliedCoupon && (
                          <button
                            type="button"
                            onClick={() => { setAppliedCoupon(null); setCouponMsg(''); setCouponInput(''); }}
                            className="text-red-500 underline text-[10px] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* PROCEED Orange CTA */}
                  <button
                    type="button"
                    disabled={submittingBooking}
                    onClick={handleRequestBooking}
                    className="w-full py-3.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-white font-black text-sm shadow-lg transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submittingBooking
                      ? 'CONFIRMING BOOKING…'
                      : isLocalOrCityTrip()
                        ? `CONFIRM BOOKING & LOCK FARE (Pay Full ₹${totalPayableAmount.toLocaleString('en-IN')} After Ride Ends)`
                        : `CONFIRM BOOKING & LOCK FARE (Pay ${paymentMode === 'FULL_PAY' ? `₹${totalPayableAmount.toLocaleString('en-IN')}` : `₹${partPayAmount.toLocaleString('en-IN')} Part Pay`} on Driver Accept)`}
                  </button>

                  {/* View Fare Break up Accordion */}
                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowFareBreakup(!showFareBreakup)}
                      className="w-full flex items-center justify-between text-xs font-bold text-[#0284C7] cursor-pointer py-1"
                    >
                      <span>View Fare Break up</span>
                      {showFareBreakup ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {showFareBreakup && (
                      <div className="mt-2 bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Base Cab Fare ({breakdown.billableKm} kms + Driver Bata)</span>
                          <span className="font-bold text-slate-800">₹{breakdown.baseFare.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Toll &amp; State Tax Charges (Included)</span>
                          <span className="font-bold text-slate-800">₹{breakdown.tollCharges.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>5% Commercial Cab GST (Included)</span>
                          <span className="font-bold text-slate-800">₹{breakdown.gstAmount.toLocaleString('en-IN')}</span>
                        </div>
                        {hasCarrier && (
                          <div className="flex justify-between text-slate-600">
                            <span>Roof Luggage Carrier</span>
                            <span className="font-bold text-slate-800">+₹{carrierFee}</span>
                          </div>
                        )}
                        {appliedCoupon && (
                          <div className="flex justify-between text-emerald-700 font-bold">
                            <span>Coupon ({appliedCoupon.code})</span>
                            <span>-₹{appliedCoupon.discount}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-slate-200 pt-1.5 font-black text-[#0F2A5A]">
                          <span>Total Inclusive Fare</span>
                          <span>₹{totalPayableAmount.toLocaleString('en-IN')}</span>
                        </div>
                        {(() => {
                          const effectiveIsPart = !isLocalOrCityTrip() && paymentMode === 'PART_PAY';
                          return (
                            <>
                              <div className="flex justify-between text-[11px] font-bold text-[#0284C7]">
                                <span>
                                  {effectiveIsPart
                                    ? 'Pay Now (25% Part Pay)'
                                    : isLocalOrCityTrip()
                                      ? 'Pay After Ride Ends (100% Full Pay)'
                                      : 'Pay Now (100% Full Pay)'}
                                </span>
                                <span>₹{(effectiveIsPart ? partPayAmount : totalPayableAmount).toLocaleString('en-IN')}</span>
                              </div>
                              {effectiveIsPart && (
                                <div className="flex justify-between text-[11px] text-slate-500">
                                  <span>Balance Due to Driver on Trip</span>
                                  <span>₹{balanceAfterPartPay.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </section>
        );
      })()}

      {/* ======================================================== */}
      {/* 4. EXCLUSIVE EVENT-BASED RENTALS & SERVICES (Tejas Style) */}
      {/* ======================================================== */}
      <section id="services-section" className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-extrabold text-[#ED1735] uppercase tracking-widest bg-red-50 px-3 py-1 rounded-full border border-red-200">
              Custom Fleet Packages Across South India
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-[#071B49] tracking-tight">
              Exclusive Event-Based Vehicle Rentals & Luxury Transportation Services
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              From corporate employee commuting to destination weddings and pilgrimage circuits, SJT Travels provides dedicated yellow-board commercial transport tailored to your schedule.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

            {/* Service 1: Corporate & Employee Transport */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <Building className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-blue-600 transition-colors">
                  Corporate & Employee Transport
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Point-to-point transport requests for teams in Electronic City, Manyata Tech Park, and Whitefield. Contact SJT to discuss recurring staff transport and billing; driver duty records are handled through the operations team.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Driver and vehicle documents reviewed by SJT</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Driver assignment status and direct driver contact</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Corporate invoice requests handled by SJT operations</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setTripType('LOCAL');
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-blue-50 text-blue-800 hover:bg-blue-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Book Corporate Transport</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Service 2: Wedding & VIP Delegations */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <HeartHandshake className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-amber-600 transition-colors">
                  Wedding & VIP Delegations
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Make your special celebrations unforgettable with coordinated fleets of Innova Crystas, luxury sedans, and air-conditioned Tempo Travellers for wedding guests, VIP dignitaries, and airport pickup convoys.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Uniformed chauffeurs experienced in VIP etiquette</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Coordinated multi-vehicle dispatch with supervisor</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Decorated bridal & groom luxury cars on request</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setTripType('ROUND_TRIP');
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Book Wedding Convoy</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Service 3: Outstation Holiday Getaways */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <Compass className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-emerald-600 transition-colors">
                  Outstation Holiday Getaways
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Explore Karnataka, Tamil Nadu, and Kerala hill stations in comfort. Special holiday packages for Coorg coffee homestays, Ooty tea gardens, Chikmagalur peaks, and Wayanad rainforests.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Experienced hill-station & ghat-section drivers</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Multi-day flexible sightseeing with driver allowance</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Pushback luxury seating with mobile charging ports</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setTripType('ROUND_TRIP');
                  setDestination('Coorg, Karnataka');
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Plan Outstation Holiday</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Service 4: Pilgrimage & Temple Circuits */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-rose-600 transition-colors">
                  Pilgrimage & Sacred Circuits
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Smooth spiritual journeys with your elders and family. Direct pilgrimage tours to Tirupati Balaji (VIP Sheegra Darshan assistance), Hampi UNESCO Heritage, Dharmasthala, and Kukke Subramanya.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Polite, family-friendly and pure-veg drivers</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Ample luggage space for puja offerings and prasad</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Inter-state permit handling for Andhra and Tamil Nadu</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setTripType('OUTSTATION');
                  setDestination('Tirupati, Andhra Pradesh');
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-rose-50 text-rose-800 hover:bg-rose-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Book Pilgrimage Tour</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Service 5: Kempegowda Airport Transfers */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <Plane className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-indigo-600 transition-colors">
                  Kempegowda Airport (T1 & T2) Transfers
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Request a pickup or drop between Bengaluru and Kempegowda International Airport (T1/T2). Add your flight number to the booking notes and contact SJT to coordinate schedule changes. Automated flight monitoring and guaranteed waiting periods are not currently available.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Server-calculated fare shown before you request a booking</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Driver details appear after a driver accepts</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Tolls, parking, and permits are payable at actuals</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setTripType('AIRPORT');
                  setDestination('Kempegowda International Airport (BLR)');
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-indigo-50 text-indigo-800 hover:bg-indigo-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Book Airport Transfer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Service 6: Educational & Industrial Group Buses */}
            <div className="bg-slate-50 hover:bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  <GraduationCap className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-[#071B49] group-hover:text-purple-600 transition-colors">
                  Educational & Group Tours
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Large group transport made seamless with 25-seater Mini Buses and 45/50-seater luxury air-suspension coaches. Ideal for school excursions, university seminars, and industrial factory visits.
                </p>
                <ul className="text-xs text-slate-500 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> RTO passenger safety fitness certified coaches</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> Full passenger group accidental insurance</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600 shrink-0" /> PA sound system, mic & emergency first aid onboard</li>
                </ul>
              </div>
              <button
                onClick={() => {
                  setPassengers(25);
                  document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-purple-50 text-purple-800 hover:bg-purple-600 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Book Group Coach</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 5. WHY CHOOSE SJT TRAVELS (Key Advantages) */}
      {/* ======================================================== */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-black text-[#ED1735] uppercase tracking-wider">
              The SJT Travel Advantage
            </span>
            <h2 className="text-3xl font-black text-[#071B49] tracking-tight">
              Why 10,000+ Travellers Choose SJT Across Karnataka
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-red-50 text-[#ED1735] rounded-2xl shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">100% Commercial Yellow-Board</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Zero private-white-board risk. Every vehicle is legally permitted by Karnataka RTO with valid fitness certificates, speed governors, and commercial passenger insurance.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">Driver Documents Reviewed</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Drivers submit identity, licence, and vehicle documents for SJT administrator review. Automated police or government-registry verification is not available.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl shrink-0">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">Pay Directly to Driver</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  No forced online advances. Book with complete peace of mind and pay your driver directly via Cash or UPI (GPay / PhonePe / Paytm) upon vehicle arrival or trip completion.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl shrink-0">
                <Navigation className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">Booking Status & Driver Contact</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Refresh your booking to check driver acceptance and see assigned driver details. Live vehicle GPS tracking and emergency dispatch are not currently available.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl shrink-0">
                <FileCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">Corporate Invoice Support</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Contact SJT operations about an invoice for your business trip. Instant GST invoice email delivery is not currently available through this website.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl shrink-0">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-[#071B49]">Booking Request & Driver Dispatch</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Your request is checked against eligible drivers. A trip is confirmed only after a driver accepts; if no driver is available, SJT operations will follow up.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 6. VERIFIED CUSTOMER REVIEWS (Google Ratings Style) */}
      {/* ======================================================== */}
      <section id="reviews-section" className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-black text-[#ED1735] uppercase tracking-wider">
                Real Customer Feedback
              </span>
              <h2 className="text-3xl font-black text-[#071B49] tracking-tight mt-1">
                What Our Customers Say About SJT Travels
              </h2>
            </div>

            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-2xl shrink-0">
              <div className="flex text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <span className="font-black text-sm text-slate-800">4.9 / 5.0</span>
              <span className="text-xs text-slate-500">• 2,840+ Reviews</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* Review 1 */}
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  "Booked a 17-seater Force Tempo Traveller for our 3-day family trip to Coorg and Madikeri. The vehicle was spotlessly clean, pushback seats were comfortable, and driver Ramesh Kumar drove safely through mountain hairpin curves. Highly recommended!"
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-xs text-[#071B49]">Ananth Narayan</h4>
                  <span className="text-[10px] text-slate-500">Bangalore to Coorg Holiday</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Verified Trip</span>
              </div>
            </div>

            {/* Review 2 */}
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  "Needed an urgent airport drop from Banashankari to KIA Terminal 2 at 3:30 AM for an international flight. The driver arrived 15 minutes before time in a clean Toyota Etios. No midnight surcharge drama, paid directly via UPI."
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-xs text-[#071B49]">Priya Sundaram</h4>
                  <span className="text-[10px] text-slate-500">Early Morning Airport Drop</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Verified Trip</span>
              </div>
            </div>

            {/* Review 3 */}
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  "We arranged 3 Innova Crystas and a 25-seater coach for our company offsite at Kabini jungle lodge. Punctuality was 100%, official GST invoice was emailed within hours, and the pricing was much more transparent than online aggregators."
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-xs text-[#071B49]">Vikramaditya Rao</h4>
                  <span className="text-[10px] text-slate-500">Corporate HR, Whitefield</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Corporate Client</span>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 7. TRUSTED BY LEADING CORPORATES & BRANDS */}
      {/* ======================================================== */}
      <section className="py-12 bg-slate-100/70 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-6">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
            Trusted by Leading Enterprises & Karnataka Tourism
          </span>
          <div className="flex items-center justify-center gap-8 md:gap-14 flex-wrap opacity-60 grayscale hover:grayscale-0 transition-all duration-300">
            <span className="font-black text-lg text-slate-700 tracking-tight">INFOSYS</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">WIPRO</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">TCS</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">FLIPKART</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">AMAZON</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">BOSCH</span>
            <span className="font-black text-lg text-slate-700 tracking-tight">KARNATAKA TOURISM</span>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 8. SJT CABS USER APP - LAUNCHING SOON BANNER */}
      {/* ======================================================== */}
      <section className="py-12 bg-gradient-to-b from-[#071B49] via-[#09225c] to-[#051336] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

          {/* Main Official Banner Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#030e2e] via-[#071B49] to-slate-900 border border-blue-500/40 p-4 sm:p-6 lg:p-8 shadow-2xl">
            <div className="flex flex-col lg:flex-row items-center gap-6">

              {/* Official Banner Image */}
              <div className="w-full lg:w-7/12 relative group overflow-hidden rounded-2xl shadow-2xl border border-blue-400/30 bg-blue-950/50">
                <img
                  src="/sjt_user_app_launching_soon.jpg"
                  alt="SJT Cabs User App Launching Soon"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto object-cover transform group-hover:scale-102 transition-transform duration-500"
                />
              </div>

              {/* Banner Details, Value Proposition & Notify Me */}
              <div className="w-full lg:w-5/12 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="bg-[#ED1735] text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-md flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                    <span>Launching Next Month End!</span>
                  </span>
                  <span className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Android & iOS App
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                    SJT Cabs User App <span className="text-[#00D4FF]">Coming Soon!</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                    Your SJT Cabs customer app for easy, reliable, and comfortable cab bookings across Karnataka. Book verified yellow-board commercial vehicles with zero commission and transparent per-km billing!
                  </p>
                </div>

                {/* 4 Feature Highlights from Banner */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-white/5 hover:bg-white/10 transition-colors rounded-xl border border-white/10 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0">
                      <Car className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs">Book Your Trip</div>
                      <div className="text-[10px] text-slate-300">Instant & Scheduled</div>
                    </div>
                  </div>

                  <div className="p-2.5 bg-white/5 hover:bg-white/10 transition-colors rounded-xl border border-white/10 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs">Track Status</div>
                      <div className="text-[10px] text-slate-300">Live Driver Dispatch</div>
                    </div>
                  </div>

                  <div className="p-2.5 bg-white/5 hover:bg-white/10 transition-colors rounded-xl border border-white/10 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-4 h-4 text-purple-400" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs">Contact Driver</div>
                      <div className="text-[10px] text-slate-300">Call / WhatsApp Direct</div>
                    </div>
                  </div>

                  <div className="p-2.5 bg-white/5 hover:bg-white/10 transition-colors rounded-xl border border-white/10 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4 text-amber-400" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs">Pay Driver Directly</div>
                      <div className="text-[10px] text-slate-300">Cash / Direct UPI</div>
                    </div>
                  </div>
                </div>

                {/* Pre-register Notification Form */}
                <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Bell className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
                    <span>Stay Tuned! Get Notified On Launch Day:</span>
                  </div>
                  {userAppNotified ? (
                    <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Thank you! We will notify you on WhatsApp as soon as the app goes live.</span>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (userAppPhone.trim()) {
                          setUserAppNotified(true);
                          confetti({ particleCount: 40, spread: 60 });
                        }
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="tel"
                        value={userAppPhone}
                        onChange={(e) => setUserAppPhone(e.target.value)}
                        placeholder="WhatsApp # (e.g. 98450 12345)"
                        className="flex-1 min-w-0 w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-400"
                        required
                      />
                      <button
                        type="submit"
                        className="px-3.5 sm:px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Notify Me</span>
                      </button>
                    </form>
                  )}
                  <p className="text-[10px] text-slate-400">
                    * Early subscribers receive exclusive ₹250 launch coupons for their first outstation ride.
                  </p>
                </div>

              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ======================================================== */}
      {/* 9. FREQUENTLY ASKED QUESTIONS (FAQ Accordion) */}
      {/* ======================================================== */}
      <section id="faq-section" className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

          <div className="text-center space-y-2">
            <span className="text-xs font-black text-[#ED1735] uppercase tracking-wider">
              Got Questions?
            </span>
            <h2 className="text-3xl font-black text-[#071B49] tracking-tight">
              Frequently Asked Questions (FAQs)
            </h2>
          </div>

          <div className="space-y-3">
            {[
              {
                q: 'How does payment work for SJT Cabs?',
                a: 'You do not need to pay online. After you submit a request, an eligible driver may accept it; if no driver is available, SJT operations will follow up. Once a driver accepts, pay that driver directly by cash or UPI after the service is provided.'
              },
              {
                q: 'What is the difference between Outstation One-Way and Round Trip?',
                a: 'Outstation One-Way is a direct drop from Bangalore to your destination with no return charges for select routes. Round Trip includes multi-day vehicle availability for local sightseeing and return journey, with driver allowance (bata) calculated based on the number of days.'
              },
              {
                q: 'Are tolls, parking, and state permits included in the quoted fare?',
                a: 'The quoted fare covers vehicle rental, fuel, and driver charges. Toll gate fees, parking slips, and inter-state border permits (for Tamil Nadu, Andhra Pradesh, Kerala) are payable at actual receipts directly during the trip.'
              },
              {
                q: 'What large-group vehicles are available for family and corporate trips?',
                a: 'We operate Force Tempo Travellers (12 & 17 seater luxury pushback), Mini Buses (25 seater), and Luxury Tourist Coaches (45 & 50 seater) equipped with air-conditioning, music systems, and luggage carriers.'
              },
              {
                q: 'Is air conditioning (AC) operational in hill station ghat roads?',
                a: 'Yes, AC is operational throughout the plains and highway journeys. In steep ghat climbs (such as Ooty Kalhatty ghats or Bababudangiri hills), AC may be intermittently paused for vehicle engine safety as per standard transport safety norms.'
              },
              {
                q: 'How and when will I receive driver and vehicle details?',
                a: 'After a driver accepts your request, their contact and vehicle details appear in your booking status. SMS and WhatsApp booking notifications are not currently available.'
              }
            ].map((faq, idx) => (
              <div
                key={idx}
                className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full p-4 text-left font-black text-sm text-[#071B49] flex items-center justify-between gap-4 cursor-pointer hover:text-[#ED1735] transition-colors"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? <ChevronUp className="w-4 h-4 shrink-0 text-[#ED1735]" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />}
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-xs text-slate-600 leading-relaxed border-t border-slate-200/50 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 10. POPULAR KARNATAKA ROUTES SEO DIRECTORY GRID */}
      {/* ======================================================== */}
      <section className="py-12 bg-slate-50 border-t border-slate-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <h3 className="font-black text-sm text-[#071B49] uppercase tracking-wider">
            Popular Karnataka & South India Routes
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-slate-500">
            <ul className="space-y-1.5">
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Mysuru, Karnataka'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Mysuru, Karnataka', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Mysuru Palace Cab</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Coorg, Karnataka'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Coorg, Karnataka', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Coorg Homestays</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Ooty, Tamil Nadu'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Ooty, Tamil Nadu', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Ooty Hill Station</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Chikmagalur, Karnataka'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Chikmagalur, Karnataka', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Chikmagalur Coffee Tour</button></li>
            </ul>

            <ul className="space-y-1.5">
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Tirupati, Andhra Pradesh'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Tirupati, Andhra Pradesh', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Tirupati Balaji Darshan</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Hampi, Karnataka'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Hampi, Karnataka', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Hampi Heritage Circuit</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Wayanad, Kerala'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Wayanad, Kerala', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Wayanad Rainforest</button></li>
              <li><button onClick={() => { const p = pickup.trim() || 'Bangalore, Karnataka'; setPickup(p); setDestination('Mangalore, Karnataka'); setTripType('OUTSTATION'); fetchQuotes('OUTSTATION', p, 'Mangalore, Karnataka', passengers); document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#ED1735] text-left cursor-pointer">Bangalore to Mangalore Coastal Drive</button></li>
            </ul>

            <ul className="space-y-1.5">
              <li><span className="font-bold text-slate-700">Tempo Traveller Rentals:</span></li>
              <li>Bangalore to Coorg 12-Seater Tempo</li>
              <li>Bangalore to Ooty 17-Seater Luxury Tempo</li>
              <li>Bangalore to Tirupati Group Pilgrim Tempo</li>
              <li>Corporate IT Shuttle Tempo Bangalore</li>
            </ul>

            <ul className="space-y-1.5">
              <li><span className="font-bold text-slate-700">Airport & Corporate Fleet:</span></li>
              <li>Bangalore Airport Pickups T1 & T2</li>
              <li>Whitefield IT Park Staff Shuttles</li>
              <li>Electronic City Employee Commute</li>
              <li>Wedding Convoy Rentals Bengaluru</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 11. CORPORATE ENTERPRISE FOOTER */}
      {/* ======================================================== */}
      <footer className="bg-[#051336] text-slate-300 pt-16 pb-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800/80">

            {/* Column 1: Brand & Credentials */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-white rounded-xl p-1.5 flex items-center justify-center shadow-lg">
                  <img src="/sjt_logo.png" alt="SJT Logo" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                </div>
                <div>
                  <h3 className="font-black text-lg tracking-tight text-white leading-tight">
                    SJT TOURS & TRAVELS
                  </h3>
                  <span className="text-[10px] font-bold text-[#ED1735] tracking-widest uppercase block">
                    PVT. LTD. • BENGALURU
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Karnataka Tourism Approved Commercial Passenger Transport Operator. Operating verified yellow-board commercial sedans, Innova Crystas, Tempo Travellers, and luxury coaches.
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>100% Commercial RTO Fleet</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>GSTIN: <strong className="font-mono text-white">29AAGCS9482F1Z8</strong></span>
                </div>
              </div>
            </div>

            {/* Column 2: Popular Outstation Routes */}
            <div className="space-y-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider border-l-2 border-[#ED1735] pl-2.5">
                Popular Outstation Routes
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Bangalore to Mysuru Palace</a></li>
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Bangalore to Coorg Homestays</a></li>
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Bangalore to Ooty Hill Station</a></li>
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Bangalore to Chikmagalur Estates</a></li>
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Bangalore to Tirupati Balaji Darshan</a></li>
                <li><a href="#booking-form" className="hover:text-white transition-colors flex items-center gap-1.5"><ArrowRight className="w-3 h-3 text-[#ED1735]" /> Kempegowda Airport Transfers (T1/T2)</a></li>
              </ul>
            </div>

            {/* Column 3: Fleet Portfolio */}
            <div className="space-y-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider border-l-2 border-blue-500 pl-2.5">
                Commercial Fleet Rates
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li className="flex justify-between items-center pb-1 border-b border-slate-800">
                  <span>Toyota Etios / Dzire (4+1)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹12 / km</span>
                </li>
                <li className="flex justify-between items-center pb-1 border-b border-slate-800">
                  <span>Maruti Ertiga (6+1)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹14 / km</span>
                </li>
                <li className="flex justify-between items-center pb-1 border-b border-slate-800">
                  <span>Innova Crysta (7+1)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹17 / km</span>
                </li>
                <li className="flex justify-between items-center pb-1 border-b border-slate-800">
                  <span>Tempo Traveller (12 Seater)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹24 / km</span>
                </li>
                <li className="flex justify-between items-center pb-1 border-b border-slate-800">
                  <span>Tempo Traveller (17 Seater)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹28 / km</span>
                </li>
                <li className="flex justify-between items-center">
                  <span>Luxury Tourist Bus (45 Seater)</span>
                  <span className="font-mono text-emerald-400 font-bold">₹42 / km</span>
                </li>
              </ul>
            </div>

            {/* Column 4: Central Dispatch Hotline */}
            <div className="space-y-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider border-l-2 border-emerald-500 pl-2.5">
                24x7 Central Dispatch
              </h4>
              <div className="space-y-2.5 text-xs text-slate-400">
                <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Emergency Booking Line</span>
                  <a href="tel:+919900975920" className="text-base font-black text-white font-mono flex items-center gap-1.5 hover:text-emerald-400 transition-colors">
                    <PhoneCall className="w-4 h-4 text-[#ED1735]" />
                    +91 99009 75920
                  </a>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Email Inquiries</span>
                  <a href="mailto:sjttravels2025@gmail.com" className="text-white font-mono hover:underline">
                    sjttravels2025@gmail.com
                  </a>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Head Office Address</span>
                  <p className="text-slate-300">
                    #142, 5th Main, Outer Ring Road, Near Silk Board, Bengaluru - 560068, Karnataka
                  </p>
                </div>
              </div>
            </div>

          </div>

          <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© 2026 <strong>SJT Tours & Travels Pvt. Ltd.</strong> All rights reserved. Commercial Road Passenger Transport Division.</p>
            <div className="flex gap-4">
              <span>RTO Yellow Board Approved</span>
              <span>•</span>
              <span>Commercial Passenger Insurance</span>
              <span>•</span>
              <span>GST Registered</span>
            </div>
          </div>
        </div>
      </footer>

      {/* WhatsApp Floating Contact Button */}
      <a
        href="https://wa.me/919900975920?text=Hello%20SJT%20Tours%20and%20Travels,%20I%20would%20like%20to%20book%20a%20cab"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-40 bg-[#25D366] hover:bg-[#20ba59] text-white p-4 rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-110 animate-bounce cursor-pointer"
        title="Chat on WhatsApp"
      >
        <MessageCircle className="w-6 h-6" />
      </a>

      {/* ======================================================== */}
      {/* LIVE CAB & LOCATION TRACKING MODAL */}
      {/* ======================================================== */}
      {trackingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-inner">
                  <Navigation className="w-5 h-5 text-blue-600 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#071B49]">Live Ride & Location Tracking</h3>
                  <p className="text-[11px] text-slate-500">Track chauffeur status, cab location and ride details</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setTrackingModalOpen(false); setTrackingResult(null); setTrackingError(''); }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tracking Search Form */}
            <form onSubmit={handleTrackBooking} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Booking Reference Code or Phone
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={trackingInputCode}
                    onChange={e => setTrackingInputCode(e.target.value)}
                    placeholder="e.g. SJT-654321 or 9900975920"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800 uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-500/20 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{trackingLoading ? 'Checking…' : 'Track'}</span>
                  </button>
                </div>
              </div>

              {trackingError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{trackingError}</span>
                </div>
              )}
            </form>

            {/* Tracking Result View */}
            {trackingResult && (
              <div className="mt-5 space-y-4 pt-4 border-t border-slate-100">
                {/* Status Pill */}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-500">
                    Ref: <strong className="text-slate-900">{trackingResult.booking_code}</strong>
                  </span>
                  <span className={`px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 ${trackingResult.status === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : trackingResult.status === 'IN_PROGRESS' || trackingResult.status === 'ASSIGNED'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                    }`}>
                    <span className="w-2 h-2 rounded-full bg-current animate-ping"></span>
                    {trackingResult.status === 'CONFIRMED' ? 'Awaiting Driver Acceptance' : trackingResult.status}
                  </span>
                </div>

                {trackingResult.admin_message && (
                  <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-black text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>SJT Operations Dispatch Notice</span>
                    </div>
                    <p className="text-slate-800 font-medium bg-white/80 p-2.5 rounded-xl border border-amber-200">
                      "{trackingResult.admin_message}"
                    </p>
                  </div>
                )}

                {/* Driver & Cab Details */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Assigned Chauffeur & Vehicle</span>
                  {trackingResult.assigned_driver_name ? (
                    <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm">
                          {trackingResult.assigned_driver_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <strong className="text-xs font-black text-slate-900 block">{trackingResult.assigned_driver_name}</strong>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {trackingResult.vehicle_name || 'Commercial Fleet'} • {trackingResult.vehicle_reg || 'KA Commercial'}
                          </span>
                        </div>
                      </div>
                      {trackingResult.assigned_driver_phone && (
                        <a
                          href={`tel:${trackingResult.assigned_driver_phone}`}
                          className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow"
                          title="Call Driver"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 font-medium">
                      Dispatching to nearest commercial verified captain in Karnataka...
                    </div>
                  )}
                </div>

                {/* Route & Google Maps Link */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Pickup Location</span>
                      <strong className="text-slate-800 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#ED1735] shrink-0" />
                        {trackingResult.pickup}
                      </strong>
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trackingResult.pickup)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Navigation className="w-3 h-3 text-blue-600" />
                      Google Maps
                    </a>
                  </div>

                  <div className="pt-2 border-t border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Drop Destination</span>
                    <strong className="text-slate-800 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {trackingResult.destination}
                    </strong>
                  </div>

                  {/* 4-Digit Passenger Start OTP Card (Rapido Style) */}
                  {trackingResult.start_otp && trackingResult.status === 'ASSIGNED' && (
                    <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-400 rounded-2xl p-3.5 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                          <span className="text-[11px] font-black text-amber-950 uppercase tracking-wider">
                            Start Ride OTP (Rapido Style)
                          </span>
                        </div>
                        <span className="text-[10px] font-black bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                          Tell Captain upon arrival
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <p className="text-[11px] text-slate-700 font-medium">
                          Share this 4-digit PIN with driver to start ride:
                        </p>
                        <div className="flex items-center gap-1 font-mono">
                          {String(trackingResult.start_otp).padStart(4, '0').slice(0, 4).split('').map((d: string, i: number) => (
                            <span key={i} className="w-8 h-10 bg-white border-2 border-amber-400 rounded-lg flex items-center justify-center shadow text-slate-900 font-mono font-black text-lg">
                              {d}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Completed Ride Summary */}
                  {trackingResult.status === 'COMPLETED' && (
                    <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Ride Completed Successfully
                        </span>
                        <span className="text-[10px] font-black bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full">
                          PAID IN FULL
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                        <div className="bg-white p-2 rounded-lg border border-emerald-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Actual Run</span>
                          <strong className="text-xs font-black text-emerald-800">{trackingResult.actual_km || 0} KM</strong>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-emerald-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Start Odo</span>
                          <strong className="text-xs font-mono font-black text-slate-700">{trackingResult.start_odometer || 'N/A'}</strong>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-emerald-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">End Odo</span>
                          <strong className="text-xs font-mono font-black text-slate-700">{trackingResult.end_odometer || 'N/A'}</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-medium">Journey Schedule:</span>
                    <strong className="text-slate-800">{trackingResult.journey_date} at {trackingResult.journey_time}</strong>
                  </div>

                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-medium">Quoted Fare:</span>
                    <strong className="text-emerald-700 font-mono font-black text-sm">₹{Number(trackingResult.quoted_amount).toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-medium">Payment status:</span>
                    <strong className="text-slate-800">{trackingResult.payment_status || 'PENDING'}</strong>
                  </div>
                  {trackingResult.assigned_driver_id ? (
                    <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-700">
                      Pay your assigned driver directly by cash or UPI. Outstanding: <strong>₹{Math.max(0, Number(trackingResult.balance_amount ?? (Number(trackingResult.quoted_amount) - Number(trackingResult.advance_paid || 0)))).toLocaleString('en-IN')}</strong>.
                      The app does not collect payment.
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                      No payment is due until a driver accepts this booking.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleTrackBooking()}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Refresh Live Status
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* OLA-STYLE OUTSTATION / AIRPORT INTERCEPT MODAL */}
      {/* Matches book.olacabs.com UI & Booking Flow */}
      {/* ======================================================== */}
      {switchPromptModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 text-center relative overflow-hidden animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
          >
            {/* Top pill badge */}
            <div className="flex justify-center mb-3">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${switchPromptModal.type === 'OUTSTATION'
                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                : switchPromptModal.type === 'AIRPORT'
                  ? 'bg-blue-100 text-blue-900 border border-blue-200'
                  : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                }`}>
                {switchPromptModal.type === 'OUTSTATION' ? '🚗 Outstation Corridor' : switchPromptModal.type === 'AIRPORT' ? '✈️ Airport Corridor' : '🏙️ Intra-City Drop'}
              </span>
            </div>

            {/* Title matching Ola: "Book Ola Outstation" */}
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {switchPromptModal.type === 'OUTSTATION'
                ? 'Book SJT Outstation'
                : switchPromptModal.type === 'AIRPORT'
                  ? 'Book Airport Transfer'
                  : 'Book City Ride'}
            </h3>

            {/* Message matching Ola: "Drop location is outside city limits. Continue booking Outstation instead?" */}
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed font-medium">
              {switchPromptModal.type === 'OUTSTATION'
                ? 'Drop location is outside city limits. Continue booking Outstation instead?'
                : switchPromptModal.type === 'AIRPORT'
                  ? 'Drop location is Kempegowda International Airport. Continue booking dedicated Airport Transfer package instead?'
                  : 'Drop location is within Bengaluru city limits. Switch to City Ride for lower per-km pricing?'}
            </p>

            {/* Route & Distance Preview pill */}
            {switchPromptModal.detectedDistanceKm && (
              <div className="mt-4 p-3 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between text-xs">
                <div className="text-left truncate pr-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Detected Route</span>
                  <span className="font-bold text-slate-800 truncate block">
                    {destination}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-black text-emerald-700 font-mono text-sm block">
                    ~{switchPromptModal.detectedDistanceKm} km
                  </span>
                  {switchPromptModal.detectedDurationText && (
                    <span className="text-[10px] text-slate-500 font-medium block">
                      {switchPromptModal.detectedDurationText}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Ola-style two-action button row */}
            <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSwitchPromptModal(null);
                  document.getElementById('customer-destination-location')?.focus();
                }}
                className="w-full py-3 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-98 text-slate-700 font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-xs"
              >
                Change Location
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = switchPromptModal.targetTripType;
                  setSwitchPromptModal(null);
                  setTripType(target);
                  fetchQuotes(target, pickup, destination, passengers);
                  document.getElementById('booking-results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="w-full py-3 px-3 rounded-xl bg-[#ED1735] hover:bg-[#c91029] active:scale-98 text-white font-extrabold text-xs sm:text-sm transition-all cursor-pointer shadow-lg shadow-red-500/25"
              >
                {switchPromptModal.type === 'OUTSTATION'
                  ? 'Change to Outstation'
                  : switchPromptModal.type === 'AIRPORT'
                    ? 'Change to Airport'
                    : 'Change to City Ride'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
