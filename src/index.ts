// src/index.ts
import { program } from 'commander';
import * as readline from 'readline';
import chalk from 'chalk';
import { Agent } from './agent.js';
import dotenv from 'dotenv';
import { SYSTEM_PROMPT } from './prompts/systemPrompt.js';

dotenv.config();

async function startInteractiveMode(
  apiUrl: string,
  model: string,
  apiKey?: string,
  systemPrompt?: string,
  useNativeToolCalling: boolean = true
) {
  console.log(chalk.bold.cyan('\n╔══════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║        🤖 AI Agent Console (OpenAI API)        ║'));
  console.log(chalk.bold.cyan('╚══════════════════════════════════════════════════╝'));
  console.log(chalk.white(`\n📡 API URL: ${apiUrl}`));
  console.log(chalk.white(`🤖 Model: ${model}`));
  console.log(chalk.white(`🔧 Tool Mode: ${useNativeToolCalling ? 'Native Function Calling' : 'JSON Format'}`));
  if (systemPrompt) {
    console.log(chalk.white(`\n💭 System Prompt:`));
    const lines = systemPrompt.split('\n').filter(l => l.trim());
    lines.slice(0, 3).forEach(line => {
      console.log(chalk.gray(`   ${line.trim().substring(0, 60)}${line.length > 60 ? '...' : ''}`));
    });
    if (lines.length > 3) {
      console.log(chalk.gray(`   ... (${lines.length - 3} more lines)`));
    }
  }
  console.log(chalk.gray('\n' + '─'.repeat(50)));
  console.log(chalk.yellow('Commands:'));
  console.log(chalk.yellow('  /clear  - Clear conversation history'));
  console.log(chalk.yellow('  /stats  - Show agent statistics'));
  console.log(chalk.yellow('  /reset  - Reset statistics'));
  console.log(chalk.yellow('  /exit   - Exit the application'));
  console.log(chalk.yellow('  /help   - Show this help message'));
  console.log(chalk.gray('─'.repeat(50) + '\n'));

  const agent = new Agent(apiUrl, model, apiKey, systemPrompt, useNativeToolCalling);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.blue('You: ')
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();

    if (!input) {
      rl.prompt();
      return;
    }

    if (input === '/exit' || input === '/quit') {
      console.log(chalk.yellow('\n👋 Goodbye!\n'));
      rl.close();
      return;
    }

    if (input === '/clear') {
      agent.clearHistory();
      console.log(chalk.green('\n✓ Conversation history cleared\n'));
      rl.prompt();
      return;
    }

    if (input === '/help') {
      console.log(chalk.yellow('\nAvailable commands:'));
      console.log(chalk.yellow('  /clear  - Clear conversation history'));
      console.log(chalk.yellow('  /stats  - Show agent statistics'));
      console.log(chalk.yellow('  /reset  - Reset statistics'));
      console.log(chalk.yellow('  /exit   - Exit the application'));
      console.log(chalk.yellow('  /help   - Show this help message\n'));
      rl.prompt();
      return;
    }

    if (input === '/stats') {
      agent.printStats();
      console.log();
      rl.prompt();
      return;
    }

    if (input === '/reset') {
      agent.resetStats();
      console.log(chalk.green('\n✓ Statistics reset\n'));
      rl.prompt();
      return;
    }

    // Disable prompt during processing
    rl.pause();

    try {
      await agent.chat(input);
    } catch (error: any) {
      console.error(chalk.red('\n❌ Failed to get response\n'));
    }

    console.log();
    
    // Re-enable and show prompt
    rl.resume();
    rl.prompt();
  });

  rl.on('close', () => {
    console.log(chalk.yellow('\n👋 Goodbye!\n'));
    process.exit(0);
  });
}

async function runSingleCommand(
  apiUrl: string,
  message: string,
  model: string,
  apiKey?: string,
  systemPrompt?: string
) {
  const agent = new Agent(apiUrl, model, apiKey, systemPrompt);
  await agent.chat(message);
  console.log(); // Empty line at end
}

program
  .name('ai-agent')
  .description('AI Agent CLI with OpenAI-compatible API support')
  .version('1.0.0');



program
  .option('-u, --url <url>', 'API base URL', process.env.API_URL || 'https://api.openai.com')
  .option('-m, --model <model>', 'Model name', process.env.MODEL || 'gpt-4-turbo-preview')
  .option('-k, --api-key <key>', 'API key', process.env.OPENAI_API_KEY)
  .option('-s, --system <prompt>', 'System prompt', SYSTEM_PROMPT)
  .option('-c, --command <message>', 'Run a single command')
  .action(async (options) => {


    if (options.command) {
      await runSingleCommand(
        options.url,
        options.command,
        options.model,
        options.apiKey,
        options.system
      );
    } else {
      await startInteractiveMode(
        options.url,
        options.model,
        options.apiKey,
        options.system
      );
    }
  });
program.parse();
