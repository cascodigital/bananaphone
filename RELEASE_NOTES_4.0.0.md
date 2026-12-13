# 🍌 BananaPhone 4.0.0 — New face, sharper ears

<div align="center">
<img src="docs/screenshots/dictate.png" alt="BananaPhone 4.0" width="720">
</div>

4.0 does two things: a completely new window, and a better speech model. Every 3.x
feature is still there: Dictate, Translate, Jira Mode with profiles and rewrites, the
language coach, history, offline Whisper + Ollama, update checks.

---

## A new window

The CustomTkinter interface is gone. The window is now HTML/CSS/JS (`ui/`) rendered by
[pywebview](https://pywebview.flowrl.com/): Microsoft Edge WebView2 on Windows, WebKitGTK
4.1 on Linux. Python still owns all state and logic; the page only draws it and sends
clicks back.

- **One talk button** that is also the microphone meter: amber when idle, red with a live
  level ring while recording, a spinner while the AI works, and a `+` in Jira Mode (each
  press adds a note).
- **Route card**: input language, swap, output language and Raw/Professional in one place.
- **"Where your data goes"** card: one line for speech, one for text, each saying whether it
  leaves the machine.
- **Settings and Jira profiles** are sliding sheets instead of separate windows, with
  **Test connection**, offline model download with a progress bar, and a profiles editor
  (new, clone, delete, test).
- **In-app update banner** instead of a pop-up.
- **Toasts** for "copied", "saved", "reopened".
- Same shortcuts: `Ctrl+Shift+D` dictate, `Ctrl+Shift+J` to Jira, `Ctrl+Enter` translate,
  `Esc` closes a sheet.

| | |
|---|---|
| <img src="docs/screenshots/jira.png" width="420"> | <img src="docs/screenshots/settings.png" width="420"> |

Side effect on Linux: with no Tk there is no `tk_popup` global grab and no Tk clipboard
owner, the two suspects in the open text-selection freeze (see `FUTURE_RELEASES.md`).
Not declared fixed until it has been watched for longer.

## Better transcription: Gemini 3.1 Flash-Lite

The default Gemini speech model moved from `gemini-2.5-flash` to
**`gemini-3.1-flash-lite`**. The choice came from running four real mixed
Portuguese/English dictations through ten engines:

| Engine | Time per clip | Result |
|---|---|---|
| **Gemini 3.1 Flash-Lite** | **~2.3 s** | Best of the fast engines: product names right, slang kept |
| Gemini 2.5 Flash (old default) | ~2 s | Similar-word mix-ups, "Cloud Code" for "Claude Code" |
| Gemini 3.5 Flash | ~5 s | Good |
| Gemini 3.8 Flash / 2.5 Pro | 14 s / 25 s | Near-perfect, too slow for a hotkey |
| OpenAI gpt-4o(-mini)-transcribe | 1.5 to 4.3 s | Good, recurring name errors |
| Local Whisper turbo / medium (CPU) | 23 to 61 s | Slower than real time, more errors |

Full table and notes in the README, [Speech engines compared](README.md#speech-engines-compared).

**Recommendation:** Gemini 3.1 Flash-Lite. Same speed as before, far fewer errors,
and it costs fractions of a cent per dictation. Local Whisper stays as the free and
private option; it is slower and less accurate on a CPU.

The Gemini text model (translation, coach, Jira) is unchanged: `gemini-2.5-flash`.

## Also new

- **Vocabulary** (Settings): comma-separated names and jargon sent with every cloud
  transcription. The Gemini prompt also tells the model the speaker may mix languages and
  to keep each word in the language it was spoken.
- **Clip log** (off by default since 4.0.1, a Settings checkbox since 4.1.0): keeps the last 30
  recordings locally in `~/.local/state/bananafone/clips` (WAV + JSON with engine, model,
  time and both texts) so transcription problems can be checked against the real audio.
  Nothing is uploaded.
- `BANANAPHONE_DEVTOOLS=1` opens the web view's developer tools.

## Upgrading

- **Windows installer / portable zip / AppImage:** download from the release; settings,
  history and coach stats in `~/.config/bananafone/` are kept.
- **From source on Linux:** `git pull && ./install.sh`. The installer adds WebKitGTK 4.1 and
  the build packages PyGObject needs (`libgirepository-2.0-dev`, `libcairo2-dev`,
  `pkg-config`); `python3-tk` is no longer needed.
- **From source on Windows:** run `install_windows.ps1` again; WebView2 is already part of
  Windows 10/11.
- If you set `BANANAFONE_GEMINI_MODEL` yourself, your value still wins.

## Known limits

- 4.0 was developed and tested on Linux (GNOME, Wayland). The Windows build comes from
  the same code and CI, but has had less real-world use. Please open an issue if
  anything looks off.
- On Linux the hotkey still needs the GNOME shortcut that `install.sh` creates.
- The AppImage draws its window with the system's WebKitGTK 4.1 (`gir1.2-webkit2-4.1` on Debian/Ubuntu); install it if the app does not open.
