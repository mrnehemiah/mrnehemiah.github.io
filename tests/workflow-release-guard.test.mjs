import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/build-zune-android.yml', import.meta.url), 'utf8');

test('release APK workflow only auto-runs on main pushes', () => {
  assert.match(workflow, /push:\s*\n\s+branches:\s*\[main\]/);
});

test('signed GitHub Releases are published only from main', () => {
  assert.match(workflow, /if:\s*\$\{\{\s*github\.ref\s*==\s*'refs\\/heads\\/main'\s*&&\s*env\.ZUNE_BUILD_TYPE\s*==\s*'signed-release'\s*\}\}/);
});
