# Lattices website

The canonical site is https://latticesbygene.com/ with GNX Dashboard at /gnx/. GitHub Pages publishes main from the repository root. The CNAME file records the custom domain.

## Product sources

The desktop registry at C:/Users/Gene/Desktop/Lattices/application_code/main_window/home_widget.py governs application names, icons, controls and layout. The website model is content/apps.json. The 21 application galleries show 335 captures, including 77 in Diafano. Captures marked `gallery: false` are kept out of the gallery and its text-only fallback.

The LATTICES page uses the Diafano palette and Segoe UI from the desktop application, with both websites displayed at 105% on desktop. The LATTICES hero starts in Pentimento edition and Diafano appearance. Its edition and appearance controls remain independent. The Applications gallery has an appearance selector on both desktop and mobile. GNX Dashboard uses its Light palette, type and desktop preview.

Home navigation, application selection, information drawers, edition and appearance controls work in the browser. Application workspaces display exported native layouts with empty inputs and tables. Native Epi artwork appears in the workspaces that use it and uses a still frame when reduced motion is enabled. Processing buttons represent their native controls. The screenshot gallery provides populated application captures.

## Development

Run these commands from the repository root.

```text
pnpm install --frozen-lockfile
pnpm build
pnpm lint
pnpm test
pnpm serve
```

The preview server listens at http://127.0.0.1:8001/. Normal website builds use committed source and assets.

## Files and exports

- scripts/build-native.mjs generates index.html from canonical content and measured native references.
- state.js manages edition and appearance.
- native-home.js and native-shell.js render the home and shell.
- desktop-workspace.js renders measured application controls from content/desktop-layouts/.
- content/home-layouts.json, content/panel-reference.json and content/info-reference.json contain native reference geometry.
- content/capture-source-manifest.json records capture provenance. assets/screens/ contains the approved public captures and responsive derivatives. The legacy full-window masters are at least 3072 × 2048. Diafano captures retain their verified native display or capture-master dimensions. The browser selects an image for the display size and pixel density, and the lightbox opens the full-resolution public capture. The three dark-theme Data Lens wafer grid captures are 3312 × 2204.
- assets/native/ contains native home and information-panel artwork. assets/native/epi/ contains empty-state artwork for the hero workspaces. assets/hero/ contains the mobile Home capture and native Epi stills.

Optional native exports require Windows, Segoe UI, PySide6 and the current desktop source. Pass the desktop source path to scripts/export-home-layouts.py, scripts/export-panel-reference.py or scripts/export-desktop-layouts.py. Set LATTICES_EXPORT_THEME=diafano to refresh just that appearance. The workspace exporter uses a disposable desktop profile. The Diafano hover panels source their capture frames from the reviewed website gallery.

## Maintenance

Keep every registered application represented. Follow the desktop renderer when changing geometry, product wording or visual controls. Preserve theme and edition independence, responsive navigation, keyboard access and reduced motion.

Run the build, syntax checks and relevant tests after changes. Inspect rendered output for visual changes. Commit the intended source changes before publishing. Verification evidence belongs in the external migration audit directory. Git history preserves previous documentation.

The former Artifacts and Yvenne domains serve browser redirect pages that preserve paths, queries and fragments. Their deep links use custom 404 pages and JavaScript. Forwarding depends on continued domain and hosting availability.
