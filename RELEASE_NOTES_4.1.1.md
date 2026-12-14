# BananaPhone 4.1.1

- **Windows: the app opens again.** Since 4.0 the window icon was passed as a PNG. The Windows
  backend (WinForms) only accepts an `.ico` there and threw an unhandled .NET
  `ArgumentException` ("Argument 'picture' must be a picture that can be used as a Icon"),
  which killed the process (exit `0xE0434352`) before any window appeared - silently, so the
  shortcut just did nothing. Windows now uses `assets/bananaphone.ico`; Linux keeps the PNG.
