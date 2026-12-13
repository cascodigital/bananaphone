# BananaPhone 4.0.1

Privacy fix on top of [4.0.0](RELEASE_NOTES_4.0.0.md).

- **The clip log is now off by default.** 4.0.0 kept the last 30 recordings (your voice as
  WAV, plus the transcripts) in `~/.local/state/bananafone/clips`. They never left the
  machine, but keeping someone's voice on disk should be a choice, not a default.
  To turn it on while chasing transcription errors: `BANANAPHONE_KEEP_CLIPS=30`.
- Clips already saved by 4.0.0 are not deleted automatically; remove that folder if you
  do not want them.
