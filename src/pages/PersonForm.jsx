import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import {
  createPersonRecord,
  fetchPersonById,
  updatePersonRecord,
} from '../hooks/usePersons';
import {
  MAX_PHOTO_SIZE_BYTES,
  removePersonPhotoByUrl,
  uploadPersonPhoto,
} from '../lib/supabase';
import { CATEGORY_OPTIONS, getErrorMessage } from '../lib/formatters';

export default function PersonForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('family');
  const [birthDate, setBirthDate] = useState('');
  const [notes, setNotes] = useState('');
  const [existingPhotoUrl, setExistingPhotoUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);

  const [loadingRecord, setLoadingRecord] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isEditing) {
      setName('');
      setCategory('family');
      setBirthDate('');
      setNotes('');
      setExistingPhotoUrl(null);
      setSelectedFile(null);
      setRemoveExistingPhoto(false);
      setError(null);
      setLoadingRecord(false);
      return;
    }

    let active = true;
    async function loadPerson() {
      setLoadingRecord(true);
      setError(null);
      setSelectedFile(null);
      setRemoveExistingPhoto(false);
      try {
        const data = await fetchPersonById(id);
        if (!active) return;
        setName(data.name || '');
        setCategory(data.category || 'family');
        setBirthDate(data.birth_date || '');
        setNotes(data.notes || '');
        setExistingPhotoUrl(data.photo_url || null);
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

  const displayedPhotoUrl = previewUrl || (!removeExistingPhoto ? existingPhotoUrl : null);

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

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Name is required.');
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
        birth_date: birthDate || null,
        photo_url: finalPhotoUrl,
        notes: notes.trim() || null,
      };

      if (isEditing) {
        await updatePersonRecord(id, payload);
      } else {
        await createPersonRecord(payload);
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
      // Remove newly uploaded photo if database insert/update failed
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
            ? 'Update details, profile picture, or personal notes.'
            : 'Add a family member, friend, or contact to your directory.'}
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

          <div className="sm:col-span-2">
            <label htmlFor="person-notes" className="label-text">
              Notes
            </label>
            <textarea
              id="person-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Phone number, city, favorite memories, or anything worth remembering..."
              disabled={submitting}
              className="input-field resize-y"
            />
          </div>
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
