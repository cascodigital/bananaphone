# BananaPhone 4.1.0

- **Clip log is now a Settings option.** Settings → Vocabulary → *Keep my last 30
  recordings*. Off by default. When on, each recording is saved with what the engine heard
  in `~/.local/state/bananafone/clips` (the folder is shown under the checkbox), so a
  mis-heard dictation can be checked against the real audio. Nothing leaves the machine.
- `BANANAPHONE_KEEP_CLIPS` still works and overrides the checkbox: `0` forces it off, `N`
  forces it on and keeps N.
