import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Link2,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import {
  createPersonRecord,
  fetchAllPersons,
  fetchPersonById,
  updatePersonRecord,
} from '../hooks/usePersons';
import {
  createRelationshipRecord,
  deleteRelationshipRecord,
  fetchRelationshipsForPerson,
} from '../hooks/useRelationships';
import {
  MAX_PHOTO_SIZE_BYTES,
  removePersonPhotoByUrl,
  uploadPersonPhoto,
} from '../lib/supabase';
import {
  CATEGORY_OPTIONS,
  GENDER_OPTIONS,
  RELATION_META,
  getErrorMessage,
} from '../lib/formatters';

const LINK_TYPE_OPTIONS = [
  { value: 'parent', label: 'Parent' },
  { value: 'child', label: 'Child' },
  { value: 'spouse', label: 'Spouse' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'friend', label: 'Friend' },
];

export default function PersonForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('family');
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [notes, setNotes] = useState('');
  const [existingPhotoUrl, setExistingPhotoUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);

  // Relationships section state
  const [allPersons, setAllPersons] = useState([]);
  const [existingRelations, setExistingRelations] = useState([]);
  const [pendingLinks, setPendingLinks] = useState([]);
  const [linkType, setLinkType] = useState('parent');
  const [linkSearch, setLinkSearch] = useState('');
  const [selectedLinkPerson, setSelectedLinkPerson] = useState(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState(null);

  const [loadingRecord, setLoadingRecord] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadPeopleList() {
      try {
        const list = await fetchAllPersons();
        if (active) setAllPersons(list);
      } catch {
        // Directory lookup failure is handled cleanly by the main form load/submit.
      }
    }

    loadPeopleList();

    if (!isEditing) {
      setName('');
      setCategory('family');
      setGender('');
      setBirthDate('');
      setDeathDate('');
      setNotes('');
      setExistingPhotoUrl(null);
      setSelectedFile(null);
      setRemoveExistingPhoto(false);
      setExistingRelations([]);
      setPendingLinks([]);
      setSelectedLinkPerson(null);
      setLinkSearch('');
      setLinkError(null);
      setError(null);
      setLoadingRecord(false);
      return () => {
        active = false;
      };
    }

    async function loadPerson() {
      setLoadingRecord(true);
      setError(null);
      setSelectedFile(null);
      setRemoveExistingPhoto(false);
      setPendingLinks([]);
      setSelectedLinkPerson(null);
      setLinkSearch('');
      setLinkError(null);
      try {
        const [data, rels] = await Promise.all([
          fetchPersonById(id),
          fetchRelationshipsForPerson(id),
        ]);
        if (!active) return;
        setName(data.name || '');
        setCategory(data.category || 'family');
        setGender(data.gender || '');
        setBirthDate(data.birth_date || '');
        setDeathDate(data.death_date || '');
        setNotes(data.notes || '');
        setExistingPhotoUrl(data.photo_url || null);
        setExistingRelations(rels || []);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Could not load person details.'));
      } finally {
        if (active) setLoadingRecord(false);
      }
    }

    loadPerson();
    return () => {
      active = false;
    };
  }, [id, isEditing]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const personsById = useMemo(() => {
    const map = new Map();
    for (const p of allPersons) map.set(p.id, p);
    return map;
  }, [allPersons]);

  const displayedPhotoUrl = previewUrl || (!removeExistingPhoto ? existingPhotoUrl : null);

  const linkCandidates = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return allPersons
      .filter((person) => person.id !== id)
      .filter((person) => !q || person.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [allPersons, id, linkSearch]);

  const resolvedExistingLinks = useMemo(() => {
    if (!isEditing) return [];
    return existingRelations
      .map((rel) => {
        const isSubject = rel.person_id === id;
        const otherId = isSubject ? rel.related_id : rel.person_id;
        const otherPerson = personsById.get(otherId);
        let roleKey = rel.relation_type;
        if (rel.relation_type === 'parent') {
          roleKey = isSubject ? 'parent' : 'child';
        }
        return {
          id: rel.id,
          roleKey,
          meta: RELATION_META[roleKey] || RELATION_META.friend,
          otherPerson,
        };
      })
      .filter((item) => Boolean(item.otherPerson));
  }, [existingRelations, personsById, id, isEditing]);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP, or GIF).');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      setError('Image must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }

    setError(null);
    setSelectedFile(file);
    setRemoveExistingPhoto(false);
  }

  function handleRemovePhoto() {
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveExistingPhoto(true);
  }

  async function handleAddLink() {
    setLinkError(null);
    if (!selectedLinkPerson) {
      setLinkError('Search and select a person first.');
      return;
    }

    if (!isEditing) {
      const dup = pendingLinks.some(
        (item) => item.otherPerson.id === selectedLinkPerson.id && item.role === linkType
      );
      if (dup) {
        setLinkError('That link is already queued.');
        return;
      }
      setPendingLinks((prev) => [
        ...prev,
        { key: `${selectedLinkPerson.id}-${linkType}`, role: linkType, otherPerson: selectedLinkPerson },
      ]);
      setSelectedLinkPerson(null);
      setLinkSearch('');
      return;
    }

    // Edit mode: persist immediately
    let personId = id;
    let relatedId = selectedLinkPerson.id;
    let relationType = linkType;

    if (linkType === 'child') {
      personId = selectedLinkPerson.id;
      relatedId = id;
      relationType = 'parent';
    }

    setLinkBusy(true);
    try {
      const created = await createRelationshipRecord({ personId, relatedId, relationType });
      setExistingRelations((prev) => [created, ...prev]);
      setSelectedLinkPerson(null);
      setLinkSearch('');
    } catch (err) {
      setLinkError(getErrorMessage(err, 'Could not add relationship.'));
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleRemoveExistingLink(relId) {
    setLinkError(null);
    setLinkBusy(true);
    try {
      await deleteRelationshipRecord(relId);
      setExistingRelations((prev) => prev.filter((item) => item.id !== relId));
    } catch (err) {
      setLinkError(getErrorMessage(err, 'Could not remove relationship.'));
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    if (birthDate && deathDate && deathDate < birthDate) {
      setError('Death date cannot be earlier than birth date.');
      return;
    }

    setSubmitting(true);
    let uploadedUrl = null;

    try {
      let finalPhotoUrl = removeExistingPhoto ? null : existingPhotoUrl;

      if (selectedFile) {
        uploadedUrl = await uploadPersonPhoto(selectedFile);
        finalPhotoUrl = uploadedUrl;
      }

      const payload = {
        name: name.trim(),
        category,
        gender: gender || null,
        birth_date: birthDate || null,
        death_date: deathDate || null,
        photo_url: finalPhotoUrl,
        notes: notes.trim() || null,
      };

      if (isEditing) {
        await updatePersonRecord(id, payload);
      } else {
        const created = await createPersonRecord(payload);

        // Save any queued relationships for the newly created person
        for (const item of pendingLinks) {
          let personId = created.id;
          let relatedId = item.otherPerson.id;
          let relationType = item.role;
          if (item.role === 'child') {
            personId = item.otherPerson.id;
            relatedId = created.id;
            relationType = 'parent';
          }
          await createRelationshipRecord({ personId, relatedId, relationType });
        }
      }

      // Clean up replaced/removed old photo on best-effort basis
      if (isEditing && existingPhotoUrl && finalPhotoUrl !== existingPhotoUrl) {
        try {
          await removePersonPhotoByUrl(existingPhotoUrl);
        } catch {
          // Database update already succeeded; ignore storage cleanup failure.
        }
      }

      navigate('/persons');
    } catch (err) {
      if (uploadedUrl) {
        try {
          await removePersonPhotoByUrl(uploadedUrl);
        } catch {
          // Ignore secondary cleanup failure.
        }
      }
      setError(getErrorMessage(err, `Failed to ${isEditing ? 'update' : 'add'} person.`));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingRecord) {
    return (
      <div className="card flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        <span>Loading person...</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to={isEditing ? `/persons/${id}` : '/persons'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isEditing ? 'Back to Profile' : 'Back to People'}</span>
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {isEditing ? 'Edit Person' : 'Add New Person'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isEditing
            ? 'Update details, gender, dates, photo, notes, or linked relationships.'
            : 'Add a family member, friend, or contact and optionally link relationships right away.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={name || '?'} photoUrl={displayedPhotoUrl} size="xl" />
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Profile Photo</p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-secondary cursor-pointer">
                <Upload className="h-4 w-4" />
                <span>{displayedPhotoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={submitting}
                  className="sr-only"
                />
              </label>
              {displayedPhotoUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              PNG, JPG, WebP, or GIF up to 5 MB. Uploaded to Supabase Storage.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="person-name" className="label-text">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="person-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Sarah Rahman"
              disabled={submitting}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="person-category" className="label-text">
              Category
            </label>
            <select
              id="person-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={submitting}
              className="input-field"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="person-gender" className="label-text">
              Gender
            </label>
            <select
              id="person-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              disabled={submitting}
              className="input-field"
            >
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value || 'none'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="person-birth-date" className="label-text">
              Birth Date
            </label>
            <input
              id="person-birth-date"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              disabled={submitting}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="person-death-date" className="label-text">
              Death Date <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="person-death-date"
              type="date"
              value={deathDate}
              min={birthDate || undefined}
              onChange={(e) => setDeathDate(e.target.value)}
              disabled={submitting}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="person-notes" className="label-text">
              Notes
            </label>
            <textarea
              id="person-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Phone number, city, favorite memories, or anything worth remembering..."
              disabled={submitting}
              className="input-field resize-y"
            />
          </div>
        </div>

        {/* Inline Relationships Picker (Parent / Child / Spouse / Sibling / Friend) */}
        <div className="border-t border-slate-100 pt-6 space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Relationships</h2>
              <p className="text-xs text-slate-500">
                Search and link parents, children, spouses, siblings, or friends.
              </p>
            </div>
          </div>

          {linkError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{linkError}</span>
            </div>
          )}

          {allPersons.filter((p) => p.id !== id).length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
              Add another person first to link relationships.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="sm:w-36">
                <label htmlFor="form-link-type" className="label-text text-xs">
                  Link As
                </label>
                <select
                  id="form-link-type"
                  value={linkType}
                  onChange={(e) => setLinkType(e.target.value)}
                  disabled={submitting || linkBusy}
                  className="input-field py-2 text-xs"
                >
                  {LINK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative flex-1">
                <label htmlFor="form-link-search" className="label-text text-xs">
                  Search Person
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="form-link-search"
                    type="text"
                    value={selectedLinkPerson ? selectedLinkPerson.name : linkSearch}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                    onChange={(e) => {
                      setSelectedLinkPerson(null);
                      setLinkSearch(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Type a name to search..."
                    disabled={submitting || linkBusy}
                    className="input-field py-2 pl-8 pr-8 text-xs"
                  />
                  {(selectedLinkPerson || linkSearch) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLinkPerson(null);
                        setLinkSearch('');
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Clear selected person"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {searchFocused && !selectedLinkPerson && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    {linkCandidates.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-slate-500 text-center">
                        No matching person found
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {linkCandidates.map((person) => (
                          <li key={person.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setSelectedLinkPerson(person);
                                setLinkSearch(person.name);
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-indigo-50 transition-colors"
                            >
                              <Avatar name={person.name} photoUrl={person.photo_url} size="sm" />
                              <span className="truncate font-medium text-slate-900">
                                {person.name}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddLink}
                disabled={submitting || linkBusy || !selectedLinkPerson}
                className="btn-secondary py-2 text-xs shrink-0"
              >
                {linkBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Add Link</span>
              </button>
            </div>
          )}

          {/* Queued Links (New Person Mode) */}
          {!isEditing && pendingLinks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingLinks.map((item) => {
                const meta = RELATION_META[item.role] || RELATION_META.friend;
                return (
                  <span
                    key={item.key}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                  >
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                    <span className="font-medium text-slate-800">{item.otherPerson.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingLinks((prev) => prev.filter((row) => row.key !== item.key))
                      }
                      className="text-slate-400 hover:text-rose-600"
                      aria-label={`Remove queued link to ${item.otherPerson.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Existing Saved Links (Edit Mode) */}
          {isEditing && resolvedExistingLinks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {resolvedExistingLinks.map(({ id: relId, meta, otherPerson }) => (
                <span
                  key={relId}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                >
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                  <span className="font-medium text-slate-800">{otherPerson.name}</span>
                  <button
                    type="button"
                    disabled={linkBusy}
                    onClick={() => handleRemoveExistingLink(relId)}
                    className="text-slate-400 hover:text-rose-600 disabled:opacity-50"
                    aria-label={`Remove link to ${otherPerson.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link
            to={isEditing ? `/persons/${id}` : '/persons'}
            className="btn-secondary"
          >
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Person'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
