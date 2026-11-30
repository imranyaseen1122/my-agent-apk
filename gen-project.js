// Generate the My Agent TWA project directly with @bubblewrap/core,
// bypassing `bubblewrap init` (its fetch-h2 client cannot use this VM's
// egress proxy). Node's native fetch IS proxy-aware (NODE_USE_ENV_PROXY=1),
// so we patch FetchUtils to use it.
const fs = require('fs');
const path = require('path');
const corePath = '/home/hatch/workspace/.npm-global/lib/node_modules/@bubblewrap/cli/node_modules/@bubblewrap/core';
const core = require(corePath);
const { fetchUtils } = require(corePath + '/dist/lib/FetchUtils');

fetchUtils.fetch = async (input) => global.fetch(input, { redirect: 'follow' });
fetchUtils.downloadFile = async (url, dest, progressCallback) => {
  const res = await global.fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('download failed ' + res.status + ' for ' + url);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  if (progressCallback) progressCallback(buf.length, buf.length);
};

(async () => {
  const targetDir = process.cwd();
  const webManifest = JSON.parse(fs.readFileSync('/home/hatch/workspace/my-agent/public/manifest.json', 'utf8'));
  const manifestUrl = new URL('https://my-agent-chi-eight.vercel.app/manifest.json');
  const twaManifest = core.TwaManifest.fromWebManifestJson(manifestUrl, webManifest);
  twaManifest.signingKey.path = path.join(targetDir, 'android.keystore');
  twaManifest.signingKey.alias = 'android';
  const err = twaManifest.validate();
  if (err) throw new Error('Invalid TWA Manifest: ' + err);
  await twaManifest.saveToFile(path.join(targetDir, 'twa-manifest.json'));
  const gen = new core.TwaGenerator();
  const log = new core.ConsoleLog('gen');
  await gen.createTwaProject(targetDir, twaManifest, log, () => {});
  console.log('PROJECT_GENERATED');
  console.log('packageId=' + twaManifest.packageId);
  console.log('host=' + twaManifest.host);
  console.log('startUrl=' + twaManifest.startUrl);
})().catch((e) => { console.error('GEN_FAILED', e && e.stack || e); process.exit(1); });
