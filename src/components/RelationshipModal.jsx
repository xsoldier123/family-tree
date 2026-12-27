import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Link2, Loader2, X } from 'lucide-react';
import { createRelationshipRecord } from '../hooks/useRelationships';
import { getErrorMessage } from '../lib/formatters';

const MODAL_RELATION_OPTIONS = [
  { value: 'parent', label: 'Parent (selected person is this person’s parent)' },
  { value: 'child', label: 'Child (selected person is this person’s child)' },
  { value: 'spouse', label: 'Spouse (symmetric)' },
  { value: 'sibling', label: 'Sibling (symmetric)' },
  { value: 'friend', label: 'Friend (symmetric)' },
];

export default function RelationshipModal({
  open,
  currentPerson,
  allPersons = [],
  onClose,
  onSuccess,
}) {
  const [relationChoice, setRelationChoice] = useState('parent');
  const [otherPersonId, setOtherPersonId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const candidates = useMemo(
    () =>
      allPersons
        .filter((p) => p.id !== currentPerson?.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allPersons, currentPerson]
  );

  useEffect(() => {
    if (open) {
      setRelationChoice('parent');
      setOtherPersonId(candidates[0]?.id || '');
      setError(null);
      setSubmitting(false);
    }
  }, [open, candidates]);

  if (!open || !currentPerson) return null;

  const selectedOther = candidates.find((p) => p.id === otherPersonId);

  const previewText = () => {
    if (!selectedOther) return null;
    switch (relationChoice) {
      case 'parent':
        return `${selectedOther.name} will be added as a parent of ${currentPerson.name}.`;
      case 'child':
        return `${selectedOther.name} will be added as a child of ${currentPerson.name}.`;
      case 'spouse':
        return `${currentPerson.name} and ${selectedOther.name} will be linked as spouses.`;
      case 'sibling':
        return `${currentPerson.name} and ${selectedOther.name} will be linked as siblings.`;
      case 'friend':
        return `${currentPerson.name} and ${selectedOther.name} will be linked as friends.`;
      default:
        return null;
    }
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    if (!otherPersonId) {
      setError('Please select a person to link.');
      return;
    }

    // For "parent" in the DB: person_id = child, related_id = parent
    let personId = currentPerson.id;
    let relatedId = otherPersonId;
    let relationType = relationChoice;

    if (relationChoice === 'child') {
      personId = otherPersonId;
      relatedId = currentPerson.id;
      relationType = 'parent';
    }

    setSubmitting(true);
    try {
      await createRelationshipRecord({ personId, relatedId, relationType });
      if (onSuccess) {
        await onSuccess();
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add relationship.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-relationship-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <h3 id="add-relationship-title" className="text-base font-semibold text-slate-900">
                Add Relationship
              </h3>
              <p className="text-xs text-slate-500">Connect someone with {currentPerson.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {candidates.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-slate-600">
              Add at least one more person before creating a relationship.
            </p>
            <button type="button" onClick={onClose} className="btn-secondary mt-4">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="modal-relation-type" className="label-text">
                Relationship Type
              </label>
              <select
                id="modal-relation-type"
                value={relationChoice}
                onChange={(e) => setRelationChoice(e.target.value)}
                className="input-field"
              >
                {MODAL_RELATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="modal-other-person" className="label-text">
                Person
              </label>
              <select
                id="modal-other-person"
                value={otherPersonId}
                onChange={(e) => setOtherPersonId(e.target.value)}
                className="input-field"
              >
                {candidates.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} ({person.category})
                  </option>
                ))}
              </select>
            </div>

            {previewText() && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200/80">
                {previewText()}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'Saving...' : 'Save Relationship'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
