# Contributing to Windows Local AI Fix

Thank you for helping make local AI setups on Windows more reliable!

## How to Contribute

1. **Report a Windows AI Error**: Open an issue with your `scripts/check-ai-env.bat` output, exact traceback/error string, GPU model, and Windows version.
2. **Add or Update a Troubleshooting Guide**: Add verified fixes under `docs/` with clear symptoms, root cause, commands, and verification steps.
3. **Improve Diagnostic Scripts**: Submit PRs for `scripts/*.bat` following our strict safety rules below.

## Script Safety Rules (Enforced by CI)

Every Windows batch script under `scripts/` must follow these guidelines:

- **UTF-8 Console Code Page**: Start with `@echo off` and `chcp 65001 >nul`.
- **No Deprecated `wmic`**: Use PowerShell (`Get-PSDrive`, `Get-Process`, etc.) instead of `wmic` for Windows 11 compatibility.
- **No Destructive Operations**: Never run `del`, `rmdir`, `rd /s`, `Remove-Item`, or `reg delete` on user data or system keys.
- **CRLF Line Endings**: Enforced via `.gitattributes` for all `*.bat` and `*.cmd` files.
- **Clear Verification**: Print actionable output and pause before exiting so users can read or screenshot results.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
