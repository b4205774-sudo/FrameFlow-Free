# FrameFlow Free — version history

## 1.3.1 (13 December 2026)
- Removed unused storage permission.
- JPEG capture at regular intervals; Russian-language interface.
- [Original release](https://github.com/b4205774-sudo/FrameFlow-Free/releases/tag/v1.3.1).

## 1.3.2 (25 December 2026)
- Capture panel and About dialog display the manifest version; removed outdated pre-release wording.
- Capture behaviour and permissions remained unchanged.
- [Original release](https://github.com/b4205774-sudo/FrameFlow-Free/releases/tag/v1.3.2).

## 1.3.3 (28 December 2026)
- Addresses a failure when starting capture from 00:00 after a YouTube video has already ended.
- If the normal media seek cannot produce the initial frame, a single guarded retry requests the same ended YouTube player to seek to 00:00. If it still cannot, a clear retry instruction is shown.
- No permission, download workflow, interval, licensing, or Pro change.

**Validation:** 24/24 controlled simulated regression checks passed. The previous 1.3.2 release was also verified in Brave through a real six-frame capture run; the 1.3.3-specific retry has not been independently tested in a live browser.
