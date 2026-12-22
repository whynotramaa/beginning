import { createServer } from "node:http";

type Mail = { to: string | string[]; subject: string; text: string };
const mails: Mail[] = [];

createServer(async (request, response) => {
  if (request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    mails.push(JSON.parse(body));
  }
  response
    .setHeader("Content-Type", "application/json")
    .end(JSON.stringify(request.url === "/mails" ? mails : { id: crypto.randomUUID() }));
}).listen(Number(process.env.PORT));
