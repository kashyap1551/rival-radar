Round SHOWCASE-1: README and showcase pictures. Chinmay's instruction, given by pasting this. git pull on main first (PR #35 is merged), make branch rr-43-showcase, save this message as docs/rounds/SHOWCASE-1.md, then work.
Rules unchanged (CLAUDE.md, never read .env*, no paid AI call, no access code typed, push, no merge, no attribution lines).
1. Showcase pictures of the new version, from a local build with the India sample (no AI call, light theme), saved in docs/pictures/showcase/ with exactly these names: desktop-hero.png (the report's main view, 1440x900, deviceScaleFactor 2), desktop-new.png (the market map, 1440x900, deviceScaleFactor 2), phone.png (the main view at 390x844, deviceScaleFactor 3). No keys or access code visible. Look at each picture once and retake it if anything is cut off or empty.
2. README: use desktop-hero.png as the top picture and desktop-new.png beside "What is new". Keep the wording the reviewer approved.
3. Run verify, commit and push. Tell me the three picture paths and the commit.

## Fixes, pasted afterwards

Fixes to SHOWCASE-1, from the reviewer, on rr-43-showcase:
1. desktop-new.png must show all five competitors on the market map: take it with a taller viewport (1440x1100, deviceScaleFactor 2) or scroll so the whole chart fits. Look at it once.
2. Bring back the product's main promise: add a fourth picture, proof.png (a claim with its quote and source opened beside it, 1440x900, deviceScaleFactor 2), and show it in the README under the part that explains how claims are checked.
3. Add sharp to devDependencies in package.json, since the picture script uses it.
4. The two new picture descriptions are approved by the reviewer, at the owner's request (record them as the reviewer's).
5. Verify, commit and push. No merge, no attribution lines.
