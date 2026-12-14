# 🍌 BananaPhone

**Primate talks. I make sense. Now I teach.**

You dictate case notes in the language your brain actually uses — Portuguese, Spanish or English.
BananaPhone returns clean text for the language your ticket needs, puts it on the clipboard, and
politely points out the mistakes you keep making. Evolution, but for paperwork.

![License](https://img.shields.io/badge/license-MIT-blue) ![Python](https://img.shields.io/badge/python-3.10%2B-blue) ![Status](https://img.shields.io/badge/status-active-green)

<img src="docs/screenshots/dictate.png" alt="BananaPhone 4.0 dictating in English with the language coach" width="760">

> **4.0** is a new window: the whole interface was rebuilt as a web view (glass panels, one big
> talk button, a live mic meter), with every 3.x feature kept. The default Gemini speech model is
> now **Gemini 3.1 Flash-Lite**, picked after a benchmark on real dictations (see
> [Speech engines compared](#speech-engines-compared)). Release notes:
> [RELEASE_NOTES_4.0.0.md](RELEASE_NOTES_4.0.0.md).

## Overview

Working tickets in a second language usually means a translator, a text editor and the ticket
system open for every note: dictate or type in your first language, move the text between windows,
clean it up, then paste it into the ticket. BananaPhone (the app name used in the UI) reduces that
to one hotkey. You speak in the language you think in, and clean text in the language the ticket
needs is copied to the clipboard. Jira Mode turns rough call notes into a customer-facing reply and
an internal worklog in one step, and the language coach explains recurring mistakes in your own
language. Speech and text processing run either in the cloud (OpenAI, Gemini) or fully offline
(`faster-whisper` + Ollama), and the main window always states which path is in use and whether
audio or ticket text leaves the machine.

## Features

- **Dictate** in Portuguese, Spanish or English and get output in any of the three. `Raw` preserves your words; `Professional` rewrites for the audience.
- **Generate Jira notes** from dictated call notes: a Customer Comment and an Internal Note, with profiles and one-click rewrites (shorter, more technical, more customer-friendly, include follow-up, escalation handoff, audit and compliance, root cause analysis, KB article draft).
- **Coach the speaker**: one correction in Simple mode or up to four in Advanced mode, written in your first language, with a per-category count over the last 30 corrections. Coach output is shown in its own panel and never goes to the clipboard or the Jira note.
- **Restyle** an existing dictation between `Raw` and `Professional` without dictating again; each style is generated once per dictation and cached.
- **Translate pasted text** (e-mails, chats, tickets) while keeping line breaks, lists, IDs, error codes, paths and commands intact.
- **Promote a dictation to Jira Mode** with a spoken trigger phrase, the **→ Jira** button or `Ctrl+Shift+J`.
- **Choose where data goes**: OpenAI or Gemini in the cloud, or local Whisper and Ollama with no cloud calls.
- **Keep a Jira history** of the last 10 generated tickets for reopening or copying.
- **Teach it your words**: a Vocabulary list (product names, people, jargon) is sent with every cloud transcription so names stop coming back misspelled.
- **See what it heard**: the talk button doubles as a live microphone meter, and the status line under it says what is happening at every step.

| | |
|---|---|
| <img src="docs/screenshots/recording.png" alt="Recording with live mic meter" width="420"> | <img src="docs/screenshots/translate.png" alt="Translate pasted text" width="420"> |
| Recording: the button turns red, the meter follows your voice, silence stops it | Translate tab: paste an e-mail or chat, `Ctrl+Enter` |

## How it works

```
 mic --> Speech-to-text                    --> raw text (the language spoken)
         OpenAI /audio/transcriptions             |
         Gemini generateContent (WAV)             v
         faster-whisper (offline)           Text AI  -- style: Raw | Professional
                                                  |
                                 +----------------+----------------+
                                 v                                 v
                              DICTATE                          JIRA MODE
                       polished / translated text            customer reply
                              -> clipboard                  + internal note
                                 |
                                 +--> LANGUAGE COACH  (only when the spoken
                                      raw vs polished   language is not the
                                      -> panel only,    user's first; never
                                      never clipboard   in Jira Mode)
```

- The app logic is `bananaphone.py`; the window is HTML/CSS/JS in `ui/`, rendered by pywebview (WebView2 on Windows, WebKitGTK on Linux). Python owns all state and pushes it to the page; the page sends actions back. `bananafone.py` is the legacy 1.x app, kept for reference ([README_V1.md](README_V1.md)).
- Text tasks use the OpenAI Chat Completions API shape, so any OpenAI-compatible endpoint works: OpenAI, Gemini's OpenAI-compatible endpoint, a local Ollama / llama.cpp / LM Studio server, or a custom URL.
- Gemini has no Whisper-style transcription endpoint, so Gemini speech uses native `generateContent` with the WAV inline. Local text providers have no cloud speech-to-text, so API-mode speech falls back to OpenAI.
- Gemini speech defaults to `gemini-3.1-flash-lite` (override with `BANANAFONE_GEMINI_MODEL`); Gemini text tasks stay on `gemini-2.5-flash`. The speech prompt carries your Vocabulary list and tells the model the speaker may mix languages, so each word is kept in the language it was spoken.
- Gemini 2.5 thinking is capped per task (`reasoning_effort` none for translation, low for the coach and Jira) to avoid latency spikes.
- The coach runs on its own thread after the text is already on the clipboard, so it cannot delay or break a dictation.
- On the offline path, Jira section structure is checked deterministically and repaired if needed, and the Customer Comment is re-derived in a separate jargon-stripping pass so internal tooling details do not reach the end user.
- Recording always releases the microphone on its own: after a period with no speech, after a maximum recording length, or when the input device stops delivering audio.
- On Wayland the in-process `pynput` global hotkey listener is disabled (it caused XWayland modifier locks). The Linux installer registers a GNOME shortcut that calls `~/.local/bin/bananaphone-toggle`, which signals the running app through `~/.config/bananafone/command.json`.

## Requirements

- Windows or Linux (apt, dnf or pacman based distributions for `install.sh`)
- Python 3.10+ (3.13+ supported via `audioop-lts`), a system web view (WebView2 on Windows 10/11, WebKitGTK 4.1 on Linux), PortAudio and a working microphone
- Python packages in `requirements.txt`: faster-whisper, SpeechRecognition, numpy, PyAudio, pywebview, pynput
- One of:
  - an OpenAI API key and/or a Gemini API key (cloud), or
  - Ollama for the offline path (installable from Settings or with `--with-ollama`); no key required
- Linux clipboard: `wl-copy` (Wayland) or `xclip` (X11)

## Quick start

Prebuilt Windows installers, portable zips and a Linux AppImage are published on the
[Releases page](https://github.com/cascodigital/bananaphone/releases/latest), each with a `.sha256` checksum.
The AppImage uses the system's WebKitGTK 4.1 (`libwebkit2gtk-4.1-0` / `gir1.2-webkit2-4.1` on Debian and Ubuntu, `webkit2gtk4.1` on Fedora, `webkit2gtk-4.1` on Arch), which most GNOME desktops already have.

From source on Linux:

1. Clone the repository:
   ```bash
   git clone https://github.com/cascodigital/bananaphone.git
   cd bananaphone
   ```
2. Install system packages, the virtualenv and the launcher (add `--with-ollama` for the offline path):
   ```bash
   ./install.sh
   ```
3. Start the app, open **Settings**, choose a provider and enter a key (or click **Download offline models**):
   ```bash
   ./.venv/bin/python bananaphone.py
   ```
4. Press `Ctrl+Shift+D`, speak, and paste the result from the clipboard.

From source on Windows: double-click `Install-BananaPhone.bat`, or run `.\install_windows.ps1`
(`-WithOllama` to also install Ollama). The installer picks a PyAudio-compatible Python via winget
if needed and copies the app to `%LOCALAPPDATA%\BananaPhone`. See [README_WINDOWS.md](README_WINDOWS.md).

## Configuration

Most settings live in the in-app **Settings** panel and are stored in `~/.config/bananafone/settings_v2.json`
(the `bananafone` directory name is kept for backward compatibility). Jira history is kept in
`~/.config/bananafone/jira_history.json`, coach statistics in `~/.config/bananafone/coach_profile.json`,
and logs in `~/.local/state/bananafone/bananaphone.log`.

| | |
|---|---|
| <img src="docs/screenshots/settings.png" alt="Settings: provider, model, test connection and vocabulary" width="420"> | <img src="docs/screenshots/profiles.png" alt="Jira profiles editor" width="420"> |
| Settings: one provider for everything, **Test connection**, Vocabulary | Jira profiles: tone, length, sections; clone a built-in to customize |

| Variable / key | Required | Default | Description |
|---|---|---|---|
| AI provider (Settings) | Yes | OpenAI | One selector for speech, translation and Jira text: OpenAI, Gemini, Ollama or a custom OpenAI-compatible URL |
| Model / server URL (Settings) | No | per provider | Ollama default `qwen2.5:7b` (a `qwen2.5:14b` tier is also offered), server `http://localhost:11434/v1` |
| Output style (Settings) | No | `Professional` | `Raw` or `Professional` |
| Silence timeout (Settings) | No | 3 s | Auto-stop after silence: 3 / 4 / 5 / 8 s |
| My first language (Settings) | No | OS locale | Never coached; the language corrections are written in |
| Coach (Settings) | No | on | Correct the English/Spanish you speak |
| Coach detail (Settings) | No | Simple | `Simple` (one correction) or `Advanced` (up to four) |
| Polish same-language dictation (Settings) | No | on | Off restores pre-3.0 behaviour (raw transcript pasted as-is) |
| Auto-generate after each dictation (Settings) | No | off | Generate Jira notes without clicking **Generate** |
| Vocabulary (Settings) | No | empty | Comma-separated names and jargon sent to the cloud speech engine with every recording (max 1500 characters) |
| Keep my last 30 recordings (Settings) | No | off | Saves each recording (WAV + JSON with what the engine heard) in `~/.local/state/bananafone/clips`, to check transcription errors against the real audio. Never leaves the machine |
| Jira trigger phrases (Settings) | No | `banana jira, gera o jira, gerar o jira, generate jira, make it a ticket` | Spoken phrases that promote a dictation into Jira Mode (the Portuguese defaults mean "generate the Jira") |
| `OPENAI_API_KEY` | For OpenAI | — | OpenAI key (alternative to entering it in Settings) |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | For Gemini | — | Gemini key (alternative to entering it in Settings) |
| `BANANAFONE_OPENAI_KEY_FILE` | No | a built-in default path | Markdown key file to read OpenAI/Gemini keys from, e.g. `BANANAFONE_OPENAI_KEY_FILE=~/.config/bananafone/ai-keys.md`. `chaves.txt` next to the script and `~/.config/bananafone/ai-keys.md` are also checked |
| `BANANAFONE_OPENAI_MODEL` | No | `gpt-4o-mini-transcribe` | OpenAI speech model |
| `BANANAFONE_OPENAI_TEXT_MODEL` | No | `gpt-4o-mini` | OpenAI text model |
| `BANANAFONE_GEMINI_MODEL` | No | `gemini-3.1-flash-lite` | Gemini speech model |
| `BANANAFONE_GEMINI_TEXT_MODEL` | No | `gemini-2.5-flash` | Gemini text model (translation, coach, Jira) |
| `BANANAFONE_OPENAI_TRANSCRIPT_URL`, `BANANAFONE_OPENAI_CHAT_URL`, `BANANAFONE_GEMINI_GENERATE_URL` | No | public endpoints | Endpoint overrides |
| `BANANAPHONE_V2_SILENCE_TIMEOUT` | No | `3` | Default silence timeout in seconds, used until one is saved in Settings |
| `BANANAFONE_MIN_SPEECH_SECONDS` | No | `0.35` | Minimum speech length accepted |
| `BANANAFONE_SILENCE_RMS_MULTIPLIER` | No | `1.35` | Silence detection sensitivity |
| `BANANAFONE_NO_SPEECH_SECONDS` | No | `15` | Stop and release the microphone if no speech is heard |
| `BANANAFONE_MAX_RECORDING_SECONDS` | No | `600` | Maximum length of one recording |
| `BANANAFONE_MIC_STALL_SECONDS` | No | `3` | Stop if the input device stops delivering audio |
| `BANANAPHONE_FORCE_PYNPUT` | No | unset | Force the `pynput` global hotkey listener on Wayland |
| `BANANAPHONE_KEEP_CLIPS` | No | unset | Overrides the Settings checkbox: `0` forces the clip log off, `N` forces it on and keeps N recordings |
| `BANANAPHONE_DEVTOOLS` | No | unset | `1` opens the web view's developer tools |
| `BANANAPHONE_GITHUB_REPO` | No | `cascodigital/bananaphone` | Repository checked for updates |

API keys are resolved in this order: environment variable, key saved in Settings, then the key
files. In a key file, the OpenAI key is read from a line containing `OpenAI (Speech):` with the key
in backticks, and the Gemini key from a line containing `Gemini` with an `AIza...` key in backticks:

```md
- **OpenAI (Speech):** `sk-your-key-here`
- **Gemini:** `AIza-your-key-here`
```

## Usage

| Action | How |
|---|---|
| Quick dictation (toggle) | `Ctrl+Shift+D` |
| Send transcript to Jira Mode | `Ctrl+Shift+J`, the **→ Jira** button, or end the dictation with a trigger phrase |
| Translate pasted text | **Translate** tab, `Ctrl+Enter` |
| Edit generated text before copying | **Edit** toggle on each panel |
| Reuse a past ticket | **History** tab: select, then **Reopen**, **Copy Customer** or **Copy Internal** |

<img src="docs/screenshots/jira.png" alt="Jira Mode: notes, profile, Generate, Customer Comment" width="760">

### Jira Mode example

Sample input, dictated in Portuguese during a call:

> *"cliente reportou que o Outlook está travado em 'Tentando conectar' desde hoje de manhã, verifiquei o painel do Microsoft 365, tudo verde, recriei o perfil do Outlook, limpei as credenciais em cache no Gerenciador de Credenciais e testei pelo Outlook Web, funciona normal por lá, o problema continua só no desktop, pedi pro usuário reiniciar, aguardando confirmação"*

English gloss: the customer reported Outlook stuck on "Trying to connect" since this morning; the
Microsoft 365 health dashboard was all green; the Outlook profile was recreated and cached
credentials cleared in Credential Manager; Outlook Web works normally, the problem is only in the
desktop app; the user was asked to restart and confirmation is pending.

Customer Comment produced:

> We've addressed the issue you reported with Outlook freezing and showing "trying to connect" since this morning. We've performed some troubleshooting steps, and we now ask that you please restart your computer. Once restarted, please let us know if Outlook is working correctly.

Internal Note produced:

> **Issue:** User reported Outlook freezing and showing "trying to connect" since this morning.
> **Investigation:** Checked the Microsoft 365 health dashboard; all services green. Tested Outlook Web Access (OWA), working normally. The issue appears isolated to the desktop application.
> **Actions:** Recreated the Outlook profile. Cleared cached credentials in Credential Manager. Asked the user to restart their machine.
> **Result:** Pending user restart.

### Language coach example

English dictated by a Portuguese speaker: *"The watch just stopped in my pulse"* produces

```
"in my pulse" -> "on my wrist"   (Pulso em português é 'wrist' em inglês.)
False friend  [4x]
```

The explanation is written in the speaker's first language (here: "*Pulso* in Portuguese is
*wrist* in English."). `[4x]` is how often that category appeared in the last 30 corrections. The
coach result arrives after the text is already copied.

Release notes: [4.1.1](RELEASE_NOTES_4.1.1.md), [4.1.0](RELEASE_NOTES_4.1.0.md), [4.0.1](RELEASE_NOTES_4.0.1.md), [4.0.0](RELEASE_NOTES_4.0.0.md), [3.0.0](RELEASE_NOTES_3.0.0.md);
fixes in 3.0.1 to 3.0.4, open issues and plans are tracked in [FUTURE_RELEASES.md](FUTURE_RELEASES.md);
per-version downloads are on the [Releases page](https://github.com/cascodigital/bananaphone/releases).

## Speech engines compared

Transcription quality is most of what you feel. To pick the 4.0 default, four real dictations by
the author (two in English, two in Brazilian Portuguese, 24 to 38 seconds each, ordinary laptop
microphone, IT jargon and product names mixed in) were run through every engine the app can use.
Same audio, same prompt, December 2026. Times are wall clock for one clip, network included.

| Engine | Time per clip | What it got wrong |
|---|---|---|
| **Gemini 3.1 Flash-Lite** (new default) | **~2.3 s** | Almost nothing: product names right, Portuguese slang kept. Smooths an occasional English grammar slip |
| Gemini 2.5 Flash (old default) | ~2 s | Mishears similar words ("editando" for "ditando"), "Cloud Code" for "Claude Code", invented phrases on fast speech |
| Gemini 2.5 Flash + Vocabulary | ~2 s | Slightly better; still the most errors among cloud models |
| Gemini 3.5 Flash | ~5 s | Good |
| Gemini 3.8 Flash | ~14 s | Near-perfect, too slow for a hotkey |
| Gemini 2.5 Pro | ~25 s | Near-perfect, too slow for a hotkey |
| OpenAI gpt-4o-transcribe | 2.4 to 4.3 s | Good, but "Cloud Code" every time |
| OpenAI gpt-4o-mini-transcribe | 1.5 to 2.6 s | Decent; same name errors |
| Local Whisper large-v3-turbo (CPU) | 23 to 46 s | Name errors, invented words |
| Local Whisper medium (CPU) | 43 to 61 s | Formal Portuguese ("você" for "tu"), similar-word errors |

Local runs used `faster-whisper` on a 12-thread laptop CPU with no GPU.

**Recommendation: use Gemini 3.1 Flash-Lite.** It is as fast as the old default, it is the most
accurate of the fast engines, and it costs very little: about US$0.50 per million audio tokens,
which works out to well under one US cent for a 30-second dictation (a heavy day of dictation
stays in cents). Prices change; check Google's pricing page. Free-tier Gemini keys also work, with
Google's rate limits and data terms.

**Local Whisper is the private option, not the better one.** It keeps audio on the machine and costs
nothing, but on a CPU it takes longer than you spoke and makes more mistakes. A GPU makes it fast;
it does not make it more accurate. NPUs in newer laptops are not used by `faster-whisper`
(CTranslate2); they would need an OpenVINO or ONNX Runtime build.

The coach compares what you said with the polished text. Flash-Lite occasionally fixes a small
English grammar mistake while transcribing, and a mistake it hides is one the coach cannot point
out. If coaching matters more than speed, `BANANAFONE_GEMINI_MODEL=gemini-3.5-flash` is the
closer listener.

Fill in **Settings → Vocabulary** with the names you say every day; it helps every cloud engine.

## Limitations

- Supported languages are Portuguese (Brazilian), Spanish and English only.
- Cloud providers receive the audio and/or text; only the local Whisper + Ollama path keeps both on the machine. The main window shows the active path, but the choice is the user's.
- On Wayland there is no in-process global hotkey; `Ctrl+Shift+D` depends on the GNOME shortcut created by `install.sh` (other desktops must bind `bananaphone-toggle` manually).
- A desktop-wide text-selection freeze on Linux/Wayland was investigated under the 3.x Tk window (see [FUTURE_RELEASES.md](FUTURE_RELEASES.md)). 4.0 no longer uses Tk; it has not been seen since, but not long enough to call it fixed.
- The coach is disabled in Jira Mode and only runs when the spoken language differs from the configured first language.
- Offline quality depends on the local model; the 7B model runs on CPU, the 14B model needs a GPU for usable speed.
- API keys are stored in plain text in the local settings file.

## Support

BananaPhone is free and MIT-licensed, and always will be. If it saved you a few tickets' worth of typing, you can buy me a coffee —
entirely optional, nothing is gated.

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/cascodigital)

## License

MIT — see [LICENSE](LICENSE).
