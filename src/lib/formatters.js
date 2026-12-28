import { isSupabaseConfigured, supabaseConfigError } from './supabase';

export const CATEGORY_OPTIONS = [
  { value: 'family', label: 'Family' },
  { value: 'friend', label: 'Friend' },
  { value: 'other', label: 'Other' },
];

export const CATEGORY_META = {
  family: {
    label: 'Family',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  friend: {
    label: 'Friend',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  other: {
    label: 'Other',
    badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-500',
  },
};

export const RELATION_TYPES = [
  {
    value: 'parent',
    label: 'Parent',
    symmetric: false,
    description: 'Person A is the child, Person B is the parent.',
  },
  {
    value: 'spouse',
    label: 'Spouse',
    symmetric: true,
    description: 'Mutual spouse/partner relationship.',
  },
  {
    value: 'sibling',
    label: 'Sibling',
    symmetric: true,
    description: 'Mutual sibling relationship.',
  },
  {
    value: 'friend',
    label: 'Friend',
    symmetric: true,
    description: 'Mutual friendship relationship.',
  },
];

export const RELATION_META = {
  parent: {
    label: 'Parent',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
  },
  child: {
    label: 'Child',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  },
  spouse: {
    label: 'Spouse',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  },
  sibling: {
    label: 'Sibling',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  },
  friend: {
    label: 'Friend',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  },
};

const AVATAR_PALETTES = [
  'bg-indigo-100 text-indigo-700',
  'bg-violet-100 text-violet-700',
  'bg-sky-100 text-sky-700',
  'bg-teal-100 text-teal-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
];

export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getAvatarColor(name) {
  const text = name || '';
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

/**
 * Formats an ISO date string (YYYY-MM-DD) without timezone shifting.
 */
export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function calculateAge(dateStr) {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return null;
  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]);
  const birthDay = Number(match[3]);
  const today = new Date();
  let age = today.getFullYear() - birthYear;
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();
  if (currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay)) {
    age -= 1;
  }
  return age >= 0 && age <= 150 ? age : null;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!isSupabaseConfigured) {
    return supabaseConfigError;
  }

  if (!error) return fallback;
  const message = typeof error === 'string' ? error : error.message || '';

  if (message.toLowerCase().includes('failed to fetch') || message.toLowerCase().includes('networkerror')) {
    return 'Unable to reach Supabase. Check your internet connection and verify VITE_SUPABASE_URL in .env.';
  }

  if (error.code === '42P01') {
    return 'Database tables are missing. Run supabase/schema.sql in the Supabase SQL Editor first.';
  }

  if (error.code === '42501' || message.toLowerCase().includes('row-level security')) {
    return 'Permission denied by Row Level Security. Verify the anon RLS and storage policies from supabase/schema.sql.';
  }

  if (error.code === '23505') {
    return 'This relationship already exists.';
  }

  if (message.toLowerCase().includes('invalid api key')) {
    return 'Supabase rejected the API key. Check VITE_SUPABASE_ANON_KEY in .env (do not use NEXT_PUBLIC_ prefixes), then restart the dev server or rebuild.';
  }

  if (message.toLowerCase().includes('bucket not found')) {
    return 'Storage bucket "photos" was not found. Create a public bucket named "photos" in Supabase Storage or run supabase/schema.sql.';
  }

  return message || fallback;
}
