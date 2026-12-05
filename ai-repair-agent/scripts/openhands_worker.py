import os
import sys

from openhands.sdk import Agent, Conversation, LLM, Tool
from openhands.tools.file_editor import FileEditorTool
from openhands.tools.task_tracker import TaskTrackerTool
from openhands.tools.terminal import TerminalTool


def main() -> int:
    if len(sys.argv) != 2 or not sys.argv[1].strip():
        print("usage: openhands_worker.py <task>", file=sys.stderr)
        return 2

    model = os.environ.pop("LLM_MODEL")
    api_key = os.environ.pop("LLM_API_KEY")
    base_url = os.environ.pop("LLM_BASE_URL", "")
    kwargs = {"model": model, "api_key": api_key}
    if base_url:
        kwargs["base_url"] = base_url

    agent = Agent(
        llm=LLM(**kwargs),
        tools=[
            Tool(name=TerminalTool.name),
            Tool(name=FileEditorTool.name),
            Tool(name=TaskTrackerTool.name),
        ],
    )
    conversation = Conversation(agent=agent, workspace=os.getcwd())
    conversation.send_message(sys.argv[1])
    conversation.run()
    print("OpenHands worker completed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
