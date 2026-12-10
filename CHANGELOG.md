# Changelog

## 0.1.0 (2026-12-10)

- First release: a forwarding client for the hosted com.importsfromchina/ifc-india-import-duty MCP server (vunknown). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `lookup_hs_code`, `search_hs_code`, `estimate_landed_cost`, `get_exchange_rates`, `contact_ifc`, `estimate_cbm_from_weight` — the full captured surface, 6 of 6 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `dutymath error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
