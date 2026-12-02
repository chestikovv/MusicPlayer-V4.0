// scripts/core/state.js
// Глобальное состояние плеера, ссылки на DOM-элементы и константы. Подключается первым после utils.

const DEFAULT_PLAYLIST = "Все треки";

let playlists = { [DEFAULT_PLAYLIST]: makePlaylist(DEFAULT_PLAYLIST) };

let activePlaylist = DEFAULT_PLAYLIST;

let activeAlbum = null;

let currentTrackIndex = -1; // устарело: позиция теперь хранится в queue

const library = new Map();               // id -> трек (каждый трек хранится один раз)

let queue = { ids: [], pos: -1 };        // очередь воспроизведения не зависит от открытого списка

let shuffleHistory = [];

let repeatMode = localStorage.getItem('repeatMode') || 'off'; // off | all | one

let isRepeat = false, isShuffle = false;

let searchQuery = "", editTarget = null, draggedIndex = null;

let bgUrl = null;

let albums = {};

let playerOrientation = 'vertical';

let displayMode = localStorage.getItem('displayMode') || 'artist';

let sleepTimerInterval = null;

let sleepTimerEndTime = null;

let abLoop = { active: false, a: null, b: null };

let isSidebarCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';

let isTracksPanelCollapsed = localStorage.getItem('tracksPanelCollapsed') === 'true';

// Мобильный режим: панели работают как выезжающие drawer'ы (состояние не сохраняется)
const MOBILE_QUERY = window.matchMedia('(max-width: 900px)');

let isSidebarOpen = false;

let isTracksOpen = false;

function isMobileView() { return MOBILE_QUERY.matches; }

function isSidebarMini() { return isSidebarCollapsed && !isMobileView(); }

function isTracksMini() { return isTracksPanelCollapsed && !isMobileView(); }

const audio = document.getElementById('audio-core');

const progress = document.getElementById('progress-slider');

const volumeSlider = document.getElementById('volume-slider');

const dz = document.getElementById('drop-zone');

const dbName = "ChestikovvMusicDB";

let db;

let currentArtistsList = [];

const DEFAULT_COLORS = {
    accent: 'rgb(180, 180, 180)',
    panel: 'rgba(0,0,0,0.6)',
    bg: '#121212'
};
