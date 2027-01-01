import { spawn } from "node:child_process";

const port = String(process.env.PORT || "8080");
const host = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";

console.log(`night ready on http://localhost:${port}`);

const child = spawn(
  process.execPath,
  ["./node_modules/next/dist/bin/next", "start", "-H", host, "-p", port],
  { stdio: "inherit", env: process.env },
);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
  });
}

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
