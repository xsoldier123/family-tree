import { Link } from 'react-router-dom';
import { Calendar, ChevronRight } from 'lucide-react';
import Avatar from './Avatar';
import { CATEGORY_META, GENDER_META, formatDate } from '../lib/formatters';

export default function PersonCard({ person }) {
  const category = CATEGORY_META[person.category] || CATEGORY_META.other;
  const gender = GENDER_META[person.gender];

  return (
    <Link
      to={`/persons/${person.id}`}
      className="card group flex flex-col p-5 transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
    >
      <div className="flex items-start gap-4">
        <Avatar name={person.name} photoUrl={person.photo_url} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-base font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
              {person.name}
            </h3>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-500 transition-colors mt-1" />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${category.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${category.dotClass}`} />
              {category.label}
            </span>
            {gender && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${gender.badgeClass}`}
              >
                {gender.label}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <Calendar className="h-3.5 w-3.5 text-slate-400" />
        <span>
          {person.birth_date
            ? `Born ${formatDate(person.birth_date)}${person.death_date ? ' †' : ''}`
            : person.death_date
              ? `Died ${formatDate(person.death_date)}`
              : 'Birth date not set'}
        </span>
      </div>

      {person.notes && (
        <p className="mt-2 line-clamp-2 text-xs text-slate-500">{person.notes}</p>
      )}
    </Link>
  );
}
