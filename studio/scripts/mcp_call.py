"""Talk to the official comfy-mcp server over stdio, exactly as Claude Code does.
Usage: mcp_call.py list | mcp_call.py <tool> '<json args>'"""
import asyncio, json, os, sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

VENV = os.environ.get("COMFY_VENV", "/home/user/comfy-env/venv")

async def main():
    params = StdioServerParameters(command=f"{VENV}/bin/comfy-mcp",
                                   env={**os.environ, "COMFY_BIN": f"{VENV}/bin/comfy"})
    async with stdio_client(params) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            if sys.argv[1] == "list":
                for t in (await s.list_tools()).tools:
                    print(t.name, "-", (t.description or "").split("\n")[0][:110])
                return
            args = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
            res = await s.call_tool(sys.argv[1], args)
            for c in res.content:
                print(getattr(c, "text", c))

asyncio.run(main())
