import { spawnSync } from "node:child_process";

// OpenNext runs the package "build" script to build Next.js.
// Guard against recursion: run the plain Next build when called by OpenNext.
const isOpenNextChild = process.env.OPENNEXT_BUILD_CHILD === "1";
const cmd = isOpenNextChild
  ? "next build"
  : "opennextjs-cloudflare build";
const env = { ...process.env };
if (!isOpenNextChild) env.OPENNEXT_BUILD_CHILD = "1";

const result = spawnSync(cmd, { shell: true, stdio: "inherit", env });
process.exit(result.status ?? 1);
