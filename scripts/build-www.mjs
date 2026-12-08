// Copies the web app into www/, which Capacitor packages into the iOS app.
// The website itself is still served straight from the repository root.
import { cpSync, mkdirSync, rmSync } from "node:fs";

const files = ["index.html", "app.js", "alerts.js", "style.css", "config.js", "icon.svg", "manifest.webmanifest", "privacy.html", "data"];
rmSync("www", { recursive: true, force: true });
mkdirSync("www");
for (const f of files) cpSync(f, `www/${f}`, { recursive: true });
console.log(`www/ ready (${files.length} entries)`);
