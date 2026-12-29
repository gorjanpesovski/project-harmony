const port = process.env.PORT || "5280";
process.env.PORT = port;
process.env.HOST = "127.0.0.1";
process.env.BODY_SIZE_LIMIT = "600M"; // for the nodes.db of a project in a proposal
process.env.ORIGIN = `http://127.0.0.1:${port}`;
await import("./build/index.js");
console.log(`Harmony: http://127.0.0.1:${port}`);
