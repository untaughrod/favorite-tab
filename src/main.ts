import {
	App,
	Plugin,
	TAbstractFile,
	TFile,
	Menu,
	PluginSettingTab,
	Setting,
} from 'obsidian';

interface FavoritesSettings {
	favoritePaths: string[];
	markerIcon: string;
	markerSize: string;
}

const DEFAULT_SETTINGS: FavoritesSettings = {
	favoritePaths: [],
	markerIcon: '\\25CF', // Solid Dot (●)
	markerSize: '0.85em', // Default size
};

export default class FavoritesPlugin extends Plugin {
	settings: FavoritesSettings;

	async onload() {
		await this.loadSettings();

		// Register the settings tab
		this.addSettingTab(new FavoritesSettingTab(this.app, this));

		// Hook into the right-click menu for files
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
							.setIcon(isFav ? 'star-minus' : 'star')
							.onClick(async () => {
								if (isFav) {
									// Bulletproof JS method to remove the item safely
									this.settings.favoritePaths =
										this.settings.favoritePaths.filter(
											(p) => p !== file.path,
										);
								} else {
									this.settings.favoritePaths.push(file.path);
								}
								await this.saveSettings();
								this.updateVisualMarkers(); // Update the UI immediately
							});
					});
				},
			),
		);

		// Apply markers when Obsidian finishes loading
		this.app.workspace.onLayoutReady(() => {
			this.updateVisualMarkers();
		});
	}

	onunload() {
		// Clean up the injected CSS if the plugin is disabled
		const styleEl = document.getElementById('favorites-plugin-styles');
		if (styleEl) styleEl.remove();
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			await this.loadData(),
		);
		// Fallback in case the settings data ever gets corrupted
		if (!this.settings.favoritePaths) {
			this.settings.favoritePaths = [];
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	// Safely injects the CSS to add the chosen Unicode icon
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
				const escapedPath = path.replace(/"/g, '\\"');
				return `
                div[data-path="${escapedPath}"] .nav-file-title-content::after {
                    content: "${this.settings.markerIcon}"; 
                    color: var(--interactive-accent); 
                    font-size: ${this.settings.markerSize};
                    margin-left: 6px;
                    display: inline-block;
                    vertical-align: middle;
                    transform: translateY(-1px);
                }`;
			})
			.join('\n');

		styleEl.textContent = cssRules;
	}
}

class FavoritesSettingTab extends PluginSettingTab {
	plugin: FavoritesPlugin;

	constructor(app: App, plugin: FavoritesPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Favorites Marker Settings' });

		// Dropdown to select the Unicode character
		new Setting(containerEl)
			.setName('Marker Icon')
			.setDesc(
				'Choose the visual indicator that will appear next to favorite files.',
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption('\\25CF', 'Solid Dot (●)')
					.addOption('\\2605', 'Solid Star (★)')
					.addOption('\\2665', 'Heart (♥)')
					.addOption('\\2714', 'Checkmark (✔)')
					.addOption('\\29BF', 'Checkmark (⦿)')
					.setValue(this.plugin.settings.markerIcon)
					.onChange(async (value) => {
						this.plugin.settings.markerIcon = value;
						await this.plugin.saveSettings();
						this.plugin.updateVisualMarkers(); // Refresh UI instantly
					}),
			);

		// Text field to set the size of the marker
		new Setting(containerEl)
			.setName('Marker Size')
			.setDesc('Set the size of the marker (e.g., 0.85em, 12px, 1rem).')
			.addText((text) =>
				text
					.setPlaceholder('0.85em')
					.setValue(this.plugin.settings.markerSize)
					.onChange(async (value) => {
						this.plugin.settings.markerSize = value;
						await this.plugin.saveSettings();
						this.plugin.updateVisualMarkers(); // Refresh UI instantly
					}),
			);
	}
}
