import { calculateRoute, calculateRouteSync, RouteInfo } from './distanceService';

export type FareQuote = {
  vehicle_id: string;
  vehicle_name: string;
  car_label?: string;
  seats: number;
  category?: string;
  image?: string;
  reg_number?: string;
  distance_km: number;
  billable_km: number;
  estimated_days: number;
  base_fare: number;
  running_fare: number;
  airport_fee: number;
  driver_allowance: number;
  toll_charges?: number;
  gst_amount?: number;
  charges_and_taxes?: number;
  discount_percent?: number;
  mrp_fare?: number;
  luggage_carrier_fee?: number;
  part_pay_amount?: number;
  full_pay_amount?: number;
  extra_km_rate?: number;
  extra_hour_rate?: number;
  package_hours?: number;
  package_km?: number;
  tolls_and_parking: string;
  fare: number;
  rate_note: string;
  city_drop_fare?: number;
  is_outstation_route?: boolean;
};

const apiBase = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? `${window.location.protocol}//${window.location.hostname}:5000`
  : '');

// Savaari-Calibrated Commercial Fleet Catalog (Car categories only - no fuel tags or model clutter)
export const VEHICLES_DATA = [
  { id: 'etios', name: '4 Seater Sedan AC Cab', seats: 4, category: 'Sedans', image: '/etios.jpg', discountPct: 9, carrierFee: 149, cityPerKm: 12, localPkg: 2199, airportPkg: 1399, oneWayRate: 13.35, oneWayMin: 1850, outstationRate: 13.5, postLimitRate: 18, minKm: 250, bata: 400 },
  { id: 'ertiga', name: '6 Seater MUV / SUV AC Cab', seats: 6, category: 'Ertiga MPV', image: '/ertiga.jpg', discountPct: 23, carrierFee: 199, cityPerKm: 15, localPkg: 2799, airportPkg: 1799, oneWayRate: 19.193, oneWayMin: 2550, outstationRate: 16.5, postLimitRate: 21, minKm: 250, bata: 450 },
  { id: 'innova', name: '7 Seater Executive MPV AC Cab', seats: 7, category: 'Innova Crysta / Hycross', image: '/innova.jpg', discountPct: 32, carrierFee: 249, cityPerKm: 18, localPkg: 3499, airportPkg: 2399, oneWayRate: 25.51, oneWayMin: 3300, outstationRate: 19.5, postLimitRate: 22, minKm: 300, bata: 500 },
  { id: 'hycross', name: '6 Seater Premium MPV AC Cab', seats: 6, category: 'Innova Crysta / Hycross', image: '/hycross.jpg', discountPct: 32, carrierFee: 249, cityPerKm: 22, localPkg: 4399, airportPkg: 2999, oneWayRate: 25.793, oneWayMin: 3450, outstationRate: 22.5, postLimitRate: 22, minKm: 300, bata: 550 },
  { id: 'tempo', name: '12 Seater Tempo Traveller AC', seats: 12, category: 'Tempo Travellers', image: '/tempo.jpg', discountPct: 18, carrierFee: 299, cityPerKm: 24, localPkg: 4500, airportPkg: 3500, oneWayRate: 28, oneWayMin: 4200, outstationRate: 24, postLimitRate: 24, minKm: 300, bata: 600 },
  { id: 'tempo17', name: '17 Seater Tempo Traveller AC', seats: 17, category: 'Tempo Travellers', image: '/tempo17.jpg', discountPct: 18, carrierFee: 349, cityPerKm: 28, localPkg: 6500, airportPkg: 4500, oneWayRate: 32, oneWayMin: 5200, outstationRate: 28, postLimitRate: 28, minKm: 350, bata: 700 },
  { id: 'minibus', name: '25 Seater Mini Bus AC', seats: 25, category: 'Tempo Travellers', image: '/minibus.jpg', discountPct: 15, carrierFee: 499, cityPerKm: 34, localPkg: 8500, airportPkg: 6500, oneWayRate: 38, oneWayMin: 6800, outstationRate: 34, postLimitRate: 34, minKm: 350, bata: 800 },
  { id: 'bus', name: '45 Seater Luxury Coach AC', seats: 45, category: 'Coach Buses', image: '/bus.jpg', discountPct: 15, carrierFee: 499, cityPerKm: 42, localPkg: 12000, airportPkg: 9500, oneWayRate: 45, oneWayMin: 8500, outstationRate: 42, postLimitRate: 42, minKm: 400, bata: 1000 }
];

