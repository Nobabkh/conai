// src/tools/registry.ts
import { Tool } from '../types.js';
import * as fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class ToolRegistry {
  private tools: Map<string, Tool> = new Map();
  private handlers: Map<string, (input: any) => Promise<string>> = new Map();

  constructor() {
    this.registerDefaultTools();
  }

  private registerDefaultTools(): void {
    // File system tools
    this.registerTool(
      {
        type: 'function',
        function: {
          name: 'read_file',
          description: 'Read the contents of a file',
          parameters: {
            type: 'object',
            properties: {
              path: {
                type: 'string',
                description: 'Path to the file to read'
              }
            },
            required: ['path']
          }
        }
      },
      async (input) => {
        try {
          const content = await fs.readFile(input.path, 'utf-8');
          return content;
        } catch (error: any) {
          return `Error reading file: ${error.message}`;
        }
      }
    );

    this.registerTool(
      {
        type: 'function',
        function: {
          name: 'write_file',
          description: 'Write content to a file',
          parameters: {
            type: 'object',
            properties: {
              path: {
                type: 'string',
                description: 'Path to the file to write'
              },
              content: {
                type: 'string',
                description: 'Content to write to the file'
              }
            },
            required: ['path', 'content']
          }
        }
      },
      async (input) => {
        try {
          await fs.writeFile(input.path, input.content, 'utf-8');
          return `Successfully wrote to ${input.path}`;
        } catch (error: any) {
          return `Error writing file: ${error.message}`;
        }
      }
    );

    this.registerTool(
      {
        type: 'function',
        function: {
          name: 'list_directory',
          description: 'List files and directories in a given path',
          parameters: {
            type: 'object',
            properties: {
              path: {
                type: 'string',
                description: 'Path to the directory to list'
              }
            },
            required: ['path']
          }
        }
      },
      async (input) => {
        try {
          const files = await fs.readdir(input.path, { withFileTypes: true });
          const list = files.map(f => 
            `${f.isDirectory() ? '[DIR]' : '[FILE]'} ${f.name}`
          ).join('\n');
          return list || 'Empty directory';
        } catch (error: any) {
          return `Error listing directory: ${error.message}`;
        }
      }
    );

    this.registerTool(
      {
        type: 'function',
        function: {
          name: 'execute_command',
          description: 'Execute a shell command and return the output',
          parameters: {
            type: 'object',
            properties: {
              command: {
                type: 'string',
                description: 'Shell command to execute'
              }
            },
            required: ['command']
          }
        }
      },
      async (input) => {
        try {
          const { stdout, stderr } = await execAsync(input.command);
          return stdout || stderr || 'Command executed successfully (no output)';
        } catch (error: any) {
          return `Error executing command: ${error.message}\n${error.stderr || ''}`;
        }
      }
    );

    this.registerTool(
      {
        type: 'function',
        function: {
          name: 'search_files',
          description: 'Search for files matching a pattern in a directory',
          parameters: {
            type: 'object',
            properties: {
              directory: {
                type: 'string',
                description: 'Directory to search in'
              },
              pattern: {
                type: 'string',
                description: 'File pattern to search for (e.g., "*.ts")'
              }
            },
            required: ['directory', 'pattern']
          }
        }
      },
      async (input) => {
        try {
          const { stdout } = await execAsync(
            `find ${input.directory} -name "${input.pattern}" -type f`
          );
          return stdout || 'No files found';
        } catch (error: any) {
          return `Error searching files: ${error.message}`;
        }
      }
    );
  }

  registerTool(tool: Tool, handler: (input: any) => Promise<string>): void {
    this.tools.set(tool.function.name, tool);
    this.handlers.set(tool.function.name, handler);
  }

  getTools(): Tool[] {
    return Array.from(this.tools.values());
  }

  async executeTool(name: string, input: any): Promise<string> {
    const handler = this.handlers.get(name);
    if (!handler) {
      throw new Error(`Tool ${name} not found`);
    }
    return handler(input);
  }
}
