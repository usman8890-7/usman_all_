import { defineConfig, createLogger, type LogErrorOptions } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
// import { readdyJsxRuntimeProxyPlugin } from "./vite.jsx-runtime-proxy";

const base = process.env.BASE_PATH || "/";
const isPreview = process.env.IS_PREVIEW ? true : false;
//const proxyPlugins = isPreview ? [readdyJsxRuntimeProxyPlugin()] : [];

const BENIGN_PROXY_ERROR_CODES = new Set([
  "ECONNABORTED",
  "ECONNRESET",
  "EPIPE",
  "ECONNREFUSED",
]);

function isBenignProxyLog(msg: string, options?: LogErrorOptions): boolean {
  if (
    !msg.includes("http proxy error") &&
    !msg.includes("ws proxy error") &&
    !msg.includes("ws proxy socket error")
  ) {
    return false;
  }
  const err = options?.error as
    | (NodeJS.ErrnoException & { errors?: NodeJS.ErrnoException[] })
    | undefined;
  if (err?.code && BENIGN_PROXY_ERROR_CODES.has(err.code)) return true;
  if (Array.isArray(err?.errors)) {
    const allBenign = err.errors.every(
      (sub) => sub?.code && BENIGN_PROXY_ERROR_CODES.has(sub.code)
    );
    if (allBenign && err.errors.length > 0) return true;
  }
  return (
    msg.includes("ECONNABORTED") ||
    msg.includes("ECONNRESET") ||
    msg.includes("EPIPE") ||
    msg.includes("ECONNREFUSED")
  );
}

const baseLogger = createLogger();
const customLogger: typeof baseLogger = {
  get hasWarned() {
    return baseLogger.hasWarned;
  },
  set hasWarned(value: boolean) {
    baseLogger.hasWarned = value;
  },
  info(msg, opts) {
    baseLogger.info(msg, opts);
  },
  warn(msg, opts) {
    baseLogger.warn(msg, opts);
  },
  warnOnce(msg, opts) {
    baseLogger.warnOnce(msg, opts);
  },
  error(msg, opts) {
    if (isBenignProxyLog(msg, opts)) return;
    baseLogger.error(msg, opts);
  },
  clearScreen(type) {
    baseLogger.clearScreen(type);
  },
  hasErrorLogged(error) {
    return baseLogger.hasErrorLogged(error);
  },
};

// https://vite.dev/config/
export default defineConfig({
  customLogger,
  define: {
    __BASE_PATH__: JSON.stringify(base),
    __IS_PREVIEW__: JSON.stringify(isPreview),
    __READDY_PROJECT_ID__: JSON.stringify(process.env.PROJECT_ID || ""),
    __READDY_VERSION_ID__: JSON.stringify(process.env.VERSION_ID || ""),
    __READDY_AI_DOMAIN__: JSON.stringify(process.env.READDY_AI_DOMAIN || ""),
  },
  plugins: [
    // ...proxyPlugins,
    react(),
    AutoImport({
      imports: [
        {
          react: [
            ["default", "React"],
            "useState",
            "useEffect",
            "useContext",
            "useReducer",
            "useCallback",
            "useMemo",
            "useRef",
            "useImperativeHandle",
            "useLayoutEffect",
            "useDebugValue",
            "useDeferredValue",
            "useId",
            "useInsertionEffect",
            "useSyncExternalStore",
            "useTransition",
            "startTransition",
            "lazy",
            "memo",
            "forwardRef",
            "createContext",
            "createElement",
            "cloneElement",
            "isValidElement",
          ],
        },
        {
          "react-router-dom": [
            "useNavigate",
            "useLocation",
            "useParams",
            "useSearchParams",
            "Link",
            "NavLink",
            "Navigate",
            "Outlet",
          ],
        },
        // React i18n
        {
          "react-i18next": ["useTranslation", "Trans"],
        },
      ],
      dts: true,
    }),
  ],
  base,
  build: {
    sourcemap: false,
    outDir: 'out',
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'vendor-react';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('i18next')) {
              return 'vendor-i18n';
            }
          }
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    host: "0.0.0.0",
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err: NodeJS.ErrnoException, _req, res) => {
            // Suppress benign abort/reset logs during browser refresh or backend watch reload
            const code = err?.code || '';
            if (code === 'ECONNRESET' || code === 'ECONNABORTED' || code === 'EPIPE') {
              return;
            }
            if (res && 'writeHead' in res && !res.headersSent) {
              try {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, retrying: true }));
              } catch {}
            }
          });
        },
      },
      '/ws': {
        target: 'http://localhost:5000',
        ws: true,
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err: NodeJS.ErrnoException) => {
            const code = err?.code || '';
            if (code === 'ECONNABORTED' || code === 'ECONNRESET' || code === 'EPIPE' || code === 'ECONNREFUSED') {
              return;
            }
          });
          proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
            socket.on('error', () => {
              // Suppress benign client socket aborts when tab closes or refreshes
            });
          });
        },
      },
    },
  },
});
