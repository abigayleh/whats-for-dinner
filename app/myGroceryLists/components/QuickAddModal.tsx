"use client";

import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

import Dropdown from '../../../components/Dropdown/Dropdown';
import AppModal from '../../../components/Modal/Modal';
import { useAutoGrowTextareas } from '../../hooks/useAutoGrowTextareas';
import { useQuickAddItems, type QuickAddItem } from '../../hooks/useQuickAddItems';
import { GROCERY_CATEGORIES } from '../../utils/groceryCategories';
import styles from '../styles.module.scss';

const CATEGORY_OPTIONS = [
  { value: '', label: 'No tag' },
  ...GROCERY_CATEGORIES.map((category) => ({
    value: category,
    label: category,
    // The same coloured chip the grocery list shows, so the tag reads identically
    // in both places. `quickAddTagChip` only drops the row-alignment margin.
    render: (
      <span
        className={`${styles.itemCategory} ${styles.quickAddTagChip}`}
        data-category={category}
        title={category}
      >
        {category}
      </span>
    ),
  })),
];

interface QuickAddModalProps {
  listName: string;
  onClose: () => void;
  onAdd: (items: QuickAddItem[]) => void;
}

interface DraftRow extends QuickAddItem {
  id: string;
}

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `quick-add-${Math.random().toString(36).slice(2)}`;
}

const blankRow = (): DraftRow => ({ id: makeId(), name: '' });

export default function QuickAddModal({ listName, onClose, onAdd }: QuickAddModalProps) {
  const { items, isLoading, isError, save } = useQuickAddItems(true);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const { register: registerInput, elements: inputRefs } = useAutoGrowTextareas<string>();
  const focusedNameRef = useRef('');

  // Focus a row added by Enter, once it's in the DOM.
  useEffect(() => {
    if (!pendingFocusId) return;
    inputRefs.current.get(pendingFocusId)?.focus();
    setPendingFocusId(null);
  }, [pendingFocusId, rows, inputRefs]);

  // Hydrate once per open: `rows` is the source of truth while the modal is up,
  // so re-running this on every query settle would clobber in-progress edits.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current || isLoading) return;
    // Keep one blank row so a first-time user has somewhere to type. It's
    // selected like any other row — a blank name is skipped at submit anyway,
    // so it needs no checkbox click once they've typed into it.
    const hydrated = items.map((item) => ({ ...item, id: makeId() }));
    const initialRows = hydrated.length > 0 ? hydrated : [blankRow()];
    setRows(initialRows);
    setSelectedIds(new Set(initialRows.map((row) => row.id)));
    hydratedRef.current = true;
  }, [isLoading, items]);

  const persist = async (nextRows: DraftRow[]) => {
    setError('');
    try {
      await save(nextRows.map(({ name, category }) => ({ name: name.trim(), category })));
    } catch (requestError) {
      console.error('Failed to save quick add items:', requestError);
      setError('Could not save your quick add list. Please try again.');
    }
  };

  const updateRow = (id: string, patch: Partial<DraftRow>) =>
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  // Only persist when the text actually changed — a bare blur shouldn't write.
  const handleNameBlur = (row: DraftRow) => {
    if (row.name === focusedNameRef.current) return;
    void persist(rows);
  };

  const handleCategoryChange = (id: string, value: string) => {
    const nextRows = rows.map((row) =>
      row.id === id ? { ...row, category: value || undefined } : row
    );
    setRows(nextRows);
    void persist(nextRows);
  };

  const handleDeleteRow = (id: string) => {
    const nextRows = rows.filter((row) => row.id !== id);
    // Keep one blank row so there's always somewhere to type.
    setRows(nextRows.length > 0 ? nextRows : [blankRow()]);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    void persist(nextRows);
  };

  const handleAddRow = () => {
    const row = blankRow();
    setRows((prev) => [...prev, row]);
    setSelectedIds((prev) => new Set(prev).add(row.id));
  };

  // Enter inserts a fresh row right after the current one and focuses it.
  const handleAddRowAfter = (index: number) => {
    const row = blankRow();
    setRows((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, row);
      return next;
    });
    setSelectedIds((prev) => new Set(prev).add(row.id));
    setPendingFocusId(row.id);
  };

  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedRows = rows.filter((row) => selectedIds.has(row.id) && row.name.trim());

  const handleAdd = () =>
    onAdd(selectedRows.map(({ name, category }) => ({ name: name.trim(), category })));

  return (
    <AppModal open onClose={onClose} width="min(560px, calc(100% - 24px))" className={styles.quickAddModal}>
      <h3 className={styles.quickAddTitle}>Quick add</h3>
      <p className={styles.quickAddSubtitle}>
        The things you buy regularly. Pick what you need and add them to {listName}.
      </p>

      {(error || isError) && (
        <p className={styles.errorText}>{error || 'Could not load your quick add list.'}</p>
      )}

      {isLoading ? (
        <p className={styles.statusText}>Loading...</p>
      ) : (
        <div className={styles.quickAddList}>
            {rows.map((row, index) => (
              <div key={row.id} className={styles.quickAddRow}>
                {/* The label wraps only the checkbox, never the text: wrapping both
                    would toggle the checkbox every time you clicked in to edit. */}
                <label className={styles.quickAddCheckboxHit}>
                  <input
                    type="checkbox"
                    className={styles.quickAddCheckbox}
                    checked={selectedIds.has(row.id)}
                    onChange={() => toggleSelected(row.id)}
                    aria-label={`Include ${row.name || 'item'}`}
                  />
                </label>

                <textarea
                  ref={registerInput(row.id)}
                  rows={1}
                  className={styles.quickAddInput}
                  value={row.name}
                  placeholder="e.g. Milk (2 gallons)"
                  aria-label="Quick add item"
                  onChange={(event) => updateRow(row.id, { name: event.target.value })}
                  onFocus={() => {
                    focusedNameRef.current = row.name;
                  }}
                  onBlur={() => handleNameBlur(row)}
                  // A grocery line is one line, so Enter adds the next item instead
                  // of a newline.
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddRowAfter(index);
                    }
                  }}
                />

                <Dropdown
                  value={row.category ?? ''}
                  onChange={(value) => handleCategoryChange(row.id, value)}
                  options={CATEGORY_OPTIONS}
                  ariaLabel={`Tag for ${row.name || 'item'}`}
                  className={styles.quickAddCategoryDropdown}
                  compact
                />

                {/* preventDefault on mousedown keeps focus in the field: a blur would
                    fire a save that could re-render this button out from under the click. */}
                <IconButton
                  className={styles.quickAddDeleteButton}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleDeleteRow(row.id)}
                  aria-label={`Delete ${row.name || 'item'}`}
                  size="small"
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </div>
            ))}

            <button type="button" className={styles.quickAddRowButton} onClick={handleAddRow}>
              + Add item
            </button>
          </div>
        )}

        <div className={styles.quickAddActions}>
          <button type="button" className={styles.quickAddCancelButton} onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className={styles.quickAddSubmitButton}
            onClick={handleAdd}
            disabled={selectedRows.length === 0}
          >
            Add to grocery list
          </button>
        </div>
    </AppModal>
  );
}
