import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  GitFork,
  Heart,
  Loader2,
  RefreshCw,
  UserPlus,
  Users,
  UserRound,
  FolderOpen,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import { usePersons } from '../hooks/usePersons';
import { CATEGORY_META, formatDate } from '../lib/formatters';

export default function Dashboard() {
  const { persons, loading, error, refetch } = usePersons();

  const totalCount = persons.length;
  const familyCount = persons.filter((p) => p.category === 'family').length;
  const friendCount = persons.filter((p) => p.category === 'friend').length;
  const otherCount = persons.filter((p) => p.category === 'other').length;
  const recentPersons = persons.slice(0, 5);

  const stats = [
    {
      label: 'Total People',
      value: totalCount,
      icon: Users,
      iconBg: 'bg-indigo-50 text-indigo-600',
      accent: 'text-slate-900',
      href: '/persons',
    },
    {
      label: 'Family',
      value: familyCount,
      icon: Heart,
      iconBg: 'bg-violet-50 text-violet-600',
      accent: 'text-violet-700',
      href: '/persons?category=family',
    },
    {
      label: 'Friends',
      value: friendCount,
      icon: UserRound,
      iconBg: 'bg-emerald-50 text-emerald-600',
      accent: 'text-emerald-700',
      href: '/persons?category=friend',
    },
    {
      label: 'Others',
      value: otherCount,
      icon: FolderOpen,
      iconBg: 'bg-slate-100 text-slate-600',
      accent: 'text-slate-700',
      href: '/persons?category=other',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Keep track of your family members, friends, and connections in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/persons/new" className="btn-primary">
            <UserPlus className="h-4 w-4" />
            <span>Add Person</span>
          </Link>
          <Link to="/tree" className="btn-secondary">
            <GitFork className="h-4 w-4" />
            <span>View Family Tree</span>
          </Link>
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

      <section aria-label="Directory statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, iconBg, accent, href }) => (
          <Link
            key={label}
            to={href}
            className="card group p-5 transition-all hover:border-indigo-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">{label}</span>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg}`}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className={`text-3xl font-bold tracking-tight ${accent}`}>
                {loading ? '—' : value}
              </span>
              <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
            </div>
          </Link>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recently Added</h2>
            <p className="text-xs text-slate-500">The 5 most recently added people</p>
          </div>
          <Link
            to="/persons"
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading people...</span>
          </div>
        ) : recentPersons.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <Users className="h-6 w-6" />
            </span>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">No people yet</h3>
            <p className="mt-1 text-sm text-slate-500">
              Start building your directory by adding your first family member or friend.
            </p>
            <Link to="/persons/new" className="btn-primary mt-5">
              <UserPlus className="h-4 w-4" />
              <span>Add Person</span>
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentPersons.map((person) => {
              const category = CATEGORY_META[person.category] || CATEGORY_META.other;
              return (
                <li key={person.id}>
                  <Link
                    to={`/persons/${person.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <Avatar name={person.name} photoUrl={person.photo_url} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {person.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {person.birth_date
                            ? `Born ${formatDate(person.birth_date)}`
                            : `Added ${formatDate(person.created_at)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${category.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${category.dotClass}`} />
                        {category.label}
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-300" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
