"""Call an isolated Ebbinghaus test server through the real Codex app-server."""

import json
import os
import queue
import subprocess
import sys
import tempfile
import threading


class Codex:
    def __init__(self, executable, endpoint, home):
        self.responses = queue.Queue()
        self.request_id = 0
        env = dict(os.environ, CODEX_HOME=home)
        self.process = subprocess.Popen(
            [executable, "app-server", "--stdio", "-c", f"mcp_servers.ebbinghaus.url={json.dumps(endpoint)}",
             "-c", 'mcp_servers.ebbinghaus.bearer_token_env_var="EBH_MCP_SMOKE_TOKEN"'],
            cwd=home, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True, encoding="utf-8",
        )
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        for line in self.process.stdout:
            message = json.loads(line)
            if "id" in message and "method" not in message:
                self.responses.put(message)
        self.responses.put(None)

    def send(self, payload):
        self.process.stdin.write(json.dumps(payload) + "\n")
        self.process.stdin.flush()

    def request(self, method, params):
        self.request_id += 1
        self.send({"id": self.request_id, "method": method, "params": params})
        response = self.responses.get(timeout=30)
        if response is None:
            raise RuntimeError(f"Codex exited while handling {method}")
        if response["id"] != self.request_id or "error" in response:
            raise RuntimeError(f"{method}: {response}")
        return response["result"]

    def close(self):
        self.process.terminate()
        self.process.wait(timeout=10)
        self.process.stdin.close()
        self.process.stdout.close()


def smoke(codex, preview_only=False, upload_id=None):
    codex.request("initialize", {
        "clientInfo": {"name": "ebh-mcp-smoke", "version": "0.0.1"},
        "capabilities": {"experimentalApi": True},
    })
    codex.send({"method": "initialized"})
    thread = codex.request("thread/start", {"ephemeral": True})["thread"]["id"]
    status = codex.request("mcpServerStatus/list", {"threadId": thread, "detail": "toolsAndAuthOnly"})
    server = next(entry for entry in status["data"] if entry["name"] == "ebbinghaus")
    expected = {"add_category", "add_memory_item", "delete_memory_item", "delete_category",
                "get_today_reviews", "get_category_progress", "preview_batch_import"}
    assert set(server["tools"]) == expected, server
    print("CODEX MCP connected; discovered all 7 tools", flush=True)

    def tool(tool_name, **args):
        result = codex.request("mcpServer/tool/call", {
            "threadId": thread, "server": "ebbinghaus", "tool": tool_name, "arguments": args,
        })
        assert not result.get("isError"), (tool_name, result)
        assert result.get("structuredContent") is not None, (tool_name, result)
        print(f"CODEX MCP PASS {tool_name}", flush=True)
        return result["structuredContent"]

    if upload_id:
        draft = tool("preview_batch_import", uploadId=upload_id)
        assert draft["status"] == "PREVIEW_ONLY" and draft["count"] == 1 and draft["previewId"] == upload_id, draft
        return

    draft = tool("preview_batch_import", sourceName="非模板-复习提纲.xlsx", items=[
        {"title": "HTTP 方法", "modules": [
            {"type": "text", "content": "GET 读取资源，POST 提交数据。"},
            {"type": "image", "mimeType": "image/png", "data":
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aOPsAAAAASUVORK5CYII="},
        ]},
        {"title": "幂等操作", "content": "重复执行，目标状态一致。", "hint": "多次执行"},
    ])
    assert draft["status"] == "PREVIEW_ONLY" and draft["count"] == 2 and draft["previewId"], draft
    assert draft["items"][0]["modules"][1]["type"] == "image"
    assert draft["items"][0]["modules"][1].get("data") is None
    if preview_only:
        return

    category = tool("add_category", name="Codex MCP smoke test")["categoryId"]
    item = tool("add_memory_item", categoryId=category, title="Codex card", content="Smoke test card")["memoryItemId"]
    reviews = tool("get_today_reviews")
    assert any(entry["memoryItemId"] == item for entry in reviews["items"]), reviews
    progress = tool("get_category_progress", categoryId=category)
    assert progress["today"]["total"] == 1 and progress["cycle"]["total"] == 1, progress
    assert tool("delete_memory_item", memoryItemId=item)["deleted"] is True
    assert tool("delete_category", categoryId=category)["deleted"] is True


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="ebh-codex-") as home:
        client = Codex(os.environ["EBH_CODEX_BIN"], sys.argv[1], home)
        try:
            smoke(client, preview_only="--preview-only" in sys.argv[2:],
                  upload_id=os.environ.get("EBH_MCP_SMOKE_UPLOAD_ID"))
        finally:
            client.close()
