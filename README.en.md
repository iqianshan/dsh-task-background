# Task Background · dsh-task-background

Give each DeepSeek Harness conversation task its own background image. The plugin uses official additive slots instead of replacing the conversation, messages, or composer.

## Features

- **Per-task backgrounds**: a selection affects only the current main conversation; new tasks keep the default background. Embedded subagent viewers do not show a separate picker; opening that task in the main view enables its own setting.
- **Shared image library**: upload, browse, and delete images under “Settings → Task Background”.
- **Adjustable blur**: tune the selected image from 0 to 40 px; the default is 14 px.
- **Readability wash**: a theme-colored layer keeps messages and the composer above the backdrop.
- **One-click reset**: restore the current task’s default background at any time.
- **Local data**: original images are stored as individual files; metadata and task mappings stay in this DSH environment’s plugin KV storage. Nothing is sent to an external service. Legacy library data is migrated automatically.

## Usage

1. Open “Settings → Task Background” and upload PNG, JPEG, WebP, or GIF images. A 16:9 image of at least 1600×900 is recommended. Each image may be up to 8 MB, with a 40-image library limit.
2. Return to a task and click the image button to the right of “Workspace changes” in the composer.
3. Choose an image and adjust its blur. Use “Restore default background” to clear this task’s selection.
4. Deleting a library image also clears every task assignment that references it.

## Compatibility

Developed against the DeepSeek Harness **0.2.2-rc.5** Web/Desktop interface. The declared range is `>=0.2.2-rc.5`; verify slot behavior after future upgrades.

## Development

The package ships prebuilt `lib/index.js` and `lib/client.js`, with one small DSH path-resolution runtime dependency and no install scripts.

```bash
npm test
npm pack --dry-run
```

The Host half declares `connection`, `webServer`, `storage`, `storage.backend.json`, and `attachments`; the Client half declares `slots`, `locale`, and `connection`. RPC uses the DSH-authenticated local `/dsh-task-background` route and opens no additional listener. Fixed dialogs use a React portal to `document.body`, and visual styling uses DSH theme tokens.

## License

MIT © 谦山
