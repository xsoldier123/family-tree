import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  GitFork,
  Link2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import RelationshipModal from '../components/RelationshipModal';
import {
  deletePersonRecord,
  fetchAllPersons,
  fetchPersonById,
} from '../hooks/usePersons';
import {
  deleteRelationshipRecord,
  fetchRelationshipsForPerson,
} from '../hooks/useRelationships';
import {
  CATEGORY_META,
  GENDER_META,
  RELATION_META,
  calculateAge,
  formatDate,
  getErrorMessage,
} from '../lib/formatters';

export default function PersonDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [person, setPerson] = useState(null);
  const [allPersons, setAllPersons] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showDeletePerson, setShowDeletePerson] = useState(false);
  const [deletingPerson, setDeletingPerson] = useState(false);
  const [showAddRelation, setShowAddRelation] = useState(false);
  const [relationToDelete, setRelationToDelete] = useState(null);
  const [deletingRelation, setDeletingRelation] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [personData, peopleList, personRelations] = await Promise.all([
        fetchPersonById(id),
        fetchAllPersons(),
        fetchRelationshipsForPerson(id),
      ]);
      setPerson(personData);
      setAllPersons(peopleList);
      setRelationships(personRelations);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load this person profile.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const personsById = useMemo(() => {
    const map = new Map();
    for (const item of allPersons) {
      map.set(item.id, item);
    }
    return map;
  }, [allPersons]);

  const resolvedRelationships = useMemo(() => {
    return relationships
      .map((rel) => {
        const isSubject = rel.person_id === id;
        const otherId = isSubject ? rel.related_id : rel.person_id;
        const otherPerson = personsById.get(otherId);
        let roleKey = rel.relation_type;

        if (rel.relation_type === 'parent') {
          // Schema rule: person_id = child, related_id = parent
          roleKey = isSubject ? 'parent' : 'child';
        }

        return {
          id: rel.id,
          roleKey,
          roleMeta: RELATION_META[roleKey] || RELATION_META.friend,
          otherPerson,
        };
      })
      .filter((item) => Boolean(item.otherPerson));
  }, [relationships, personsById, id]);

  async function handleConfirmDeletePerson() {
    if (!person) return;
    setDeletingPerson(true);
    setError(null);
    try {
      await deletePersonRecord(person);
      navigate('/persons');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete person.'));
      setShowDeletePerson(false);
    } finally {
      setDeletingPerson(false);
    }
  }

  async function handleConfirmDeleteRelation() {
    if (!relationToDelete) return;
    setDeletingRelation(true);
    setError(null);
    try {
      await deleteRelationshipRecord(relationToDelete.id);
      setRelationships((prev) => prev.filter((item) => item.id !== relationToDelete.id));
      setRelationToDelete(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete relationship.'));
      setRelationToDelete(null);
    } finally {
      setDeletingRelation(false);
    }
  }

  if (loading) {
    return (
      <div className="card flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        <span>Loading profile...</span>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="space-y-4">
        <Link
          to="/persons"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to People</span>
        </Link>
        <div className="card p-10 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Person not found</h1>
          <p className="mt-1 text-sm text-slate-500">
            {error || 'This record may have been removed or the link is invalid.'}
          </p>
          <Link to="/persons" className="btn-primary mt-5">
            Return to Directory
          </Link>
        </div>
      </div>
    );
  }

  const category = CATEGORY_META[person.category] || CATEGORY_META.other;
  const genderMeta = GENDER_META[person.gender];
  const age = calculateAge(person.birth_date, person.death_date);

  return (
    <div className="space-y-6">
      <Link
        to="/persons"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to People</span>
      </Link>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <section className="card p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={person.name} photoUrl={person.photo_url} size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {person.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${category.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${category.dotClass}`} />
                  {category.label}
                </span>
                {genderMeta && (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${genderMeta.badgeClass}`}
                  >
                    {genderMeta.label}
                  </span>
                )}
                {person.death_date && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                    Deceased
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>
                    {person.birth_date
                      ? `${formatDate(person.birth_date)}${
                          person.death_date ? ` – ${formatDate(person.death_date)}` : ''
                        }${age !== null ? ` (${age} yrs)` : ''}`
                      : person.death_date
                        ? `Died ${formatDate(person.death_date)}`
                        : 'Birth date not set'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span>Added {formatDate(person.created_at)}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link to={`/tree?focus=${person.id}`} className="btn-secondary">
              <GitFork className="h-4 w-4" />
              <span>Tree</span>
            </Link>
            <Link to={`/persons/${person.id}/edit`} className="btn-secondary">
              <Edit3 className="h-4 w-4" />
              <span>Edit</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowDeletePerson(true)}
              className="btn-danger"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-6">
          <h2 className="text-sm font-semibold text-slate-900">Notes</h2>
          {person.notes ? (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {person.notes}
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-400 italic">No notes added yet.</p>
          )}
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Relationships</h2>
              <p className="text-xs text-slate-500">
                {resolvedRelationships.length}{' '}
                {resolvedRelationships.length === 1 ? 'connection' : 'connections'} linked to{' '}
                {person.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddRelation(true)}
            className="btn-primary self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add Relationship</span>
          </button>
        </div>

        {resolvedRelationships.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No relationships recorded yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Link {person.name} to parents, children, spouses, siblings, or friends.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {resolvedRelationships.map(({ id: relId, roleMeta, otherPerson }) => (
              <li
                key={relId}
                className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50 transition-colors"
              >
                <Link
                  to={`/persons/${otherPerson.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3.5"
                >
                  <Avatar name={otherPerson.name} photoUrl={otherPerson.photo_url} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-700">
                      {otherPerson.name}
                    </p>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${roleMeta.badgeClass}`}
                    >
                      {roleMeta.label}
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    setRelationToDelete({
                      id: relId,
                      otherName: otherPerson.name,
                      roleLabel: roleMeta.label,
                    })
                  }
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                  aria-label={`Remove ${roleMeta.label} relationship with ${otherPerson.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <RelationshipModal
        open={showAddRelation}
        currentPerson={person}
        allPersons={allPersons}
        onClose={() => setShowAddRelation(false)}
        onSuccess={loadData}
      />

      <ConfirmDialog
        open={showDeletePerson}
        title={`Delete ${person.name}?`}
        message="This will permanently remove this person and all of their linked relationships."
        confirmLabel="Delete Person"
        loading={deletingPerson}
        onConfirm={handleConfirmDeletePerson}
        onCancel={() => setShowDeletePerson(false)}
      />

      <ConfirmDialog
        open={Boolean(relationToDelete)}
        title="Remove Relationship?"
        message={
          relationToDelete
            ? `Remove the ${relationToDelete.roleLabel.toLowerCase()} link between ${person.name} and ${relationToDelete.otherName}?`
            : ''
        }
        confirmLabel="Remove"
        loading={deletingRelation}
        onConfirm={handleConfirmDeleteRelation}
        onCancel={() => setRelationToDelete(null)}
      />
    </div>
  );
}
