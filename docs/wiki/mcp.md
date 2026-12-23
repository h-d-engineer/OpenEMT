# MCP server for agents

[Wiki home](README.md)

OpenEMT ships a Model Context Protocol server, so an AI agent (Claude Code,
Claude Desktop, Cursor, OpenAI Codex and others) can enumerate the block
library, build a circuit block by block, run power flow and time-domain
simulations, and query results by block ID: the same loop an engineer runs in the
canvas. Full setup instructions per client, and troubleshooting, are in
[docs/MCP.md](../MCP.md); this page is the short version.

## Connect

Any MCP client can start the server from npm with no clone:

```json
{
  "mcpServers": {
    "openemt": {
      "command": "npx",
      "args": ["-y", "--package", "@openemt/openemt", "openemt-mcp"]
    }
  }
}
```

Both flags matter: `-y` skips the install prompt (a client cannot answer it),
and `--package` is needed because the package ships two commands. Working from a
clone, Claude Code picks the server up from the repository's `.mcp.json` after a
one-time approval, and Codex from `.codex/config.toml`.

## Tools

The server holds one "current circuit" per connection, so an agent refines a
case over many calls.

| Tool | Purpose |
|---|---|
| `list_blocks` | The block catalog with parameters and defaults (generated from the code). |
| `list_examples`, `load_example` | The shipped examples. |
| `load_circuit`, `get_circuit`, `reset_circuit` | Load a circuit JSON, read the current one back, start empty. |
| `import_case` | Convert a PSS/E RAW or MATPOWER case. For MATPOWER, `f0` sets the system frequency (default 60 Hz). |
| `set_vconv` | Choose the PH or LL voltage convention. |
| `add_block`, `add_wire`, `remove_block` | Edit the circuit. |
| `run_power_flow` | Solve the steady state. |
| `run_simulation` | Run the EMT simulation. |
| `query_results` | Read a signal of a block from a run, by block ID. |
| `run_study`, `coordination`, `availability` | Multi-case studies with assertions, protection coordination, availability. |

## How an agent should use it

- **Call `run_power_flow` before `run_simulation`** when the circuit has
  machines. `run_simulation` never solves the power flow on its own, even if the
  file was saved with "Init from PF" on; without it, machines start cold and the
  run looks like a large disturbance that is not there.
- **Set the voltage convention** (`set_vconv`) before entering AC voltages, and
  match the file when loading one.
- **Address everything by block ID**, never by position in a list; IDs do not
  change when other blocks are added or removed.
- **Read RMS and power over whole cycles** of a settled window.
- The solver is deterministic: the same circuit file gives the same result, so a
  run is reproducible from the file alone.
