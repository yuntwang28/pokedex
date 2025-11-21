class PokemonApp {
    constructor() {
        this.baseUrl = 'https://pokeapi.co/api/v2';
        this.favorites = JSON.parse(localStorage.getItem('pokemonFavorites')) || [];
        this.currentView = 'grid';
        this.pokemonCache = new Map();
        
        this.initializeElements();
        this.bindEvents();
        this.updateFavoritesCount();
        this.loadInitialPokemon();
    }

    initializeElements() {
        this.searchInput = document.getElementById('searchInput');
        this.suggestions = document.getElementById('suggestions');
        this.randomBtn = document.getElementById('randomBtn');
        this.favoritesBtn = document.getElementById('favoritesBtn');
        this.pokemonGrid = document.getElementById('pokemonGrid');
        this.pokemonDetail = document.getElementById('pokemonDetail');
        this.favoritesView = document.getElementById('favoritesView');
        this.favCount = document.getElementById('favCount');
    }

    bindEvents() {
        this.searchInput.addEventListener('input', this.handleSearch.bind(this));
        this.searchInput.addEventListener('keydown', this.handleKeydown.bind(this));
        this.randomBtn.addEventListener('click', this.showRandomPokemon.bind(this));
        this.favoritesBtn.addEventListener('click', this.toggleFavoritesView.bind(this));
        
        document.addEventListener('click', (e) => {
            if (!this.searchInput.contains(e.target) && !this.suggestions.contains(e.target)) {
                this.hideSuggestions();
            }
        });
    }

    async loadInitialPokemon() {
        this.showLoading();
        try {
            const response = await fetch(`${this.baseUrl}/pokemon?limit=20`);
            const data = await response.json();
            const pokemonList = await Promise.all(
                data.results.map(pokemon => this.fetchPokemonData(pokemon.url))
            );
            this.displayPokemonGrid(pokemonList);
        } catch (error) {
            console.error('Error loading initial Pokemon:', error);
            this.pokemonGrid.innerHTML = '<div class="loading">Error loading Pokémon. Please try again.</div>';
        }
    }

    async handleSearch(e) {
        const query = e.target.value.trim().toLowerCase();
        
        if (query.length === 0) {
            this.hideSuggestions();
            this.loadInitialPokemon();
            return;
        }

        if (query.length < 2) return;

        try {
            if (query.startsWith('#')) {
                const number = query.slice(1);
                if (number && !isNaN(number)) {
                    const pokemon = await this.fetchPokemonData(`${this.baseUrl}/pokemon/${number}`);
                    this.displayPokemonGrid([pokemon]);
                    this.hideSuggestions();
                }
            } else {
                const suggestions = await this.getSuggestions(query);
                this.showSuggestions(suggestions);
                
                if (suggestions.length === 1 && suggestions[0].name === query) {
                    const pokemon = await this.fetchPokemonData(suggestions[0].url);
                    this.displayPokemonGrid([pokemon]);
                    this.hideSuggestions();
                }
            }
        } catch (error) {
            console.error('Search error:', error);
        }
    }

    async getSuggestions(query) {
        try {
            const response = await fetch(`${this.baseUrl}/pokemon?limit=1000`);
            const data = await response.json();
            return data.results.filter(pokemon => 
                pokemon.name.includes(query)
            ).slice(0, 5);
        } catch (error) {
            console.error('Error getting suggestions:', error);
            return [];
        }
    }

    showSuggestions(suggestions) {
        if (suggestions.length === 0) {
            this.hideSuggestions();
            return;
        }

        this.suggestions.innerHTML = suggestions.map(pokemon => 
            `<div class="suggestion-item" data-url="${pokemon.url}">
                ${this.capitalize(pokemon.name)}
            </div>`
        ).join('');

        this.suggestions.style.display = 'block';

        this.suggestions.querySelectorAll('.suggestion-item').forEach(item => {
            item.addEventListener('click', async (e) => {
                const url = e.target.dataset.url;
                const pokemon = await this.fetchPokemonData(url);
                this.displayPokemonGrid([pokemon]);
                this.searchInput.value = pokemon.name;
                this.hideSuggestions();
            });
        });
    }

    hideSuggestions() {
        this.suggestions.style.display = 'none';
    }

    handleKeydown(e) {
        if (e.key === 'Enter') {
            const firstSuggestion = this.suggestions.querySelector('.suggestion-item');
            if (firstSuggestion) {
                firstSuggestion.click();
            }
        }
    }

    async showRandomPokemon() {
        const randomId = Math.floor(Math.random() * 1010) + 1;
        try {
            const pokemon = await this.fetchPokemonData(`${this.baseUrl}/pokemon/${randomId}`);
            this.showPokemonDetail(pokemon);
        } catch (error) {
            console.error('Error loading random Pokemon:', error);
        }
    }

    async fetchPokemonData(url) {
        if (this.pokemonCache.has(url)) {
            return this.pokemonCache.get(url);
        }

        const response = await fetch(url);
        const pokemon = await response.json();
        
        const pokemonData = {
            id: pokemon.id,
            name: pokemon.name,
            types: pokemon.types.map(type => type.type.name),
            image: pokemon.sprites.other['official-artwork'].front_default || pokemon.sprites.front_default,
            sprite: pokemon.sprites.front_default,
            stats: pokemon.stats.map(stat => ({
                name: stat.stat.name,
                value: stat.base_stat
            })),
            abilities: pokemon.abilities.map(ability => ability.ability.name),
            height: pokemon.height,
            weight: pokemon.weight
        };

        this.pokemonCache.set(url, pokemonData);
        return pokemonData;
    }

    displayPokemonGrid(pokemonList) {
        this.showView('grid');
        this.pokemonGrid.innerHTML = pokemonList.map(pokemon => 
            `<div class="pokemon-card" data-id="${pokemon.id}">
                <div class="pokemon-image">
                    <img src="${pokemon.image}" alt="${pokemon.name}" loading="lazy">
                </div>
                <div class="pokemon-name">${this.capitalize(pokemon.name)}</div>
                <div class="pokemon-number">#${pokemon.id.toString().padStart(3, '0')}</div>
                <div class="pokemon-types">
                    ${pokemon.types.map(type => 
                        `<span class="type-badge type-${type}">${type}</span>`
                    ).join('')}
                </div>
            </div>`
        ).join('');

        this.pokemonGrid.querySelectorAll('.pokemon-card').forEach(card => {
            card.addEventListener('click', () => {
                const pokemonId = parseInt(card.dataset.id);
                const pokemon = pokemonList.find(p => p.id === pokemonId);
                this.showPokemonDetail(pokemon);
            });
        });
    }

    showPokemonDetail(pokemon) {
        this.showView('detail');
        
        const isFavorited = this.favorites.some(fav => fav.id === pokemon.id);
        
        this.pokemonDetail.innerHTML = `
            <button onclick="app.showView('grid')" class="action-btn" style="margin-bottom: 20px;">← Back to Grid</button>
            
            <div class="detail-header">
                <div class="detail-image">
                    <img src="${pokemon.image}" alt="${pokemon.name}">
                </div>
                <h2 class="detail-name">${this.capitalize(pokemon.name)}</h2>
                <div class="pokemon-number">#${pokemon.id.toString().padStart(3, '0')}</div>
                <div class="pokemon-types">
                    ${pokemon.types.map(type => 
                        `<span class="type-badge type-${type}">${type}</span>`
                    ).join('')}
                </div>
                
                <div class="detail-actions">
                    <button class="action-btn ${isFavorited ? 'favorited' : ''}" 
                            onclick="app.toggleFavorite(${pokemon.id})">
                        ${isFavorited ? '❤️ Remove from Favorites' : '🤍 Add to Favorites'}
                    </button>
                </div>
            </div>

            <div class="stats-section">
                <h3>Base Stats</h3>
                ${pokemon.stats.map(stat => `
                    <div class="stat-bar">
                        <div class="stat-name">${stat.name.replace('-', ' ')}</div>
                        <div class="stat-value">${stat.value}</div>
                        <div class="stat-fill">
                            <div class="stat-fill-bar" style="width: ${(stat.value / 255) * 100}%"></div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px;">
                <div>
                    <h3>Abilities</h3>
                    <ul>
                        ${pokemon.abilities.map(ability => 
                            `<li>${this.capitalize(ability.replace('-', ' '))}</li>`
                        ).join('')}
                    </ul>
                </div>
                <div>
                    <h3>Physical Stats</h3>
                    <p><strong>Height:</strong> ${pokemon.height / 10} m</p>
                    <p><strong>Weight:</strong> ${pokemon.weight / 10} kg</p>
                </div>
            </div>
        `;
    }

    toggleFavorite(pokemonId) {
        const existingIndex = this.favorites.findIndex(fav => fav.id === pokemonId);
        
        if (existingIndex > -1) {
            this.favorites.splice(existingIndex, 1);
        } else {
            const pokemonData = Array.from(this.pokemonCache.values()).find(p => p.id === pokemonId);
            if (pokemonData) {
                this.favorites.push(pokemonData);
            }
        }
        
        localStorage.setItem('pokemonFavorites', JSON.stringify(this.favorites));
        this.updateFavoritesCount();
        
        // Refresh current view if showing detail
        if (this.currentView === 'detail') {
            const pokemon = Array.from(this.pokemonCache.values()).find(p => p.id === pokemonId);
            if (pokemon) {
                this.showPokemonDetail(pokemon);
            }
        }
    }

    toggleFavoritesView() {
        if (this.currentView === 'favorites') {
            this.showView('grid');
            this.loadInitialPokemon();
        } else {
            this.showFavoritesView();
        }
    }

    showFavoritesView() {
        this.showView('favorites');
        
        if (this.favorites.length === 0) {
            this.favoritesView.innerHTML = `
                <div class="loading">
                    <h2>No Favorites Yet</h2>
                    <p>Add some Pokémon to your favorites to see them here!</p>
                    <button onclick="app.showView('grid'); app.loadInitialPokemon();" class="action-btn">
                        Browse Pokémon
                    </button>
                </div>
            `;
            return;
        }

        this.favoritesView.innerHTML = `
            <div style="text-align: center; margin-bottom: 20px;">
                <h2>Your Favorite Pokémon</h2>
                <button onclick="app.showView('grid'); app.loadInitialPokemon();" class="action-btn">
                    ← Back to Browse
                </button>
            </div>
            <div class="pokemon-grid">
                ${this.favorites.map(pokemon => `
                    <div class="pokemon-card" data-id="${pokemon.id}">
                        <div class="pokemon-image">
                            <img src="${pokemon.image}" alt="${pokemon.name}" loading="lazy">
                        </div>
                        <div class="pokemon-name">${this.capitalize(pokemon.name)}</div>
                        <div class="pokemon-number">#${pokemon.id.toString().padStart(3, '0')}</div>
                        <div class="pokemon-types">
                            ${pokemon.types.map(type => 
                                `<span class="type-badge type-${type}">${type}</span>`
                            ).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

        this.favoritesView.querySelectorAll('.pokemon-card').forEach(card => {
            card.addEventListener('click', () => {
                const pokemonId = parseInt(card.dataset.id);
                const pokemon = this.favorites.find(p => p.id === pokemonId);
                this.showPokemonDetail(pokemon);
            });
        });
    }

    showView(viewName) {
        this.currentView = viewName;
        
        this.pokemonGrid.classList.toggle('hidden', viewName !== 'grid');
        this.pokemonDetail.classList.toggle('hidden', viewName !== 'detail');
        this.favoritesView.classList.toggle('hidden', viewName !== 'favorites');
    }

    updateFavoritesCount() {
        this.favCount.textContent = this.favorites.length;
    }

    showLoading() {
        this.pokemonGrid.innerHTML = '<div class="loading">Loading Pokémon...</div>';
    }

    capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
}

// Initialize the app
const app = new PokemonApp();