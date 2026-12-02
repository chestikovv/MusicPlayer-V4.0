// scripts/player/track-info.js
// Блок с названием и исполнителями под обложкой: отображение и режим показа.

function updateArtistsDisplay(artists) {
    const container = document.getElementById('current-artist');
    if (!container) return;

    if (!artists || artists.length === 0 || (artists.length === 1 && !artists[0])) {
        container.innerHTML = 'Неизвестно';
        container.onclick = () => filterByArtist('Неизвестно');
        return;
    }

    container.innerHTML = '';
    const artistsContainer = document.createElement('div');
    artistsContainer.className = 'artist-names-container';

    artists.forEach((artist, index) => {
        const chip = document.createElement('span');
        chip.className = 'artist-name-chip';
        chip.textContent = artist;
        chip.onclick = (e) => {
            e.stopPropagation();
            filterByArtist(artist);
        };
        artistsContainer.appendChild(chip);

        if (index < artists.length - 1) {
            const separator = document.createElement('span');
            separator.className = 'artist-name-separator';
            separator.textContent = ' feat. ';
            artistsContainer.appendChild(separator);
        }
    });

    container.appendChild(artistsContainer);
}

function filterByArtist(artistName) {
    if (!artistName || artistName === 'Неизвестно') {
        showNotification('Нет информации об исполнителе');
        return;
    }

    activeAlbum = null;
    activePlaylist = DEFAULT_PLAYLIST;
    searchQuery = artistName.toLowerCase();

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.value = artistName;
        handleSearch(artistName);
    }

    renderTracksForActiveView();
    renderPlaylists();
    renderAlbums();

    showNotification(`Показаны треки исполнителя: ${artistName}`);
}

function changeDisplayMode(mode) {
    displayMode = mode;
    localStorage.setItem('displayMode', mode);
    updateTrackInfoDisplay();
    showNotification(`Режим отображения изменён`);
}

function updateTrackInfoDisplay() {
    const artistElement = document.getElementById('current-artist');
    const playlistNameElement = document.getElementById('current-playlist-name');
    const trackInfoContainer = document.querySelector('.track-info');

    if (!artistElement || !playlistNameElement || !trackInfoContainer) return;

    const oldSecondary = document.getElementById('track-info-secondary');
    if (oldSecondary) oldSecondary.remove();

    let playlistText = playlistNameElement.textContent.replace('Плейлист: ', '').replace('Альбом: ', '');
    let isAlbum = playlistNameElement.textContent.startsWith('Альбом:');

    const secondaryInfo = document.createElement('div');
    secondaryInfo.id = 'track-info-secondary';
    secondaryInfo.className = 'track-info-secondary';

    switch(displayMode) {
        case 'artist':
            artistElement.style.display = 'block';
            playlistNameElement.style.display = 'none';
            secondaryInfo.style.display = 'none';
            break;
        case 'playlist':
            artistElement.style.display = 'none';
            playlistNameElement.style.display = 'none';
            secondaryInfo.style.display = 'block';
            secondaryInfo.textContent = isAlbum ? `Альбом: ${playlistText}` : `Плейлист: ${playlistText}`;
            break;
        case 'both':
            artistElement.style.display = 'block';
            playlistNameElement.style.display = 'none';
            secondaryInfo.style.display = 'block';
            secondaryInfo.textContent = isAlbum ? `Альбом: ${playlistText}` : `Плейлист: ${playlistText}`;
            break;
    }

    trackInfoContainer.appendChild(secondaryInfo);
}
