const { spawn } = require("child_process");
const path = require("path");

console.log("=========================================");
console.log("🚀 Starting AI Travel Planner Suite...");
console.log("=========================================\n");

const isWin = process.platform === "win32";

// 1. Start Backend Server
const backend = spawn(process.execPath, ["server.js"], {
  cwd: path.join(__dirname, "backend"),
  stdio: "inherit",
});

backend.on("error", (err) => {
  console.error("❌ Failed to start Backend Server:", err);
});

// 2. Start Frontend Dev Server (via cmd /c on Windows without shell:true)
const frontend = isWin
  ? spawn("cmd", ["/c", "npm", "run", "dev"], {
      cwd: path.join(__dirname, "frontend"),
      stdio: "inherit",
    })
  : spawn("npm", ["run", "dev"], {
      cwd: path.join(__dirname, "frontend"),
      stdio: "inherit",
    });

frontend.on("error", (err) => {
  console.error("❌ Failed to start Frontend Server:", err);
});

// 3. Open Browser after 2.5 seconds
setTimeout(() => {
  const url = "http://localhost:5173";
  console.log(`\n🌐 Opening web application at ${url}...\n`);
  if (isWin) {
    spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
  } else {
    const openCmd = process.platform === "darwin" ? "open" : "xdg-open";
    spawn(openCmd, [url], { stdio: "ignore" });
  }
}, 2500);

// Handle exit cleanly
process.on("SIGINT", () => {
  console.log("\nShutting down servers...");
  backend.kill();
  frontend.kill();
  process.exit();
});
