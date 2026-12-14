import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type ViteUserConfig } from "astro/config";
import { site } from "./src/config/site";
import { handleApi } from "./src/server/api";
import { canReadToolDocs, isToolDocsPath } from "./src/server/tool-docs-access";
import { setAccountsIo } from "./src/server/accounts";
import { setImageIo, setPublicFileWriter } from "./src/server/images";
import { setArrivalVideoIo } from "./src/server/video-store";
import { setAgendaIo } from "./src/server/agenda-store";
import { setPilotageIo } from "./src/server/pilotage-store";
import { setChecklistIo } from "./src/server/lab-checklist";
import { setParcIo } from "./src/server/parc-store";
import { setQuoteIo } from "./src/server/quote-inbox";

const disk = {
  read: (path: string) => readFile(path, "utf8"),
  write: (path: string, body: string) => writeFile(path, body, "utf8"),
};

setArrivalVideoIo(disk);
setAccountsIo(disk);
setImageIo(disk);
const persist = async (path: string, body: string) => {
  await mkdir(dirname(path), { recursive: true });
  await disk.write(path, body);
};
setQuoteIo({ read: disk.read, write: persist });
setPilotageIo({ read: disk.read, write: persist });
setAgendaIo({ read: disk.read, write: persist });
setChecklistIo({ read: disk.read, write: persist });
setParcIo({ read: disk.read, write: persist });


/** Racine du dépôt, lue par les stores pendant `astro dev`. */
const projectRoot = fileURLToPath(new URL(".", import.meta.url));

setPublicFileWriter(async (relative, data) => {
  const path = `${projectRoot}/${relative}`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
});

function loadServerEnv(): Record<string, string> {
  const serverEnv: Record<string, string> = {};
  try {
    for (const line of readFileSync(fileURLToPath(new URL("./.env", import.meta.url)), "utf8").split(/\r?\n/)) {
      const match = /^([A-Za-z0-9_]+)=(.*)$/.exec(line.trim());
      if (match) serverEnv[match[1]] = match[2].trim();
    }
  } catch {
    /* Les variables du Worker restent la source en production. */
  }
  return serverEnv;
}

(globalThis as { __irisEnv?: Record<string, string> }).__irisEnv = loadServerEnv();

function irisApiPlugin(): NonNullable<ViteUserConfig["plugins"]>[number] {
  const attach = (preview: boolean) => (server: {
    middlewares: {
      use: (
        handler: (
          req: {
            url?: string;
            method?: string;
            headers: Record<string, string | string[] | undefined>;
            on: (event: string, listener: (chunk?: Buffer | string) => void) => void;
          },
          res: NodeResponse,
          next: () => void,
        ) => void,
      ) => void;
    };
  }) => {
    server.middlewares.use(async (req, res, next) => {
      const raw = req.url ?? "";
      (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot = projectRoot;
      (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv = loadServerEnv();
      const pathOnly = raw.split("?")[0] ?? raw;
      // Les pages statiques ne reçoivent pas le cookie : le contrôle se fait avant le rendu.
      if (isToolDocsPath(pathOnly)) {
        const cookie = req.headers.cookie;
        const cookieHeader = Array.isArray(cookie) ? cookie.join("; ") : (cookie ?? null);
        if (!(await canReadToolDocs(cookieHeader))) {
          res.statusCode = 404;
          res.setHeader("content-type", "text/html; charset=utf-8");
          res.setHeader("cache-control", "private, no-store");
          if (preview) {
            try {
              res.end(await readFile(fileURLToPath(new URL("./dist/404.html", import.meta.url)), "utf8"));
            } catch {
              res.end("Page introuvable");
            }
          } else {
            const host = (Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host) || "localhost:4321";
            const notFound = await fetch(`http://${host}/404`);
            res.end(await notFound.text());
          }
          return;
        }
        res.setHeader("cache-control", "private, no-store");
        res.setHeader("x-robots-tag", "noindex, nofollow");
      }
      if (!raw.startsWith("/api/")) {
        next();
        return;
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
        else if (typeof value === "string") headers.set(key, value);
      }
      const method = req.method ?? "GET";
      const body =
        method === "GET" || method === "HEAD"
          ? undefined
          : await new Promise<Buffer>((resolve, reject) => {
              const chunks: Buffer[] = [];
              req.on("data", (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
              req.on("end", () => resolve(Buffer.concat(chunks)));
              req.on("error", reject);
            });
      const hostHeader = headers.get("host") || "localhost:4321";
      const proto = headers.get("x-forwarded-proto") || "http";
      const request = new Request(new URL(raw, `${proto}://${hostHeader}`), {
        method,
        headers,
        body: body && body.length > 0 ? body : undefined,
      });
      const response = await handleApi(request);
      res.statusCode = response.status;
      const setCookies = response.headers.getSetCookie?.() ?? [];
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
      });
      if (setCookies.length > 0) res.setHeader("set-cookie", setCookies);
      res.end(Buffer.from(await response.arrayBuffer()));
    });
  };

  return {
    name: "iris-api",
    configureServer: attach(false),
    configurePreviewServer: attach(true),
  };
}

interface NodeResponse {
  statusCode: number;
  setHeader: (name: string, value: string | string[]) => void;
  end: (body?: Buffer | string) => void;
}

export default defineConfig({
  site: site.url,
  vite: {
    plugins: [tailwindcss(), irisApiPlugin()],
  },
});
