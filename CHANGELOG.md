# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The app is deployed continuously and
has no version numbers, so entries are grouped by date.

## 2027-01-02
### Added
- Kiki on the Add screen, under the suggestions: pet her, carry her about, or leave her to doze.

### Fixed
- Opened without a connection, the app says so instead of showing the sign-in screen.
- The reaction question no longer stays behind after a check that could not be saved.

## 2026-12-27
### Added
- Goal and badge cards in the year recap, with a medal that can be turned by hand.
- A popup asking about a show the other person sent.
- A service worker that keeps the app's files on the phone.

### Changed
- The worn badge's popup reads as a name, such as "Alex the Night Owl"; four badges are renamed to match.
- Navigation follows the iPhone's own apps: titles, buttons and popups follow one set of rules.
- Stars can be dragged; a rating is removed with zero.
- Episode titles of unseen episodes are shown; reviews stay locked.
- Faster loading: cached build files, the last suggestions shown at once, smaller thumbnails, the first poster
  fetched ahead.

### Removed
- Watching again, until it is easier to use. Records already made are kept.

### Fixed
- The status bar kept the dim's colour after a popup closed.
- Long episode titles were cut off.

## 2026-12-26
### Added
- Sending a show to the other person.
- Year recap, season goal and badges.
- TMDB averages, suggestions and cast.
- A "Watched" button for shows seen before.

### Changed
- Pale pink and mint theme, new icon, and the name Kiki Drama.

### Fixed
- Swiping back in the Home Screen app showed blank pictures of the last page.

## 2026-12-25
### Added
- First release: episode check-off with reactions, spoiler lock, watchlist, profiles, diary, ratings, show
  search, where to watch, CSV and JSON export with a restore script.
