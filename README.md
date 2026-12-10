# Antigravity Usage Auto-Refresh

A lightweight server-only Paseo plugin that automatically refreshes the built-in Antigravity (`agy`) usage report every 60 minutes.

## Why

Paseo's built-in Antigravity usage source uses `refresh: "manual"`, so it only updates when you manually click **Refresh**. This plugin periodically checks the local Paseo usage cache (`paseo usage --json`) and runs `paseo usage inspect <id> --refresh` only when an Antigravity report is `not_fetched` or older than 60 minutes.

## Install

```bash
paseo plugin install github:BoYanZh/paseo-antigravity-usage-refresh
```

## Notes

- Runs locally via the `paseo` CLI without consuming any LLM tokens.
- Uses an in-flight guard and checks every 10 minutes against the cached timestamp, so manual refreshes or machine sleep will not trigger redundant calls.
- On Windows (until Paseo disables `agy` auto-update during usage fetch), set `agents.providers.antigravity.env.AGY_CLI_DISABLE_AUTO_UPDATE = "1"` in `~/.paseo/config.json` and restart the daemon to avoid `agy`'s background updater popping up Windows Terminal.
