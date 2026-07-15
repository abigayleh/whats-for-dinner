"use client";

import type { RecipeFormState } from '../../hooks/useRecipeForm';
import { useRecipeImport } from './useRecipeImport';
import styles from './styles.module.scss';

interface RecipeImportPanelProps {
  form: RecipeFormState;
  onImportedSourceUrl?: (url: string | null) => void;
}

export default function RecipeImportPanel({ form, onImportedSourceUrl }: RecipeImportPanelProps) {
  const {
    importUrl,
    setImportUrl,
    isImporting,
    importStatus,
    importError,
    handleImportFromLink,
    handleImportFromPhoto,
  } = useRecipeImport(form, onImportedSourceUrl);

  return (
    <section className={styles.importPanel}>
      <div className={styles.importTitleRow}>
        <h2>Quick import</h2>
        <span className={styles.optionalBadge}>optional</span>
      </div>
      <p className={styles.importHelper}>
        Paste a recipe URL and we&apos;ll fill in the ingredients and steps for you. This replaces anything
        you&apos;ve already entered.
      </p>
      <div className={styles.importRow}>
        <input
          type="url"
          className={styles.importInput}
          placeholder="https://..."
          value={importUrl}
          onChange={(event) => setImportUrl(event.target.value)}
        />
        <button type="button" className={styles.importButton} onClick={handleImportFromLink} disabled={isImporting}>
          {isImporting ? 'Importing...' : 'Import'}
        </button>
      </div>
      <p className={styles.scanLine}>
        or{' '}
        <label className={styles.scanLink}>
          scan a recipe photo
          <input type="file" accept="image/*" onChange={handleImportFromPhoto} disabled={isImporting} />
        </label>
      </p>
      {importStatus ? <p className={styles.importStatus}>{importStatus}</p> : null}
      {importError ? <p className={styles.importError}>{importError}</p> : null}
    </section>
  );
}
