const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const rootDir = path.join(__dirname, "..");
  const srcNodeModules = path.join(rootDir, ".next", "standalone", "node_modules");
  const destNodeModules = path.join(
    context.appOutDir,
    "resources",
    "standalone",
    "node_modules"
  );

  if (!fs.existsSync(srcNodeModules)) {
    throw new Error(`Missing ${srcNodeModules}. Run npm run build first.`);
  }

  console.log(`afterPack: copying standalone node_modules to ${destNodeModules}`);
  fs.cpSync(srcNodeModules, destNodeModules, { recursive: true, force: true });
};
