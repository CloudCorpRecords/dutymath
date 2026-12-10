/**
 * dutymath core: a forwarding client for the hosted
 * MCP server at https://importsfromchina.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://importsfromchina.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `dutymath error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://importsfromchina.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/dutymath.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "lookup_hs_code",
    "title": "Look up Indian import duty for an HS code",
    "description": "Returns the Indian customs duty profile for an 8-digit ITC-HS code on goods imported from China: product description, Basic Customs Duty (BCD), Social Welfare Surcharge (SWS), Agriculture Infrastructure and Development Cess (AIDC), IGST, anti-dumping duty, minimum import price, import policy and compliance notes (BIS, WPC, FSSAI, EPR). Data maintained by IFC - Imports From China.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "hs_code": {
          "type": "string",
          "description": "8-digit Indian ITC-HS code, e.g. 85395200",
          "pattern": "^[0-9]{8}$"
        }
      },
      "required": [
        "hs_code"
      ]
    }
  },
  {
    "name": "search_hs_code",
    "title": "Find the HS code for a product",
    "description": "Searches IFC's Indian import duty database by product words (e.g. \"bluetooth speaker\", \"office chair\") or by the first digits of an HS code, and returns up to 10 matching 8-digit codes with descriptions.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Product words or the start of an HS code",
          "minLength": 2
        }
      },
      "required": [
        "query"
      ]
    }
  },
  {
    "name": "estimate_landed_cost",
    "title": "Estimate China to India landed cost",
    "description": "Estimates the door-to-door landed cost in INR of importing goods from China to India with IFC: invoice value, IFC freight/clearance/delivery, insurance, customs duties (BCD, SWS, AIDC) and IGST, using the same engine as the calculator on importsfromchina.com. Estimate only; IFC confirms the final quote. Give weight_kg, cbm or both. If one is not known, leave it out and IFC uses an approximate figure for it (approx idea only; use the exact values from the supplier if available).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "hs_code": {
          "type": "string",
          "description": "8-digit Indian ITC-HS code",
          "pattern": "^[0-9]{8}$"
        },
        "invoice_value": {
          "type": "number",
          "description": "Supplier invoice value in the chosen currency",
          "exclusiveMinimum": 0
        },
        "currency": {
          "type": "string",
          "enum": [
            "USD",
            "CNY",
            "INR"
          ],
          "default": "USD"
        },
        "mode": {
          "type": "string",
          "enum": [
            "sea",
            "air"
          ],
          "default": "sea"
        },
        "cbm": {
          "type": "number",
          "description": "Total volume in cubic metres. Optional: if left out, IFC estimates it from weight_kg and the product type.",
          "exclusiveMinimum": 0
        },
        "cartons": {
          "type": "number",
          "description": "Optional number of cartons (improves the CBM estimate when cbm is not given)",
          "minimum": 0
        },
        "weight_kg": {
          "type": "number",
          "description": "Total gross weight in kg. Optional if cbm is given (then an approximate weight is used).",
          "exclusiveMinimum": 0
        },
        "product_name": {
          "type": "string",
          "description": "Optional product name for the cost sheet"
        }
      },
      "required": [
        "hs_code",
        "invoice_value"
      ]
    }
  },
  {
    "name": "get_exchange_rates",
    "title": "IFC exchange rates",
    "description": "Returns the exchange rates IFC uses for landed-cost estimates (INR per unit of USD, CNY and INR).",
    "inputSchema": {
      "type": "object",
      "properties": {}
    }
  },
  {
    "name": "contact_ifc",
    "title": "Get a confirmed quote from IFC",
    "description": "Returns how to contact IFC - Imports From China (WhatsApp, calculator, website) for a confirmed China to India shipping and customs clearance quote.",
    "inputSchema": {
      "type": "object",
      "properties": {}
    }
  },
  {
    "name": "estimate_cbm_from_weight",
    "title": "Estimate shipment volume (CBM) from weight",
    "description": "Gives an approximate shipping volume in cubic metres (CBM) for goods from China from their total gross weight and product type. Use it when the buyer knows the weight but not the CBM. Approximate idea only: if the buyer has the exact CBM from the supplier (packing list), that should be used instead.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "weight_kg": {
          "type": "number",
          "description": "Total gross weight in kg",
          "exclusiveMinimum": 0
        },
        "product": {
          "type": "string",
          "description": "Product name or type, e.g. office chairs, LED lights, garments, bluetooth speakers"
        },
        "hs_code": {
          "type": "string",
          "description": "Optional Indian HS code (2 to 8 digits) to help pick the product category"
        },
        "cartons": {
          "type": "number",
          "description": "Optional number of cartons; improves the estimate",
          "minimum": 0
        }
      },
      "required": [
        "weight_kg"
      ]
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `dutymath error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class DutymathClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "dutymath", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): DutymathClient {
  return new DutymathClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new DutymathClient(deps).callTool(name, args);
}
