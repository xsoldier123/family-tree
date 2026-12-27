import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import { fetchAllPersons } from '../hooks/usePersons';
import {
  createRelationshipRecord,
  deleteRelationshipRecord,
  fetchAllRelationships,
} from '../hooks/useRelationships';
import {
  RELATION_META,
  RELATION_TYPES,
  formatDate,
  getErrorMessage,
} from '../lib/formatters';

export default function Relationships() {
  const [persons, setPersons] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [personA, setPersonA] = useState('');
  const [personB, setPersonB] = useState('');
  const [relationType, setRelationType] = useState('parent');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

  const [relationToDelete, setRelationToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [peopleData, relData] = await Promise.all([
        fetchAllPersons(),
        fetchAllRelationships(),
      ]);
      const sortedPeople = [...peopleData].sort((a, b) => a.name.localeCompare(b.name));
      setPersons(sortedPeople);
      setRelationships(relData);
      setPersonA((prev) => prev || sortedPeople[0]?.id || '');
      setPersonB((prev) => prev || sortedPeople[1]?.id || '');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load relationships.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const personsById = useMemo(() => {
    const map = new Map();
    for (const person of persons) {
      map.set(person.id, person);
    }
    return map;
  }, [persons]);

  const selectedPersonA = personsById.get(personA);
  const selectedPersonB = personsById.get(personB);

  const previewSentence = useMemo(() => {
    if (!selectedPersonA || !selectedPersonB || personA === personB) return null;
    if (relationType === 'parent') {
      return `${selectedPersonB.name} is the parent of ${selectedPersonA.name} (person_id = child, related_id = parent).`;
    }
    if (relationType === 'spouse') {
      return `${selectedPersonA.name} and ${selectedPersonB.name} are linked symmetrically as spouses.`;
    }
    if (relationType === 'sibling') {
      return `${selectedPersonA.name} and ${selectedPersonB.name} are linked symmetrically as siblings.`;
    }
    return `${selectedPersonA.name} and ${selectedPersonB.name} are linked symmetrically as friends.`;
  }, [selectedPersonA, selectedPersonB, personA, personB, relationType]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!personA || !personB) {
      setFormError('Please select both Person A and Person B.');
      return;
    }

    if (personA === personB) {
      setFormError('Please select two different people.');
      return;
    }

    setSubmitting(true);
    try {
      await createRelationshipRecord({
        personId: personA,
        relatedId: personB,
        relationType,
      });
      setFormSuccess('Relationship added successfully.');
      const updatedRelations = await fetchAllRelationships();
      setRelationships(updatedRelations);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to add relationship.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!relationToDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteRelationshipRecord(relationToDelete.id);
      setRelationships((prev) => prev.filter((row) => row.id !== relationToDelete.id));
      setRelationToDelete(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete relationship.'));
      setRelationToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const enrichedRelationships = useMemo(() => {
    return relationships
      .map((rel) => ({
        ...rel,
        source: personsById.get(rel.person_id),
        target: personsById.get(rel.related_id),
        meta: RELATION_META[rel.relation_type] || RELATION_META.friend,
      }))
      .filter((rel) => rel.source && rel.target);
  }, [relationships, personsById]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Relationships
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Link two people together to build your family tree and social graph.
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn-secondary self-start sm:self-auto">
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <section className="card p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Plus className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Add Relationship</h2>
            <p className="text-xs text-slate-500">
              For &ldquo;parent&rdquo;, Person A is the child and Person B is the parent. Spouse,
              sibling, and friend are symmetric.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading people...</span>
          </div>
        ) : persons.length < 2 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600">
              You need at least 2 people in your directory before creating a relationship.
            </p>
            <Link to="/persons/new" className="btn-primary mt-4">
              Add Person
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="rel-person-a" className="label-text">
                  {relationType === 'parent' ? 'Person A (Child)' : 'Person A'}
                </label>
                <select
                  id="rel-person-a"
                  value={personA}
                  onChange={(e) => {
                    setPersonA(e.target.value);
                    setFormSuccess(null);
                  }}
                  disabled={submitting}
                  className="input-field"
                >
                  {persons.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name} ({person.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rel-type" className="label-text">
                  Relationship Type
                </label>
                <select
                  id="rel-type"
                  value={relationType}
                  onChange={(e) => {
                    setRelationType(e.target.value);
                    setFormSuccess(null);
                  }}
                  disabled={submitting}
                  className="input-field"
                >
                  {RELATION_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rel-person-b" className="label-text">
                  {relationType === 'parent' ? 'Person B (Parent)' : 'Person B'}
                </label>
                <select
                  id="rel-person-b"
                  value={personB}
                  onChange={(e) => {
                    setPersonB(e.target.value);
                    setFormSuccess(null);
                  }}
                  disabled={submitting}
                  className="input-field"
                >
                  {persons.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name} ({person.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {previewSentence && (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                {previewSentence}
              </p>
            )}

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Link2 className="h-4 w-4" />
                )}
                <span>{submitting ? 'Linking...' : 'Add Relationship'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Existing Relationships</h2>
            <p className="text-xs text-slate-500">
              {enrichedRelationships.length}{' '}
              {enrichedRelationships.length === 1 ? 'link' : 'links'} recorded
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading relationships...</span>
          </div>
        ) : enrichedRelationships.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <Link2 className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-900">No relationships yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Use the form above to connect two people.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Person A
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Relationship
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Person B
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Added
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {enrichedRelationships.map((rel) => {
                  const isParent = rel.relation_type === 'parent';
                  return (
                    <tr key={rel.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="whitespace-nowrap px-6 py-3.5">
                        <Link
                          to={`/persons/${rel.source.id}`}
                          className="inline-flex items-center gap-2.5 font-medium text-slate-900 hover:text-indigo-700"
                        >
                          <Avatar name={rel.source.name} photoUrl={rel.source.photo_url} size="sm" />
                          <span>{rel.source.name}</span>
                        </Link>
                        {isParent && (
                          <span className="ml-2 text-xs text-slate-400">(child)</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${rel.meta.badgeClass}`}
                        >
                          {isParent ? (
                            <ArrowRight className="h-3 w-3" />
                          ) : (
                            <ArrowLeftRight className="h-3 w-3" />
                          )}
                          <span>{isParent ? 'child of' : rel.meta.label}</span>
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-3.5">
                        <Link
                          to={`/persons/${rel.target.id}`}
                          className="inline-flex items-center gap-2.5 font-medium text-slate-900 hover:text-indigo-700"
                        >
                          <Avatar name={rel.target.name} photoUrl={rel.target.photo_url} size="sm" />
                          <span>{rel.target.name}</span>
                        </Link>
                        {isParent && (
                          <span className="ml-2 text-xs text-slate-400">(parent)</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                        {formatDate(rel.created_at)}
                      </td>

                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setRelationToDelete(rel)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                          aria-label={`Delete relationship between ${rel.source.name} and ${rel.target.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(relationToDelete)}
        title="Delete Relationship?"
        message={
          relationToDelete
            ? `Remove the ${relationToDelete.relation_type} link between ${relationToDelete.source.name} and ${relationToDelete.target.name}?`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setRelationToDelete(null)}
      />
    </div>
  );
}
