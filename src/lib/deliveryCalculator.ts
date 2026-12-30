import { supabase } from '@/lib/supabaseClient';

export interface DeliveryLocation {
  id: string;
  location_name: string;
  target_standard: string;
  delivery_fee: number;
}

export interface DeliveryEstimate {
  deliveryFee: number;
  estimatedDate: Date;
  estimatedLabel: string;
  isAddisAbaba: boolean;
}

export const SUPPORT_CONTACT = '0903207244';
const ADDIS_FEE = 200;
const OUTSIDE_ADDIS_FEE_PER_KG = 750;
const DEFAULT_OUTSIDE_ADDIS_FEE = 750;

const ADDIS_KEYWORDS = ['addis', 'addis ababa'];

function isAddisAbaba(location: string): boolean {
  const lower = location.toLowerCase().trim();
  return ADDIS_KEYWORDS.some((kw) => lower.includes(kw));
}

function parseDaysFromTarget(target: string): number {
  const match = target.match(/[Jj]\+\s*(\d+)/);
  return match ? parseInt(match[1], 10) : 1;
}

function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return result;
}

function getAddisEstimate(now: Date): { estimatedDate: Date; estimatedLabel: string } {
  const hours = now.getHours();

  if (hours < 12) {
    const d = new Date(now);
    d.setHours(18, 0, 0, 0);
    return { estimatedDate: d, estimatedLabel: 'Same day (before 6:00 PM)' };
  } else if (hours < 18) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    d.setHours(6, 0, 0, 0);
    return { estimatedDate: d, estimatedLabel: 'Tomorrow morning (by 6:00 AM)' };
  } else {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    d.setHours(18, 0, 0, 0);
    return { estimatedDate: d, estimatedLabel: 'Tomorrow afternoon (by 6:00 PM)' };
  }
}

let cachedLocations: DeliveryLocation[] | null = null;

async function fetchDeliveryLocations(): Promise<DeliveryLocation[]> {
  if (cachedLocations) return cachedLocations;
  const { data, error } = await supabase
    .from('delivery_locations')
    .select('*')
    .order('location_name');
  if (error) throw error;
  cachedLocations = (data || []) as DeliveryLocation[];
  return cachedLocations;
}

export function calculateDeliveryFee(locationName: string, weightKg?: number | null): number {
  if (isAddisAbaba(locationName)) return ADDIS_FEE;
  if (weightKg && weightKg > 0) return Math.round(weightKg * OUTSIDE_ADDIS_FEE_PER_KG);
  return DEFAULT_OUTSIDE_ADDIS_FEE;
}

export async function getDeliveryFee(locationName: string, weightKg?: number | null): Promise<number> {
  return calculateDeliveryFee(locationName, weightKg);
}

export async function getDeliveryEstimate(locationName: string, weightKg?: number | null): Promise<DeliveryEstimate | null> {
  const inAddis = isAddisAbaba(locationName);
  const fee = calculateDeliveryFee(locationName, weightKg);
  const now = new Date();

  if (inAddis) {
    const { estimatedDate, estimatedLabel } = getAddisEstimate(now);
    return {
      deliveryFee: fee,
      estimatedDate,
      estimatedLabel,
      isAddisAbaba: true,
    };
  }

  const estimatedDate = addWorkingDays(now, 3);
  const label = `Est. ${estimatedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} (J+3)`;

  return {
    deliveryFee: fee,
    estimatedDate,
    estimatedLabel: label,
    isAddisAbaba: false,
  };
}

export async function getAllDeliveryLocations(): Promise<DeliveryLocation[]> {
  return fetchDeliveryLocations();
}
