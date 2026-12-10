# dutymath

India import-duty register for goods from China: duty profiles, HS search, landed-cost estimates. dutymath is a local forwarding client for the hosted MCP service at importsfromchina.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`lookup_hs_code`** — Returns the Indian customs duty profile for an 8-digit ITC-HS code on goods imported from China: product description, Basic Customs Duty (BCD), Social Welfare Surcharge (SWS), Agriculture Infrastructure and Development Cess (AIDC), IGST, anti-dumping duty, minimum import price, import policy and ... Required: `hs_code`.
- **`search_hs_code`** — Searches IFC's Indian import duty database by product words (e.g. Required: `query`.
- **`estimate_landed_cost`** — Estimates the door-to-door landed cost in INR of importing goods from China to India with IFC: invoice value, IFC freight/clearance/delivery, insurance, customs duties (BCD, SWS, AIDC) and IGST, using the same engine as the calculator on importsfromchina.com. Required: `hs_code`, `invoice_value`.
- **`get_exchange_rates`** — Returns the exchange rates IFC uses for landed-cost estimates (INR per unit of USD, CNY and INR).
- **`contact_ifc`** — Returns how to contact IFC - Imports From China (WhatsApp, calculator, website) for a confirmed China to India shipping and customs clearance quote.
- **`estimate_cbm_from_weight`** — Gives an approximate shipping volume in cubic metres (CBM) for goods from China from their total gross weight and product type. Required: `weight_kg`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/dutymath mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "dutymath": {
      "command": "npx",
      "args": ["-y", "@reneturcios/dutymath", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/dutymath
docker run --rm ghcr.io/cloudcorprecords/dutymath lookup_hs_code '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
dutymath lookup_hs_code '{"hs_code":"test hs code"}'
dutymath search_hs_code '{"query":"test query"}'
dutymath --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `UPSTREAM_BASE_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://importsfromchina.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so dutymath sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `dutymath error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 6 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
