# Archived tests

Kept for history; not run. Each folder here tests a feature that is no longer in the app.

## stories-removed-feature
Tests of «القصص» (illustrated story books: reader, page turn, touch, translations of `assets/stories/…`).
The feature was replaced by «الكتب» (IslamHouse books read in the native PDF reader) in commit e34a847.
Checked before archiving: no file in `android/assets` defines or calls `storyReader`, `storiesHome` or
`storiesBookHome`, and `android/assets/stories/` no longer exists, so these tests cover nothing the app ships.
If stories come back, restore this folder to `android/qa/stories`.
