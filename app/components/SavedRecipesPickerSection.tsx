"use client";

import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import appStyles from '../styles.module.scss';
import styles from '../savedRecipes/styles.module.scss';

export type PickerRecipe = {
  id: string;
  title: string;
  image: string;
};

export type PickerFolderGroup = {
  id: string;
  name: string;
  recipes: PickerRecipe[];
};

type FolderSortOption = 'newest' | 'a-z' | 'mostRecipes';

type SavedRecipesPickerSectionProps = {
  loading: boolean;
  activeSection: string;
  folderSearch: string;
  recipeSearch: string;
  folderSort: FolderSortOption;
  myRecipeOptions: PickerRecipe[];
  favoriteOptions: PickerRecipe[];
  wantToTryOptions: PickerRecipe[];
  folderGroups: PickerFolderGroup[];
  onActiveSectionChange: (section: string) => void;
  onFolderSearchChange: (value: string) => void;
  onRecipeSearchChange: (value: string) => void;
  onFolderSortChange: (value: FolderSortOption) => void;
  onSelectRecipe: (recipe: PickerRecipe) => void;
  compact?: boolean;
};

export default function SavedRecipesPickerSection({
  loading,
  activeSection,
  folderSearch,
  recipeSearch,
  folderSort,
  myRecipeOptions,
  favoriteOptions,
  wantToTryOptions,
  folderGroups,
  onActiveSectionChange,
  onFolderSearchChange,
  onRecipeSearchChange,
  onFolderSortChange,
  onSelectRecipe,
  compact = false,
}: SavedRecipesPickerSectionProps) {
  const normalizedSearch = folderSearch.trim().toLowerCase();
  const normalizedRecipeSearch = recipeSearch.trim().toLowerCase();

  const visibleFolders = [...folderGroups]
    .filter((folder) => (normalizedSearch ? folder.name.toLowerCase().includes(normalizedSearch) : true))
    .sort((a, b) => {
      if (folderSort === 'a-z') {
        return a.name.localeCompare(b.name);
      }
      if (folderSort === 'mostRecipes') {
        return b.recipes.length - a.recipes.length;
      }
      return 0;
    });

  const activeFolder = activeSection.startsWith('folder:')
    ? folderGroups.find((folder) => `folder:${folder.id || folder.name}` === activeSection) || null
    : null;

  const activeRecipes =
    activeSection === 'myRecipes'
      ? myRecipeOptions
      : activeSection === 'favorites'
        ? favoriteOptions
        : activeSection === 'wantToTry'
          ? wantToTryOptions
          : activeFolder?.recipes || [];

  const allRecipesForSearch = [
    ...myRecipeOptions,
    ...favoriteOptions,
    ...wantToTryOptions,
    ...folderGroups.flatMap((folder) => folder.recipes),
  ];

  const filteredRecipes = normalizedRecipeSearch
    ? allRecipesForSearch.filter((recipe) =>
        recipe.title.toLowerCase().includes(normalizedRecipeSearch)
      )
    : activeRecipes;

  const activeTitle =
    activeSection === 'myRecipes'
      ? 'My Recipes'
      : activeSection === 'favorites'
        ? 'Favorites'
        : activeSection === 'wantToTry'
          ? 'Want to Try'
          : activeFolder?.name || 'Saved Recipes';

      const compactSectionStyle = compact ? { marginTop: 0 } : undefined;
      const compactControlRowStyle = compact ? { width: '100%', margin: '0 0 12px' } : undefined;
      const compactSwitchRowStyle = compact ? { width: '100%', margin: '0 0 12px' } : undefined;
      const compactFolderTabsGroupStyle = compact
        ? { width: '100%', marginLeft: 0, justifyContent: 'flex-start' as const }
        : undefined;
      const compactTitleStyle = compact ? { margin: '0 0 12px' } : undefined;

  return (
    <section className={appStyles.sectionContent} style={compactSectionStyle}>
          <div className={styles.folderControlsRow} style={compactControlRowStyle}>
        <input
          type="text"
          value={folderSearch}
          onChange={(event) => onFolderSearchChange(event.target.value)}
          className={styles.folderSearchInput}
          placeholder="Search folders"
        />
        <input
          type="text"
          value={recipeSearch}
          onChange={(event) => onRecipeSearchChange(event.target.value)}
          className={styles.folderSearchInput}
          placeholder="Search recipes"
        />
        <select
          value={folderSort}
          onChange={(event) => onFolderSortChange(event.target.value as FolderSortOption)}
          className={styles.folderSortSelect}
        >
          <option value="newest">Sort: Newest</option>
          <option value="a-z">Sort: A-Z</option>
          <option value="mostRecipes">Sort: Most Recipes</option>
        </select>
      </div>

      <nav className={styles.sectionSwitchRow} style={compactSwitchRowStyle} aria-label="Recipe sections">
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'myRecipes' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => onActiveSectionChange('myRecipes')}
        >
          <MenuBookOutlinedIcon className={styles.tabIcon} fontSize="small" />
          My Recipes
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'favorites' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => onActiveSectionChange('favorites')}
        >
          <StarOutlineIcon className={styles.tabIcon} fontSize="small" />
          Favorites
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'wantToTry' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => onActiveSectionChange('wantToTry')}
        >
          <AccessTimeIcon className={styles.tabIcon} fontSize="small" />
          Want to Try
        </button>

        <div className={styles.folderTabsGroup} style={compactFolderTabsGroupStyle}>
          <div className={styles.folderTabsItems}>
            {visibleFolders.length > 0 && <span className={styles.folderTabsLabel}>My Folders</span>}
            {visibleFolders.map((folder) => {
              const folderPanelKey = `folder:${folder.id || folder.name}`;
              return (
                <button
                  key={folderPanelKey}
                  type="button"
                  className={`${styles.sectionSwitchButton} ${styles.userFolderButton} ${activeSection === folderPanelKey ? styles.sectionSwitchButtonActive : ''}`}
                  onClick={() => onActiveSectionChange(folderPanelKey)}
                >
                  <FolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
                  {folder.name}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <div key={activeSection} className={appStyles.sectionSwitchContent}>
        {loading ? (
          <div className={appStyles.loading}>Loading recipes...</div>
        ) : (
          <>
            <h2 className={appStyles.sectionTitle} style={compactTitleStyle}>{activeTitle}</h2>
            {filteredRecipes.length === 0 ? (
              <div className={appStyles.emptyState}>
                {normalizedRecipeSearch
                  ? `No recipes found matching "${recipeSearch}".`
                  : activeSection.startsWith('folder:')
                    ? 'No recipes in this folder.'
                    : 'No recipes available in this section.'}
              </div>
            ) : (
              <div className={appStyles.cardsGrid}>
                {filteredRecipes.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    onClick={onSelectRecipe}
                    compact
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
