import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type ViteUserConfig } from "astro/config";
import { site } from "./src/config/site";
import { handleApi } from "./src/server/api";

function irisApiPlugin(): NonNullable<ViteUserConfig["plugins"]>[number] {
  const attach = (server: {
    middlewares: {
      use: (
        handler: (req: { url?: string; method?: string }, res: NodeResponse, next: () => void) => void,
      ) => void;
    };
  }) => {
    server.middlewares.use(async (req, res, next) => {
      const raw = req.url ?? "";
      if (!raw.startsWith("/api/")) {
        next();
        return;
      }
      const request = new Request(new URL(raw, "http://127.0.0.1"), { method: req.method });
      const response = await handleApi(request);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(Buffer.from(await response.arrayBuffer()));
    });
  };

  return {
    name: "iris-api",
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

interface NodeResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: Buffer) => void;
}

export default defineConfig({
  site: site.url,
  vite: {
    plugins: [tailwindcss(), irisApiPlugin()],
  },
});
