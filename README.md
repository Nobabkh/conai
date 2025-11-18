// README.md
/*
# AI Agent Console with Tool Use

A Claude Code-like console application that can interact with AI models using tools.

## Features

- 🤖 Interactive chat interface
- 🔧 Tool use capabilities (file operations, command execution, etc.)
- 🔄 Agentic behavior with multi-turn conversations
- 📝 Conversation history management
- 🎨 Beautiful console output with colors

## Installation

```bash
npm install
```

## Usage

### Interactive Mode (default)

```bash
npm start -- --url https://api.anthropic.com --api-key YOUR_API_KEY
```

Or set environment variable:

```bash
export ANTHROPIC_API_KEY=your_key_here
npm start
```

### Single Command Mode

```bash
npm start -- --command "List files in the current directory" --url https://api.anthropic.com
```

### Options

- `-u, --url <url>`: Model API URL (default: https://api.anthropic.com)
- `-m, --model <model>`: Model name (default: claude-sonnet-4-20250514)
- `-k, --api-key <key>`: API key (or use ANTHROPIC_API_KEY env var)
- `-i, --interactive`: Start interactive mode (default)
- `-c, --command <message>`: Run a single command

## Built-in Tools

1. **read_file**: Read file contents
2. **write_file**: Write content to a file
3. **list_directory**: List directory contents
4. **execute_command**: Execute shell commands
5. **web_search**: Search the web (placeholder - integrate with real API)

## Adding Custom Tools

```typescript
agent.getToolRegistry().registerTool(
  {
    name: 'my_tool',
    description: 'Description of what it does',
    input_schema: {
      type: 'object',
      properties: {
        param: { type: 'string', description: 'Parameter description' }
      },
      required: ['param']
    }
  },
  async (input) => {
    // Your tool implementation
    return 'Tool result';
  }
);
```

## Architecture

- `types.ts`: TypeScript interfaces for messages, tools, and API requests
- `tools/registry.ts`: Tool registration and execution system
- `agent.ts`: Core agent logic with conversation management
- `index.ts`: CLI interface and program entry point

## Example Session

```
🤖 AI Agent Console
──────────────────────────────────────────────────
API URL: https://api.anthropic.com
Model: claude-sonnet-4-20250514
──────────────────────────────────────────────────

You: List all TypeScript files in the src directory

🔧 Using tool: list_directory
   Input: { "path": "src" }
   Result: [FILE] index.ts
           [FILE] agent.ts
           [FILE] types.ts
           [DIR] tools