function calculateDays(startDate?: string, endDate?: string): number {
  if (!startDate || !endDate) return 1;
  try {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff + 1);
  } catch {
    return 1;
  }
}

// Client-side pricing calculator for 100% reliable local & Vercel execution
export function calculateClientSideQuotes(input: {
  pickup: string;
  destination: string;
  tripType: string;
  passengers: number;
  journeyDate?: string;
  returnDate?: string;
  routeInfo?: RouteInfo;
}) {
  const normTripType = input.tripType.toUpperCase();
  const route = input.routeInfo || calculateRouteSync(input.pickup, input.destination, input.tripType);
  const distanceKm = route.distanceKm;
  const isIntercity = route.isOutstation || distanceKm > 45;
  const days = calculateDays(input.journeyDate, input.returnDate);

  const quotes: FareQuote[] = VEHICLES_DATA.map(v => {
    let baseFare = 2199;
    let runningFare = 0;
    let driverAllowance = 0;
    let rateNote = '';
    let billableKm = Math.max(60, Math.round(distanceKm));
    let tollCharges = 0;

    if (normTripType === 'POINT_TO_POINT') {
      if (isIntercity) {
        runningFare = Math.round(distanceKm * v.cityPerKm);
        driverAllowance = v.bata;
        baseFare = runningFare + driverAllowance;
        billableKm = distanceKm;
        tollCharges = Math.max(150, Math.round(distanceKm * 2.5));
        rateNote = `${billableKm} km • Driver bata, Toll & 5% GST included`;
      } else {
        const minBase = v.seats <= 4 ? 150 : v.seats <= 6 ? 220 : v.seats <= 7 ? 280 : 500;
        runningFare = Math.max(minBase, Math.round(distanceKm * v.cityPerKm));
        driverAllowance = 0;
        baseFare = runningFare;
        billableKm = distanceKm;
        rateNote = `₹${v.cityPerKm}/km (City drop) + 5% GST`;
      }
    } else if (normTripType === 'LOCAL') {
      baseFare = v.localPkg;
      runningFare = v.localPkg;
      driverAllowance = 0;
      billableKm = 80;
      tollCharges = v.seats <= 4 ? 60 : v.seats <= 6 ? 75 : 90;
      rateNote = `8 hrs / 80 km included • Post limit: ₹${v.postLimitRate}/km`;
    } else if (normTripType === 'AIRPORT') {
      baseFare = v.airportPkg;
      runningFare = v.airportPkg;
      driverAllowance = 0;
      billableKm = Math.max(40, Math.round(distanceKm));
      tollCharges = v.seats <= 4 ? 120 : v.seats <= 6 ? 125 : 135;
      rateNote = 'KIA Airport Transfer • Expressway Toll & 5% GST included';
    } else if (normTripType === 'ROUND_TRIP') {
      const roundTripActualKm = distanceKm * 2;
      const minRequiredKm = days * v.minKm;
      billableKm = Math.max(roundTripActualKm, minRequiredKm);
      runningFare = Math.round(billableKm * v.outstationRate);
      driverAllowance = days * v.bata;
      baseFare = runningFare + driverAllowance;
      tollCharges = Math.max(250, Math.round(distanceKm * 2.2 * days));
      rateNote = `${billableKm} kms included (${days} day${days > 1 ? 's' : ''}) • Driver bata, Toll & 5% GST included`;
    } else {
      billableKm = Math.max(60, Math.round(distanceKm));
      baseFare = Math.max(v.oneWayMin, Math.round(billableKm * v.oneWayRate));
      driverAllowance = v.bata;
      runningFare = Math.max(0, baseFare - driverAllowance);
      const perKmToll = v.id === 'ertiga' ? 3.13 : (v.id === 'innova' || v.id === 'hycross') ? 2.662 : 2.64;
      tollCharges = Math.max(180, Math.round(billableKm * perKmToll));
      rateNote = `${billableKm} kms included • Post limit: ₹${v.postLimitRate}/km • Toll & 5% GST included`;
    }

    const gstAmount = Math.round(baseFare * 0.05);
    const chargesAndTaxes = tollCharges + gstAmount;
    const totalFare = baseFare + chargesAndTaxes;
    const mrpFare = Math.round(baseFare / (1 - v.discountPct / 100));

    return {
      vehicle_id: v.id,
      vehicle_name: v.name,
      car_label: v.name,
      seats: v.seats,
      category: v.category,
      image: v.image,
      distance_km: distanceKm,
      billable_km: billableKm,
      estimated_days: days,
      base_fare: baseFare,
      running_fare: runningFare,
      airport_fee: normTripType === 'AIRPORT' ? tollCharges : 0,
      driver_allowance: driverAllowance,
      toll_charges: tollCharges,
      gst_amount: gstAmount,
      charges_and_taxes: chargesAndTaxes,
      discount_percent: v.discountPct,
      mrp_fare: mrpFare,
      luggage_carrier_fee: v.carrierFee,
      part_pay_amount: Math.round(totalFare * 0.25),
      full_pay_amount: totalFare,
      extra_km_rate: v.postLimitRate,
      extra_hour_rate: v.seats <= 4 ? 200 : v.seats <= 7 ? 250 : 400,
      package_hours: normTripType === 'LOCAL' ? 8 : undefined,
      package_km: normTripType === 'LOCAL' ? 80 : undefined,
      tolls_and_parking: `Toll, state taxes & 5% GST included (+₹${chargesAndTaxes})`,
      fare: totalFare,
      rate_note: rateNote,
      city_drop_fare: totalFare,
      is_outstation_route: isIntercity
    };
  });

  return {
    distance_km: distanceKm,
    distance_range: route.distanceRange,
    duration_seconds: route.durationSeconds,
    duration_text: route.durationText,
    route_via: route.routeVia,
    is_outstation_route: isIntercity,
    outstation_detected: isIntercity,
    available_driver_count: 5,
    driver_availability_status: 'Commercial drivers available on this route',
    quotes
  };
}

