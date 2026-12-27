import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import PersonCard from '../components/PersonCard';
import { usePersons } from '../hooks/usePersons';

const FILTER_TABS = [
  { value: 'all', label: 'All' },
  { value: 'family', label: 'Family' },
  { value: 'friend', label: 'Friend' },
  { value: 'other', label: 'Other' },
];

export default function PersonsList() {
  const { persons, loading, error, refetch } = usePersons();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramCategory = searchParams.get('category');
  const categoryFilter = ['all', 'family', 'friend', 'other'].includes(paramCategory)
    ? paramCategory
    : 'all';

  const [query, setQuery] = useState('');

  const handleCategoryChange = (nextCategory) => {
    if (nextCategory === 'all') {
      const next = new URLSearchParams(searchParams);
      next.delete('category');
      setSearchParams(next, { replace: true });
    } else {
      setSearchParams({ category: nextCategory }, { replace: true });
    }
  };

  const counts = useMemo(() => {
    return {
      all: persons.length,
      family: persons.filter((p) => p.category === 'family').length,
      friend: persons.filter((p) => p.category === 'friend').length,
      other: persons.filter((p) => p.category === 'other').length,
    };
  }, [persons]);

  const filteredPersons = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return persons.filter((person) => {
      const matchesCategory = categoryFilter === 'all' || person.category === categoryFilter;
      const matchesName =
        !normalizedQuery || person.name.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesName;
    });
  }, [persons, query, categoryFilter]);

  const clearFilters = () => {
    setQuery('');
    handleCategoryChange('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            People
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse, search, and filter everyone in your directory.
          </p>
        </div>
        <Link to="/persons/new" className="btn-primary self-start sm:self-auto">
          <UserPlus className="h-4 w-4" />
          <span>Add Person</span>
        </Link>
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name..."
              aria-label="Search people by name"
              className="input-field pl-9 pr-9"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
            {FILTER_TABS.map(({ value, label }) => {
              const active = categoryFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleCategoryChange(value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                      active ? 'bg-indigo-500 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {counts[value]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={refetch} className="btn-secondary shrink-0">
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Loading directory...</span>
        </div>
      ) : persons.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Users className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Your directory is empty</h2>
          <p className="mt-1 text-sm text-slate-500">
            Add family members, friends, and other contacts to get started.
          </p>
          <Link to="/persons/new" className="btn-primary mt-5">
            <UserPlus className="h-4 w-4" />
            <span>Add Person</span>
          </Link>
        </div>
      ) : filteredPersons.length === 0 ? (
        <div className="card px-6 py-14 text-center">
          <p className="text-base font-semibold text-slate-900">No matching people found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try a different search term or reset the category filter.
          </p>
          <button type="button" onClick={clearFilters} className="btn-secondary mt-4">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPersons.map((person) => (
            <PersonCard key={person.id} person={person} />
          ))}
        </div>
      )}
    </div>
  );
}
