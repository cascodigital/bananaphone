# bananaphone

A desktop dictation tool for support engineers that turns speech in Portuguese, Spanish or English into clean text, Jira ticket notes and language-learning feedback, using cloud or fully local AI.

![License](https://img.shields.io/badge/license-MIT-blue) ![Python](https://img.shields.io/badge/python-3.10%2B-blue) ![Status](https://img.shields.io/badge/status-active-green)

<img src="docs/screenshots/dictate-coach.png" alt="BananaPhone dictating in English with the language coach" width="680">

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
- **Promote a dictation to Jira Mode** with a spoken trigger phrase, the **→ JIRA** button or `Ctrl+Shift+J`.
- **Choose where data goes**: OpenAI or Gemini in the cloud, or local Whisper and Ollama with no cloud calls.
- **Keep a Jira history** of the last 10 generated tickets for reopening or copying.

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

- The app is a single file, `bananaphone.py`, with a CustomTkinter UI. `bananafone.py` is the legacy 1.x app, kept for reference ([README_V1.md](README_V1.md)).
- Text tasks use the OpenAI Chat Completions API shape, so any OpenAI-compatible endpoint works: OpenAI, Gemini's OpenAI-compatible endpoint, a local Ollama / llama.cpp / LM Studio server, or a custom URL.
- Gemini has no Whisper-style transcription endpoint, so Gemini speech uses native `generateContent` with the WAV inline. Local text providers have no cloud speech-to-text, so API-mode speech falls back to OpenAI.
- Gemini 2.5 thinking is capped per task (`reasoning_effort` none for translation, low for the coach and Jira) to avoid latency spikes.
- The coach runs on its own thread after the text is already on the clipboard, so it cannot delay or break a dictation.
- On the offline path, Jira section structure is checked deterministically and repaired if needed, and the Customer Comment is re-derived in a separate jargon-stripping pass so internal tooling details do not reach the end user.
- Recording always releases the microphone on its own: after a period with no speech, after a maximum recording length, or when the input device stops delivering audio.
- On Wayland the in-process `pynput` global hotkey listener is disabled (it caused XWayland modifier locks). The Linux installer registers a GNOME shortcut that calls `~/.local/bin/bananaphone-toggle`, which signals the running app through `~/.config/bananafone/command.json`.

## Requirements

- Windows or Linux (apt, dnf or pacman based distributions for `install.sh`)
- Python 3.10+ (3.13+ supported via `audioop-lts`), `tkinter`, PortAudio and a working microphone
- Python packages in `requirements.txt`: faster-whisper, SpeechRecognition, numpy, PyAudio, customtkinter, pynput
- One of:
  - an OpenAI API key and/or a Gemini API key (cloud), or
  - Ollama for the offline path (installable from Settings or with `--with-ollama`); no key required
- Linux clipboard: `wl-copy` (Wayland) or `xclip` (X11)

## Quick start

Prebuilt Windows installers, portable zips and a Linux AppImage are published on the
[Releases page](https://github.com/cascodigital/bananaphone/releases/latest), each with a `.sha256` checksum.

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

<img src="docs/screenshots/settings-coach.png" alt="Settings panel with provider, coach and Jira options" width="420">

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
| Jira trigger phrases (Settings) | No | `banana jira, gera o jira, gerar o jira, generate jira, make it a ticket` | Spoken phrases that promote a dictation into Jira Mode (the Portuguese defaults mean "generate the Jira") |
| `OPENAI_API_KEY` | For OpenAI | — | OpenAI key (alternative to entering it in Settings) |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | For Gemini | — | Gemini key (alternative to entering it in Settings) |
| `BANANAFONE_OPENAI_KEY_FILE` | No | a built-in default path | Markdown key file to read OpenAI/Gemini keys from, e.g. `BANANAFONE_OPENAI_KEY_FILE=~/.config/bananafone/ai-keys.md`. `chaves.txt` next to the script and `~/.config/bananafone/ai-keys.md` are also checked |
| `BANANAFONE_OPENAI_MODEL` | No | `gpt-4o-mini-transcribe` | OpenAI speech model |
| `BANANAFONE_OPENAI_TEXT_MODEL` | No | `gpt-4o-mini` | OpenAI text model |
| `BANANAFONE_GEMINI_MODEL` / `BANANAFONE_GEMINI_TEXT_MODEL` | No | `gemini-2.5-flash` | Gemini speech / text model |
| `BANANAFONE_OPENAI_TRANSCRIPT_URL`, `BANANAFONE_OPENAI_CHAT_URL`, `BANANAFONE_GEMINI_GENERATE_URL` | No | public endpoints | Endpoint overrides |
| `BANANAPHONE_V2_SILENCE_TIMEOUT` | No | `3` | Default silence timeout in seconds, used until one is saved in Settings |
| `BANANAFONE_MIN_SPEECH_SECONDS` | No | `0.35` | Minimum speech length accepted |
| `BANANAFONE_SILENCE_RMS_MULTIPLIER` | No | `1.35` | Silence detection sensitivity |
| `BANANAFONE_NO_SPEECH_SECONDS` | No | `15` | Stop and release the microphone if no speech is heard |
| `BANANAFONE_MAX_RECORDING_SECONDS` | No | `600` | Maximum length of one recording |
| `BANANAFONE_MIC_STALL_SECONDS` | No | `3` | Stop if the input device stops delivering audio |
| `BANANAPHONE_FORCE_PYNPUT` | No | unset | Force the `pynput` global hotkey listener on Wayland |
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
| Send transcript to Jira Mode | `Ctrl+Shift+J`, the **→ JIRA** button, or end the dictation with a trigger phrase |
| Translate pasted text | **Translate** tab, `Ctrl+Enter` |
| Edit generated text before copying | **Edit** toggle on each panel |
| Reuse a past ticket | **History** tab: select, then **Reopen**, **Copy Customer** or **Copy Internal** |

<img src="docs/screenshots/jira-mode.png" alt="Jira Mode workspace" width="620">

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

Release notes for the 3.0 feature release are in [RELEASE_NOTES_3.0.0.md](RELEASE_NOTES_3.0.0.md);
fixes in 3.0.1 to 3.0.4, open issues and plans are tracked in [FUTURE_RELEASES.md](FUTURE_RELEASES.md);
per-version downloads are on the [Releases page](https://github.com/cascodigital/bananaphone/releases).

## Limitations

- Supported languages are Portuguese (Brazilian), Spanish and English only.
- Cloud providers receive the audio and/or text; only the local Whisper + Ollama path keeps both on the machine. The main window shows the active path, but the choice is the user's.
- On Wayland there is no in-process global hotkey; `Ctrl+Shift+D` depends on the GNOME shortcut created by `install.sh` (other desktops must bind `bananaphone-toggle` manually).
- A desktop-wide text-selection freeze on Linux/Wayland while the app runs is under investigation (see [FUTURE_RELEASES.md](FUTURE_RELEASES.md)).
- The coach is disabled in Jira Mode and only runs when the spoken language differs from the configured first language.
- Offline quality depends on the local model; the 7B model runs on CPU, the 14B model needs a GPU for usable speed.
- API keys are stored in plain text in the local settings file.

## Support

BananaPhone is free and MIT-licensed, and always will be. If it saved you a few tickets' worth of typing, you can buy me a coffee —
entirely optional, nothing is gated.

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/cascodigital)

## License

MIT — see [LICENSE](LICENSE).
