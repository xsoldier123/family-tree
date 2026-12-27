import { useCallback, useEffect, useState } from 'react';
import {
  isSupabaseConfigured,
  removePersonPhotoByUrl,
  supabase,
  supabaseConfigError,
} from '../lib/supabase';
import { getErrorMessage } from '../lib/formatters';

export async function fetchAllPersons() {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('persons')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data || [];
}

export async function fetchPersonById(id) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('persons')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function createPersonRecord(payload) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('persons')
    .insert([
      {
        name: payload.name.trim(),
        category: payload.category || 'family',
        birth_date: payload.birth_date || null,
        photo_url: payload.photo_url || null,
        notes: payload.notes ? payload.notes.trim() : null,
      },
    ])
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updatePersonRecord(id, payload) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('persons')
    .update({
      name: payload.name.trim(),
      category: payload.category || 'family',
      birth_date: payload.birth_date || null,
      photo_url: payload.photo_url || null,
      notes: payload.notes ? payload.notes.trim() : null,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function deletePersonRecord(person) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { error } = await supabase.from('persons').delete().eq('id', person.id);
  if (error) {
    throw error;
  }

  if (person.photo_url) {
    try {
      await removePersonPhotoByUrl(person.photo_url);
    } catch {
      // Deletion already succeeded in the database; ignore storage cleanup failure.
    }
  }
}

export function usePersons() {
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllPersons();
      setPersons(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load people.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPersons();
  }, [loadPersons]);

  return {
    persons,
    loading,
    error,
    refetch: loadPersons,
  };
}
