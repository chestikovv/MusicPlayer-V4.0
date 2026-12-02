// scripts/features/search.js
// Поиск по трекам.

function handleSearch(value) {
    searchQuery = value.toLowerCase();
    renderTracksForActiveView();

    const clearBtn = document.getElementById('search-clear-btn');
    if (clearBtn) {
        clearBtn.style.display = searchQuery ? 'flex' : 'none';
    }
}

function clearSearch() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.value = '';
        handleSearch('');
        searchInput.focus();
    }
}
