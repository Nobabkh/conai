// src/agent.ts
import axios, { AxiosInstance } from 'axios';
import { Message, ChatCompletionRequest, ChatCompletionResponse } from './types.js';
import { ToolRegistry } from './tools/registry.js';
import chalk from 'chalk';
import ora from 'ora';

export class Agent {
  private client: AxiosInstance;
  private conversationHistory: Message[] = [];
  private toolRegistry: ToolRegistry;
  private maxIterations: number = 10;
  private useNativeToolCalling: boolean = true;
  private maxRetries: number = 3;
  
  // Statistics
  public stats = {
    totalRequests: 0,
    successfulToolCalls: 0,
    failedToolCalls: 0,
    retriedToolCalls: 0,
    totalToolsExecuted: 0
  };

  constructor(
    private apiUrl: string,
    private model: string = 'gpt-4',
    private apiKey?: string,
    private systemPrompt?: string,
    useNativeToolCalling: boolean = true
  ) {
    this.client = axios.create({
      baseURL: apiUrl,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey && { 'Authorization': `Bearer ${apiKey}` })
      }
    });
    this.toolRegistry = new ToolRegistry();
    this.useNativeToolCalling = useNativeToolCalling;

    // Add system prompt if provided
    if (systemPrompt) {
      this.conversationHistory.push({
        role: 'system',
        content: systemPrompt
      });
    }
  }

  unwrapCodeBlock(input: string): string {
  if (!input) return input;

  // Regex matches: ```lang\n content \n```
  const codeBlockRegex = /^```[\s\S]*?\n([\s\S]*?)```$/m;

  const match = input.match(codeBlockRegex);

  if (match && match[1]) {
    return match[1].trim();
  }

  return input.trim(); // no code block → return original
}


  async chat(userMessage: string): Promise<string> {
    console.log(chalk.blue('\n💬 User: ') + userMessage);
    
    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    let iteration = 0;
    let finalResponse = '';

    while (iteration < this.maxIterations) {
      iteration++;
      
      const spinner = ora(`Thinking... (iteration ${iteration})`).start();

      try {
        const response = await this.makeRequest();
        spinner.stop();

        const message = response.choices[0].message;
        console.log(message)
        this.conversationHistory.push(message);

        // If assistant has normal text output
        if (message.content) {
          finalResponse = message.content;
          console.log(chalk.green('\n🤖 Assistant: ') + finalResponse);
        }

        // If assistant wants to call tools
        if (message.tool_calls && message.tool_calls.length > 0) {
          console.log(chalk.yellow(`\n🔧 ${message.tool_calls.length} tool call(s)`));

          for (const call of message.tool_calls) {
            const toolName = call.function.name;
            const args = JSON.parse(call.function.arguments);

            console.log(chalk.yellow(`• Executing: ${toolName}`));
            console.log(chalk.gray(`  Args: ${JSON.stringify(args, null, 2)}`));

            try {
              const result = await this.toolRegistry.executeTool(toolName, args);
              console.log(
                chalk.cyan(
                  `  Result: ${result.substring(0, 150)}${result.length > 150 ? '...' : ''}`
                )
              );

              // Feed result back as a "tool" message
              this.conversationHistory.push({
                role: 'tool',
                tool_call_id: call.id,
                name: toolName,
                content: result
              });
            } catch (err: any) {
              const errMsg = `Error executing tool ${toolName}: ${err.message}`;
              console.log(chalk.red(`  ${errMsg}`));

              this.conversationHistory.push({
                role: 'tool',
                tool_call_id: call.id,
                name: toolName,
                content: errMsg
              });
            }
          }

          continue; // get next model response
        }

        // If we got here, model is done (no more tool calls)
        if (response.choices[0].finish_reason === 'stop') {
          break;
        }

      } catch (error: any) {
        spinner.stop();
        if (error.response) {
          const errorMsg = error.response.data?.error?.message || error.response.statusText || error.message;
          console.error(chalk.red('\n❌ API Error: ') + errorMsg);
        } else if (error.code === 'ECONNREFUSED') {
          console.error(chalk.red('\n❌ Connection Error: ') + 'Cannot connect to API. Check your URL and network.');
        } else {
          console.error(chalk.red('\n❌ Error: ') + error.message);
        }
        // Don't throw - return empty string to allow continuation
        return '';
      }
    }

    if (iteration >= this.maxIterations) {
      console.log(chalk.yellow('\n⚠️  Reached maximum iterations'));
    }

    return finalResponse;
  }

  private async makeRequest(): Promise<ChatCompletionResponse> {
    const request: ChatCompletionRequest = {
      model: this.model,
      messages: this.conversationHistory,
      max_tokens: 4096,
      tools: this.toolRegistry.getTools(),
      tool_choice: 'auto'

    };

    // Only add tools for native tool calling
    if (this.useNativeToolCalling) {
      request.tools = this.toolRegistry.getTools();
      request.tool_choice = 'auto';
    }

    const response = await this.client.post('/v1/chat/completions', request);
    return response.data;
  }

  getToolRegistry(): ToolRegistry {
    return this.toolRegistry;
  }

  clearHistory(): void {
    const systemMessage = this.conversationHistory.find(m => m.role === 'system');
    this.conversationHistory = systemMessage ? [systemMessage] : [];
  }

  getStats() {
    return {
      ...this.stats,
      successRate: this.stats.totalRequests > 0 
        ? ((this.stats.successfulToolCalls / (this.stats.successfulToolCalls + this.stats.failedToolCalls)) * 100).toFixed(2)
        : '0.00',
      avgToolsPerCall: this.stats.successfulToolCalls > 0
        ? (this.stats.totalToolsExecuted / this.stats.successfulToolCalls).toFixed(2)
        : '0.00'
    };
  }

  printStats() {
    const stats = this.getStats();
    console.log(chalk.bold.cyan('\n📊 Agent Statistics:'));
    console.log(chalk.white(`   Total Requests: ${stats.totalRequests}`));
    console.log(chalk.green(`   Successful Tool Calls: ${stats.successfulToolCalls}`));
    console.log(chalk.red(`   Failed Tool Calls: ${stats.failedToolCalls}`));
    console.log(chalk.yellow(`   Retried Tool Calls: ${stats.retriedToolCalls}`));
    console.log(chalk.blue(`   Total Tools Executed: ${stats.totalToolsExecuted}`));
    console.log(chalk.magenta(`   Success Rate: ${stats.successRate}%`));
    console.log(chalk.cyan(`   Avg Tools Per Call: ${stats.avgToolsPerCall}`));
  }

  resetStats() {
    this.stats = {
      totalRequests: 0,
      successfulToolCalls: 0,
      failedToolCalls: 0,
      retriedToolCalls: 0,
      totalToolsExecuted: 0
    };
  }
}