export async function getFareQuotes(input: {
  pickup: string;
  destination: string;
  tripType: string;
  passengers: number;
  journeyDate?: string;
  returnDate?: string;
}): Promise<{ 
  distance_km: number; 
  distance_range?: string;
  duration_seconds?: number;
  duration_text?: string;
  route_via?: string;
  is_outstation_route?: boolean;
  outstation_detected?: boolean;
  available_driver_count: number; 
  driver_availability_status?: string; 
  quotes: FareQuote[];
}> {
  // First calculate accurate road route
  const routeInfo = await calculateRoute(input.pickup, input.destination, input.tripType);

  try {
    const response = await fetch(`${apiBase}/api/fare/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...input, 
        trip_type: input.tripType,
        journey_date: input.journeyDate,
        return_date: input.returnDate,
        distance_km: routeInfo.distanceKm,
        duration_text: routeInfo.durationText,
        route_via: routeInfo.routeVia
      })
    });
    if (response.ok) {
      const result = await response.json();
      if (result && Array.isArray(result.quotes) && result.quotes.length > 0) {
        return {
          ...result,
          distance_km: result.distance_km || routeInfo.distanceKm,
          distance_range: result.distance_range || routeInfo.distanceRange,
          duration_text: result.duration_text || routeInfo.durationText,
          route_via: result.route_via || routeInfo.routeVia,
          is_outstation_route: (result.distance_km || routeInfo.distanceKm) > 45 || result.is_outstation_route
        };
      }
    }
  } catch {
    // Fall back to synchronized client calculation
  }

  return calculateClientSideQuotes({ ...input, routeInfo });
}
