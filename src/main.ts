import { App, Plugin, TAbstractFile, TFile, Menu } from 'obsidian';

// 1. Define the structure for our saved data
interface FavoritesSettings {
	favoritePaths: string[];
}

const DEFAULT_SETTINGS: FavoritesSettings = {
	favoritePaths: [],
};

// 2. The Main Plugin Class
export default class FavoritesPlugin extends Plugin {
	settings: FavoritesSettings;

	async onload() {
		await this.loadSettings();

		// Hook into the "file-menu" (right-click) only for files
		this.registerEvent(
			this.app.workspace.on(
				'file-menu',
				(menu: Menu, file: TAbstractFile) => {
					if (!(file instanceof TFile)) return; // Restrict to files only

					const isFav = this.settings.favoritePaths.includes(
						file.path,
					);
					menu.addItem((item) => {
						item.setTitle(
							isFav
								? 'Remove from Favorites'
								: 'Add to Favorites',
						)
							.setIcon('star')
							.onClick(async () => {
								if (isFav) {
									this.settings.favoritePaths.remove(
										file.path,
									);
								} else {
									this.settings.favoritePaths.push(file.path);
								}
								await this.saveSettings();
								this.refreshExplorerView();
							});
					});
				},
			),
		);

		// Initial render when Obsidian first loads the layout
		this.app.workspace.onLayoutReady(() => {
			this.refreshExplorerView();
		});

		// Re-render when the layout changes (keeps the partition from vanishing)
		this.registerEvent(
			this.app.workspace.on('layout-change', () => {
				this.refreshExplorerView();
			}),
		);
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

	// Handles injecting and updating the DOM in the File Explorer
	refreshExplorerView() {
		const fileExplorers =
			this.app.workspace.getLeavesOfType('file-explorer');
		if (fileExplorers.length === 0) return;

		const fileExplorer = fileExplorers[0];
		const containerEl = fileExplorer.view.containerEl;

		// Find the native container where files are listed
		const navContainer = containerEl.querySelector('.nav-files-container');
		if (!navContainer) return;

		// Find or create our custom "Favorites" partition
		let favContainer = containerEl.querySelector(
			'.favorites-partition',
		) as HTMLElement;
		if (!favContainer) {
			favContainer = containerEl.createDiv({
				cls: 'favorites-partition',
			});

			// Create a title that looks native
			favContainer.createEl('div', {
				text: 'Favorites',
				cls: 'nav-folder-title',
				attr: {
					style: 'font-weight: 600; padding: 4px 8px; font-size: 0.85em; color: var(--text-muted); text-transform: uppercase;',
				},
			});

			// Prepend it to the top of the file explorer
			navContainer.prepend(favContainer);
		}

		// Find or create the list inside our partition
		let listEl = favContainer.querySelector(
			'.favorites-list',
		) as HTMLElement;
		if (!listEl) {
			listEl = favContainer.createDiv({ cls: 'favorites-list' });
		}

		// Clear existing items to prevent duplicating the list on refresh
		listEl.empty();

		// Render the favorited files
		for (const path of this.settings.favoritePaths) {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (file instanceof TFile) {
				// Mimic the native file styling
				const item = listEl.createDiv({ cls: 'nav-file tree-item' });
				const titleEl = item.createDiv({ cls: 'nav-file-title' });
				titleEl.createSpan({
					text: file.basename,
					cls: 'nav-file-title-content',
				});

				// Open the file when clicked
				titleEl.onClickEvent(() => {
					this.app.workspace.getLeaf(false).openFile(file);
				});
			}
		}
	}
}
