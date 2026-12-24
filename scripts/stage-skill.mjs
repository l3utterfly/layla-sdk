// Stages the agent skill into dist/skill so it ships inside the npm package.
// Runs at the end of `npm run build`, after tsup has written the declarations.
//
// The Layla Mini-App Creator installs skill updates from this folder through a
// CDN, and package-agent-skill.yml zips it for the GitHub release. Renaming or
// dropping a file here stops the creator from accepting the update.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const path = (relative) => fileURLToPath(new URL(relative, root));

rmSync(path('dist/skill'), { recursive: true, force: true });
cpSync(path('.agents/layla-sdk'), path('dist/skill'), { recursive: true });
// Always the declarations of this build, never a stale local copy.
cpSync(path('dist/index.d.ts'), path('dist/skill/references/types.d.ts'));
