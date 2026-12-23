# Wordbench website

The site lives at https://bradyg7.github.io/wordbench-releases/. Use Node 24, npm ci and Chrome.
The static generator in site/current is authoritative. The former Vite pages are retained for historical reference.

- Run `npm run site:dev` to build a loopback preview with indexing disabled. Restart it after edits.
- Run `npm run test:site` to fetch public release metadata, build site/dist, validate the production manifest and run the release and Chrome checks.
- Keep private feedback and study material out of the repository, logs and artifacts. All three are public.

## Editorial changes

Edit site/current/copy.md for public copy. Under Development, put a new dated entry above the previous entry, after the introduction. Use a level-three heading and a date line like “December 9, 2026 · Released in Bible Workbench 0.3.2”. Explain the reader impact and link to the applicable published release in a sentence. Preserve older dates and links. Use dated corrections for changed plans. Routine fixes belong in docs/releases, one version per file. Review Support, Privacy and whether a tested Guide is available each time. Edit mission.txt once for both appearances. The Home scripture is generated: make-verse.mjs writes verse.json from the Bible database, and copy.md only names the phrase to show.

The photographs are listed in site/current/pictures.mjs with their descriptions. make-pictures.mjs writes the web sizes into site/current/pictures. App screens shown in them hold sample notes, never a real study folder.

The lettering is Old Standard, regular and bold, served from site/current/fonts with its license, oldstandard-OFL.txt. The list of font files is in site/current/pictures.mjs.

Keep the Download placeholders. The generator reads verified public metadata and includes release notes through the current release. The release workflow requests a new build after the assets go live. Missing current notes, a changed asset contract or invalid metadata stop the build. Check the Windows minimum in scripts/site/fetch-release.mjs against platform support before each release.

## Publication and recovery

Pull requests to main run the website checks on any branch that changes site inputs. Changes confined to site/, scripts/site/ and .github/workflows/site.yml skip app tests. This includes the Development journal. Keep app edits separate when possible. Shared dependencies, app workflows and docs/releases still trigger app checks because the app embeds release notes.

A qualifying main change, an app release or manual build generates reviewed-site and review-evidence. Check the digest, source revision, previous Pages revision and reviewed files. Only a successful main build at the current source revision can publish.

After owner approval, dispatch site on main with operation publish, target set to the build run ID, expected set to the current full gh-pages commit and digest set to the approved SHA-256 of candidate.sha256. Only site/dist goes to the root of bradyg7/wordbench-releases on gh-pages. Check the served pages, installer, updater, support link and search directives. If verification times out, inspect the branch before retrying.

Browsers keep style.css for about ten minutes. The build adds a code from its contents to its address on every page, so returning visitors get the matching styles, and publishing stops if a page lacks the right code.

Each publication preserves the prior tree as a parent commit and saves its manifest. To restore with owner approval, use operation restore, the previous full Pages commit as target, the current Pages commit as expected and the previous manifest digest. Recovery adds a commit. No app assets change. A different live installer blocks restoration of stale claims. Reconcile and review a compatible recovery build in that case. The rehearsal can simulate a historical release inside a disposable clone only.
