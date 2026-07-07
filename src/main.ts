import { config } from 'process';
import {
	App,
	Plugin,
	PluginSettingTab,
	Setting,
	TAbstractFile,
	TFile,
	TFolder,
	ItemView,
	WorkspaceLeaf,
	Menu,
} from 'obsidian';

// 1. Define the View Type constant
const FAVORITES_VIEW_TYPE = 'favorites-pseudo-folder';

// 2. Define the structure for our saved data
interface FavoritesSettings {
	favoritePaths: string[];
}
const DEFAULT_SETTINGS: FavoritesSettings = {
	favoritePaths: [],
};

// 3. Create the Custom View (The "Pseudo-Folder")
class FavoritesView extends ItemView {
	plugin: FavoritesPlugin;

	constructor(leaf: WorkspaceLeaf, plugin: FavoritesPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType() {
		return FAVORITES_VIEW_TYPE;
	}

	getDisplayText() {
		return 'Favorites';
	}

	getIcon() {
		return 'star'; // Uses Obsidian's native star icon
	}

	// This renders the HTML inside our custom view
	async onOpen() {
		const container = this.containerEl.children[1]; // The main content area
		container.empty();

		container.createEl('h4', {
			text: 'Favorites',
			cls: 'favorites-header',
		});

		const listContainer = container.createDiv({ cls: 'favorites-list' });

		// Iterate through saved paths and render them
		for (const path of this.plugin.settings.favoritePaths) {
			const fileOrFolder = this.app.vault.getAbstractFileByPath(path);

			if (fileOrFolder) {
				const itemEl = listContainer.createDiv({
					cls: 'favorite-item tree-item-self',
				});

				// Add an icon depending on if it's a file or folder
				const icon = fileOrFolder instanceof TFolder ? '📁 ' : '📄 ';
				itemEl.createSpan({ text: icon + fileOrFolder.name });

				// Click event to open the file/folder
				itemEl.onClickEvent(() => {
					if (fileOrFolder instanceof TFile) {
						this.app.workspace
							.getLeaf(false)
							.openFile(fileOrFolder);
					}
					// For folders, you could integrate with another plugin or just expand it
				});
			}
		}
	}

	async onClose() {
		// Cleanup if necessary
	}
}

// 4. The Main Plugin Class
export default class FavoritesPlugin extends Plugin {
	settings: FavoritesSettings;

	async onload() {
		await this.loadSettings();

		// Register our Custom View
		this.registerView(
			FAVORITES_VIEW_TYPE,
			(leaf) => new FavoritesView(leaf, this),
		);

		// Add a ribbon icon (left sidebar) to quickly open the Favorites view
		this.addRibbonIcon('star', 'Open Favorites', () => {
			this.activateView();
		});

		// Add a "Toggle Favorite" option to the native right-click menu
		this.registerEvent(
			this.app.workspace.on(
				'file-menu',
				(menu: Menu, file: TAbstractFile) => {
					const isFav = this.settings.favoritePaths.includes(
						file.path,
					);

					menu.addItem((item) => {
						item.setTitle(
							isFav
								? 'Remove from Favorites'
								: 'Add to Favorites',
						)
							.setIcon(isFav ? 'star-minus' : 'star')
							.onClick(async () => {
								if (isFav) {
									this.settings.favoritePaths.remove(
										file.path,
									);
								} else {
									this.settings.favoritePaths.push(file.path);
								}
								await this.saveSettings();
								this.updateVisualMarkers(); // Refresh the CSS markers
								this.refreshView(); // Refresh the pseudo-folder
							});
					});
				},
			),
		);

		// Apply the visual markers on load
		this.app.workspace.onLayoutReady(() => {
			this.updateVisualMarkers();
		});
	}

	onunload() {
		// Clean up the injected CSS so it doesn't linger if the plugin is disabled
		const styleEl = document.getElementById('favorites-plugin-styles');
		if (styleEl) styleEl.remove();
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			await this.loadData(),
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	// Opens or focuses the custom view in the right sidebar
	async activateView() {
		const { workspace } = this.app;

		let leaf: WorkspaceLeaf | null = null;
		const leaves = workspace.getLeavesOfType(FAVORITES_VIEW_TYPE);

		if (leaves.length > 0) {
			leaf = leaves[0];
		} else {
			leaf = workspace.getRightLeaf(false);
			await leaf.setViewState({
				type: FAVORITES_VIEW_TYPE,
				active: true,
			});
		}

		workspace.revealLeaf(leaf);
	}

	// Forces the view to re-render when a new favorite is added
	refreshView() {
		const leaves = this.app.workspace.getLeavesOfType(FAVORITES_VIEW_TYPE);
		for (const leaf of leaves) {
			if (leaf.view instanceof FavoritesView) {
				leaf.view.onOpen(); // Re-trigger the render
			}
		}
	}

	// INJECTS CSS: This safely adds the accent dot without modifying native DOM nodes
	updateVisualMarkers() {
		let styleEl = document.getElementById('favorites-plugin-styles');

		if (!styleEl) {
			styleEl = document.createElement('style');
			styleEl.id = 'favorites-plugin-styles';
			document.head.appendChild(styleEl);
		}

		// Generate CSS rules for every favorited path
		const cssRules = this.settings.favoritePaths
			.map((path) => {
				// Escape double quotes to prevent problems with CSS injection breaking
				const escapedPath = path.replace(/"/g, '\\"');

				// \25CF is the Unicode character for a solid circle (●)
				return `
                div[data-path="${escapedPath}"] .nav-file-title-content::after, 
                div[data-path="${escapedPath}"] .nav-folder-title-content::after {
                    content: " \\25CF"; 
                    color: var(--interactive-accent); 
                    font-size: 0.9em;
                    margin-left: 6px;
                    vertical-align: middle;
                }
            `;
			})
			.join('\n');

		styleEl.textContent = cssRules;
	}
}
