import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Crosshair,
  Edit3,
  Eye,
  GitFork,
  Info,
  Loader2,
  Maximize2,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UserPlus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import { fetchAllPersons } from '../hooks/usePersons';
import { fetchAllRelationships } from '../hooks/useRelationships';
import { useFamilyTrees } from '../hooks/useFamilyTrees';
import { CARD_H, CARD_W, buildEgoTreeLayout } from '../lib/familyTreeLayout';
import { GENDER_META, getAgeLabel, getErrorMessage } from '../lib/formatters';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function TreeMemberCard({ node, isHighlighted, onSelectPerson }) {
  const { person, isFocus } = node;
  const ageLabel = getAgeLabel(person.birth_date, person.death_date);
  const genderStyle = GENDER_META[person.gender];
  const isDeceased = Boolean(person.death_date);
  const pointerStartRef = useRef(null);

  const draggedRef = useRef(false);

  const handlePointerDown = (e) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    draggedRef.current = false;
  };

  const handlePointerMove = (e) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx >= 8 || dy >= 8) {
      draggedRef.current = true;
    }
  };

  const handleClick = () => {
    const wasDragged = draggedRef.current;
    pointerStartRef.current = null;
    draggedRef.current = false;
    if (!wasDragged) {
      onSelectPerson(person.id);
    }
  };

  const borderClass = isFocus
    ? 'border-indigo-600 ring-2 ring-indigo-500/40 shadow-lg bg-indigo-50/40'
    : isHighlighted
      ? 'border-amber-500 ring-4 ring-amber-300/70 shadow-lg bg-amber-50/40'
      : genderStyle
        ? `${genderStyle.cardAccent} bg-white shadow-sm hover:shadow-md`
        : 'border-slate-200 hover:border-indigo-400 bg-white shadow-sm hover:shadow-md';

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onClick={handleClick}
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${CARD_W}px`,
        height: `${CARD_H}px`,
      }}
      className={`absolute flex flex-col items-center justify-center rounded-2xl border-2 px-3 py-2.5 text-center transition-all select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 ${borderClass} ${
        isDeceased && !isFocus ? 'opacity-90' : ''
      }`}
      aria-label={`View family tree centered on ${person.name}`}
    >
      <div className={isDeceased ? 'grayscale-[45%]' : ''}>
        <Avatar
          name={person.name}
          photoUrl={person.photo_url}
          size="md"
          className={
            isFocus
              ? 'ring-indigo-500'
              : genderStyle
                ? genderStyle.avatarRing
                : 'ring-white'
          }
        />
      </div>
      <span
        className={`mt-2 line-clamp-2 text-[13px] font-semibold leading-tight ${
          isFocus ? 'text-indigo-950' : 'text-slate-900'
        }`}
      >
        {person.name}
      </span>
      {ageLabel && (
        <span
          className={`mt-1 text-[11px] font-medium ${
            isDeceased ? 'text-slate-500' : 'text-slate-500'
          }`}
        >
          {ageLabel}
        </span>
      )}
    </button>
  );
}

export default function FamilyTree() {
  const [searchParams, setSearchParams] = useSearchParams();
  const focusParam = searchParams.get('focus');

  const [persons, setPersons] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const {
    trees,
    defaultTree,
    storageMode,
    loading: treesLoading,
    createTree,
    setDefaultTree,
    setDefaultForPerson,
    deleteTree,
  } = useFamilyTrees();

  const [focusId, setFocusId] = useState(focusParam || null);
  const [history, setHistory] = useState([]);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [highlightId, setHighlightId] = useState(null);

  // Direct search & locate state
  const [locateQuery, setLocateQuery] = useState('');
  const [locateOpen, setLocateOpen] = useState(false);

  // Save/manage named trees UI state
  const [showSaveTree, setShowSaveTree] = useState(false);
  const [newTreeName, setNewTreeName] = useState('');
  const [newTreeDefault, setNewTreeDefault] = useState(false);
  const [treeActionBusy, setTreeActionBusy] = useState(false);
  const [treeMessage, setTreeMessage] = useState(null);
  const [treeToDelete, setTreeToDelete] = useState(null);

  const viewportRef = useRef(null);
  const transformRef = useRef(null);
  const highlightTimerRef = useRef(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [peopleData, relData] = await Promise.all([
        fetchAllPersons(),
        fetchAllRelationships(),
      ]);
      setPersons(peopleData);
      setRelationships(relData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load family tree data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const personsById = useMemo(() => {
    const map = new Map();
    for (const person of persons) {
      map.set(person.id, person);
    }
    return map;
  }, [persons]);

  // Resolve initial focus person: ?focus param -> saved default tree -> first family person -> first person
  useEffect(() => {
    if (loading || treesLoading || persons.length === 0) return;

    if (focusParam && personsById.has(focusParam)) {
      setFocusId(focusParam);
      return;
    }

    if (focusId && personsById.has(focusId)) {
      return;
    }

    if (defaultTree?.root_person_id && personsById.has(defaultTree.root_person_id)) {
      setFocusId(defaultTree.root_person_id);
      return;
    }

    const firstFamily = persons.find((p) => p.category === 'family');
    setFocusId((firstFamily || persons[0]).id);
  }, [loading, treesLoading, persons, personsById, focusParam, focusId, defaultTree]);

  const layout = useMemo(() => {
    if (!focusId || !personsById.has(focusId)) {
      return { width: 640, height: 320, nodes: [], edges: [], focusNode: null };
    }
    return buildEgoTreeLayout(focusId, persons, relationships);
  }, [focusId, persons, personsById, relationships]);

  const visibleNodeIds = useMemo(() => new Set(layout.nodes.map((n) => n.id)), [layout.nodes]);

  const zoomToNode = useCallback((node, targetScale = 1.05, duration = 350) => {
    const wrapper = viewportRef.current;
    const api = transformRef.current;
    if (!wrapper || !api || !node) return;
    const vw = wrapper.clientWidth || 800;
    const vh = wrapper.clientHeight || 520;
    const scale = clamp(targetScale, 0.25, 2.2);
    const posX = vw / 2 - node.cx * scale;
    const posY = vh / 2 - node.cy * scale;
    api.setTransform(posX, posY, scale, duration, 'easeOutQuad');
  }, []);

  const fitTreeInView = useCallback(
    (duration = 350) => {
      const wrapper = viewportRef.current;
      const api = transformRef.current;
      if (!wrapper || !api || layout.nodes.length === 0) return;
      const vw = wrapper.clientWidth || 800;
      const vh = wrapper.clientHeight || 520;
      const pad = 48;
      const scaleX = (vw - pad) / layout.width;
      const scaleY = (vh - pad) / layout.height;
      const scale = clamp(Math.min(scaleX, scaleY), 0.25, 1.05);
      const posX = (vw - layout.width * scale) / 2;
      const posY = (vh - layout.height * scale) / 2;
      api.setTransform(posX, posY, scale, duration, 'easeOutQuad');
    },
    [layout]
  );

  // Auto-fit when focus changes (smoothly centers the active person's 5-gen tree)
  useEffect(() => {
    if (!layout.focusNode) return;
    const raf = requestAnimationFrame(() => {
      fitTreeInView(280);
    });
    return () => cancelAnimationFrame(raf);
  }, [focusId, layout.width, layout.height, layout.focusNode, fitTreeInView]);

  const flashHighlight = useCallback((personId) => {
    setHighlightId(personId);
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = setTimeout(() => {
      setHighlightId(null);
    }, 2000);
  }, []);

  const handleSelectPerson = useCallback(
    (nextId, pushHistory = true) => {
      if (!nextId || !personsById.has(nextId)) return;
      if (nextId === focusId) {
        if (layout.focusNode) {
          zoomToNode(layout.focusNode, 1.1, 350);
          flashHighlight(nextId);
        }
        return;
      }
      if (pushHistory && focusId) {
        setHistory((prev) => [...prev.slice(-19), focusId]);
      }
      setFocusId(nextId);
      setTreeMessage(null);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('focus', nextId);
      setSearchParams(nextParams, { replace: true });
    },
    [focusId, personsById, layout.focusNode, zoomToNode, flashHighlight, searchParams, setSearchParams]
  );

  const handleGoBack = () => {
    if (history.length === 0) return;
    const previousId = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    handleSelectPerson(previousId, false);
  };

  const handleGoToDefault = () => {
    if (!defaultTree?.root_person_id) return;
    handleSelectPerson(defaultTree.root_person_id, true);
  };

  const locateMatches = useMemo(() => {
    const q = locateQuery.trim().toLowerCase();
    if (!q) return [];
    const sorted = [...persons].filter((p) => p.name.toLowerCase().includes(q));
    // Put people currently visible in this tree first
    sorted.sort((a, b) => {
      const aVis = visibleNodeIds.has(a.id) ? 0 : 1;
      const bVis = visibleNodeIds.has(b.id) ? 0 : 1;
      if (aVis !== bVis) return aVis - bVis;
      return a.name.localeCompare(b.name);
    });
    return sorted.slice(0, 8);
  }, [locateQuery, persons, visibleNodeIds]);

  const handleLocatePick = (person) => {
    setLocateQuery('');
    setLocateOpen(false);
    const existingNode = layout.nodes.find((n) => n.id === person.id);
    if (existingNode) {
      zoomToNode(existingNode, 1.15, 400);
      flashHighlight(person.id);
    } else {
      handleSelectPerson(person.id, true);
    }
  };

  const focusPerson = focusId ? personsById.get(focusId) : null;
  const isCurrentDefault = Boolean(
    focusPerson && defaultTree?.root_person_id === focusPerson.id
  );

  const handleSetCurrentAsDefault = async () => {
    if (!focusPerson) return;
    setTreeActionBusy(true);
    setTreeMessage(null);
    try {
      await setDefaultForPerson(focusPerson);
      setTreeMessage({
        type: 'success',
        text: `${focusPerson.name} is now set as your default family tree.`,
      });
    } catch (err) {
      setTreeMessage({
        type: 'error',
        text: getErrorMessage(err, 'Could not update default family tree.'),
      });
    } finally {
      setTreeActionBusy(false);
    }
  };

  const handleSaveTreeSubmit = async (e) => {
    e.preventDefault();
    if (!focusPerson) return;
    setTreeActionBusy(true);
    setTreeMessage(null);
    try {
      await createTree({
        name: newTreeName.trim() || `${focusPerson.name}'s Family`,
        rootPersonId: focusPerson.id,
        isDefault: newTreeDefault || trees.length === 0,
      });
      setShowSaveTree(false);
      setNewTreeName('');
      setNewTreeDefault(false);
      setTreeMessage({
        type: 'success',
        text: `Saved tree centered on ${focusPerson.name}.`,
      });
    } catch (err) {
      setTreeMessage({
        type: 'error',
        text: getErrorMessage(err, 'Could not save family tree.'),
      });
    } finally {
      setTreeActionBusy(false);
    }
  };

  const handleConfirmDeleteTree = async () => {
    if (!treeToDelete) return;
    setTreeActionBusy(true);
    try {
      await deleteTree(treeToDelete.id);
      setTreeToDelete(null);
      setTreeMessage({ type: 'success', text: `Deleted "${treeToDelete.name}".` });
    } catch (err) {
      setTreeMessage({
        type: 'error',
        text: getErrorMessage(err, 'Could not delete tree.'),
      });
      setTreeToDelete(null);
    } finally {
      setTreeActionBusy(false);
    }
  };

  const handleSetSavedDefault = async (tree) => {
    setTreeActionBusy(true);
    try {
      await setDefaultTree(tree.id);
      if (tree.root_person_id && personsById.has(tree.root_person_id)) {
        handleSelectPerson(tree.root_person_id, true);
      }
      setTreeMessage({ type: 'success', text: `"${tree.name}" is now the default tree.` });
    } catch (err) {
      setTreeMessage({
        type: 'error',
        text: getErrorMessage(err, 'Could not change default tree.'),
      });
    } finally {
      setTreeActionBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Family Tree
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Showing 5 generations around the selected person. Click any card to re-center.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadData} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </button>
          <Link to="/persons/new" className="btn-primary">
            <UserPlus className="h-4 w-4" />
            <span>Add Person</span>
          </Link>
        </div>
      </div>

      {/* Saved / Multiple Family Trees Selector */}
      {persons.length > 0 && (
        <section className="card p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 mr-1">
                Trees:
              </span>
              {trees.length === 0 ? (
                <span className="text-xs text-slate-500">
                  No saved trees yet. Save the current person as your default tree.
                </span>
              ) : (
                trees.map((tree) => {
                  const isActive = tree.root_person_id === focusId;
                  return (
                    <div
                      key={tree.id}
                      className={`inline-flex items-center rounded-lg border text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPerson(tree.root_person_id, true)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5"
                      >
                        {tree.is_default && (
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        )}
                        <span>{tree.name}</span>
                      </button>
                      {!tree.is_default && (
                        <button
                          type="button"
                          onClick={() => handleSetSavedDefault(tree)}
                          disabled={treeActionBusy}
                          title="Set as default tree"
                          className="border-l border-slate-200/80 px-1.5 py-1.5 text-slate-400 hover:text-amber-500"
                          aria-label={`Set ${tree.name} as default tree`}
                        >
                          <Star className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setTreeToDelete(tree)}
                        disabled={treeActionBusy}
                        title="Delete saved tree"
                        className="border-l border-slate-200/80 px-1.5 py-1.5 text-slate-400 hover:text-rose-600"
                        aria-label={`Delete ${tree.name}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {focusPerson && (
              <div className="flex flex-wrap items-center gap-2">
                {!isCurrentDefault && (
                  <button
                    type="button"
                    onClick={handleSetCurrentAsDefault}
                    disabled={treeActionBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                  >
                    <Star className="h-3.5 w-3.5" />
                    <span>Set Default</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNewTreeName(`${focusPerson.name}'s Family`);
                    setNewTreeDefault(trees.length === 0);
                    setShowSaveTree((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>Save Tree</span>
                </button>
              </div>
            )}
          </div>

          {showSaveTree && focusPerson && (
            <form
              onSubmit={handleSaveTreeSubmit}
              className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={newTreeName}
                onChange={(e) => setNewTreeName(e.target.value)}
                placeholder="Tree name (e.g., Rahman Family)"
                className="input-field flex-1 bg-white"
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTreeDefault}
                  onChange={(e) => setNewTreeDefault(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Make default</span>
              </label>
              <div className="flex items-center gap-2 shrink-0">
                <button type="submit" disabled={treeActionBusy} className="btn-primary py-1.5 text-xs">
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setShowSaveTree(false)}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {storageMode === 'local' && (
            <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200/80">
              <Info className="h-3.5 w-3.5 shrink-0 text-slate-500 mt-0.5" />
              <span>
                Saved trees are stored on this device. Run{' '}
                <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
                  supabase/migration_v2.sql
                </code>{' '}
                in Supabase SQL Editor to sync saved trees across all devices.
              </span>
            </div>
          )}

          {treeMessage && (
            <div
              role={treeMessage.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                treeMessage.type === 'error'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {treeMessage.text}
            </div>
          )}
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadData} className="btn-secondary shrink-0">
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Main Interactive Tree Card */}
      <section className="card overflow-hidden">
        {/* Focus toolbar + Direct Search/Locate */}
        {focusPerson && !loading && (
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              )}

              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={focusPerson.name} photoUrl={focusPerson.photo_url} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {focusPerson.name}
                    </span>
                    {isCurrentDefault && (
                      <Star
                        className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500"
                        aria-label="Default tree"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {layout.nodes.length}{' '}
                    {layout.nodes.length === 1 ? 'person' : 'people'} shown (5-gen view)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 ml-1">
                {defaultTree && !isCurrentDefault && (
                  <button
                    type="button"
                    onClick={handleGoToDefault}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                    <span>Default</span>
                  </button>
                )}
                <Link
                  to={`/persons/${focusPerson.id}`}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Profile</span>
                </Link>
                <Link
                  to={`/persons/${focusPerson.id}/edit`}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Link>
              </div>
            </div>

            {/* Direct Search & Zoom-to-Locate */}
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={locateQuery}
                onFocus={() => setLocateOpen(true)}
                onBlur={() => setTimeout(() => setLocateOpen(false), 160)}
                onChange={(e) => {
                  setLocateQuery(e.target.value);
                  setLocateOpen(true);
                }}
                placeholder="Search & locate person..."
                aria-label="Search and locate a person in the tree"
                className="input-field py-1.5 pl-9 pr-8 text-xs"
              />
              {locateQuery && (
                <button
                  type="button"
                  onClick={() => setLocateQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {locateOpen && locateQuery.trim() && (
                <div className="absolute right-0 left-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                  {locateMatches.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-slate-500 text-center">
                      No matching person found
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {locateMatches.map((person) => {
                        const inTree = visibleNodeIds.has(person.id);
                        return (
                          <li key={person.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleLocatePick(person);
                              }}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-indigo-50 transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Avatar name={person.name} photoUrl={person.photo_url} size="sm" />
                                <span className="truncate font-medium text-slate-900">
                                  {person.name}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  inTree
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {inTree ? 'Locate' : 'Open Tree'}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading family tree...</span>
          </div>
        ) : persons.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <GitFork className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Add family members first
            </h2>
            <p className="mt-1 mx-auto max-w-md text-sm text-slate-500">
              Add people and link their parents, spouses, or children to visualize an interactive
              5-generation family tree.
            </p>
            <Link to="/persons/new" className="btn-primary mt-5">
              <UserPlus className="h-4 w-4" />
              <span>Add First Person</span>
            </Link>
          </div>
        ) : (
          <div
            ref={viewportRef}
            className="relative h-[68vh] min-h-[440px] max-h-[760px] w-full overflow-hidden bg-slate-50"
            style={{
              backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            <TransformWrapper
              ref={transformRef}
              initialScale={0.9}
              minScale={0.25}
              maxScale={2.2}
              limitToBounds={false}
              centerOnInit={false}
              wheel={{ step: 0.12 }}
              doubleClick={{ disabled: true }}
              onTransformed={(_ref, state) => {
                const nextPct = Math.round(state.scale * 100);
                setZoomPercent((prev) => (prev === nextPct ? prev : nextPct));
              }}
            >
              {({ zoomIn, zoomOut }) => (
                <>
                  {/* Floating Zoom & Locate Controls */}
                  <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-1.5 sm:flex-row sm:items-center rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-md backdrop-blur">
                    <button
                      type="button"
                      onClick={() => zoomOut(0.2, 220)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                      title="Zoom out"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="min-w-[44px] text-center text-xs font-semibold text-slate-700 tabular-nums">
                      {zoomPercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => zoomIn(0.2, 220)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                      title="Zoom in"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <div className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" />
                    <button
                      type="button"
                      onClick={() => fitTreeInView(350)}
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      title="Fit whole tree in view"
                      aria-label="Fit tree in view"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Fit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (layout.focusNode) {
                          zoomToNode(layout.focusNode, 1.15, 380);
                          flashHighlight(layout.focusNode.id);
                        }
                      }}
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      title="Direct zoom to selected person"
                      aria-label="Direct zoom to center person"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Locate</span>
                    </button>
                  </div>

                  {/* Subtle Interaction Hint */}
                  <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden md:block rounded-lg border border-slate-200/80 bg-white/85 px-2.5 py-1 text-[11px] text-slate-500 backdrop-blur">
                    Drag to pan &middot; Scroll / pinch to zoom &middot; Tap any card to focus
                  </div>

                  <TransformComponent
                    wrapperStyle={{ width: '100%', height: '100%', touchAction: 'none' }}
                    contentStyle={{ width: `${layout.width}px`, height: `${layout.height}px` }}
                  >
                    <div
                      className="relative"
                      style={{ width: `${layout.width}px`, height: `${layout.height}px` }}
                    >
                      {/* Orthogonal SVG Connectors (no relationship text labels) */}
                      <svg
                        width={layout.width}
                        height={layout.height}
                        className="pointer-events-none absolute inset-0"
                        aria-hidden="true"
                      >
                        <g transform={`translate(${layout.offsetX}, ${layout.offsetY})`}>
                          {layout.edges.map((edge) => {
                            const stroke =
                              edge.tone === 'spouse'
                                ? '#f43f5e'
                                : edge.tone === 'union'
                                  ? '#6366f1'
                                  : '#94a3b8';
                            const strokeWidth = edge.tone === 'default' ? 2 : 2.25;
                            return (
                              <path
                                key={edge.id}
                                d={edge.d}
                                fill="none"
                                stroke={stroke}
                                strokeWidth={strokeWidth}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity={edge.tone === 'spouse' ? 0.7 : 0.85}
                              />
                            );
                          })}
                        </g>
                      </svg>

                      {/* Person Cards (Avatar, Name, Age only — no birth date, no relationship text) */}
                      {layout.nodes.map((node) => (
                        <TreeMemberCard
                          key={node.id}
                          node={node}
                          isHighlighted={highlightId === node.id}
                          onSelectPerson={(id) => handleSelectPerson(id, true)}
                        />
                      ))}
                    </div>
                  </TransformComponent>
                </>
              )}
            </TransformWrapper>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(treeToDelete)}
        title="Delete Saved Tree?"
        message={
          treeToDelete
            ? `Remove "${treeToDelete.name}" from your saved trees list? No people or relationships will be deleted.`
            : ''
        }
        confirmLabel="Remove Tree"
        loading={treeActionBusy}
        onConfirm={handleConfirmDeleteTree}
        onCancel={() => setTreeToDelete(null)}
      />
    </div>
  );
}
