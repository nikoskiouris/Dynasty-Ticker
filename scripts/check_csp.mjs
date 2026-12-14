// Static pages and function responses must enforce the same browser policies.
// Use the build's Python 3.12 TOML reader so invalid syntax also fails the build.
import { execFileSync } from "node:child_process";
import { SECURITY_HEADERS } from "../netlify/lib/security-headers.js";

const rules = JSON.parse(execFileSync("python3", ["-c", `
import json, tomllib
with open("netlify.toml", "rb") as config:
    print(json.dumps(tomllib.load(config)["headers"]))
`], { encoding: "utf8" }));
const staticHeaders = rules.find(rule => rule.for === "/*")?.values;
if (!SECURITY_HEADERS["Content-Security-Policy"]) throw new Error("Missing function CSP");
for (const [name, expected] of Object.entries(SECURITY_HEADERS)) {
  if (staticHeaders?.[name] !== expected) {
    throw new Error(`${name} differs between netlify.toml (/*) and netlify/lib/security-headers.js`);
  }
}
console.log("Static and function security headers match.");
