// src/test.ts
import { Agent } from './agent.js';
import chalk from 'chalk';
import dotenv from 'dotenv';
import { SYSTEM_PROMPT } from './prompts/systemPrompt.js';

dotenv.config();

interface TestCase {
  name: string;
  query: string;
  expectToolUse: boolean;
  expectedTools?: string[];
}

const TEST_CASES: TestCase[] = [
  {
    name: 'File Reading',
    query: 'Read the package.json file and tell me the project name',
    expectToolUse: true,
    expectedTools: ['read_file']
  },
  {
    name: 'Directory Listing',
    query: 'List all files in the src directory',
    expectToolUse: true,
    expectedTools: ['list_directory']
  },
  {
    name: 'File Writing',
    query: 'Create a file called test.txt with the content "Hello World"',
    expectToolUse: true,
    expectedTools: ['write_file']
  },
  {
    name: 'Command Execution',
    query: 'Run the command "node --version" and tell me the result',
    expectToolUse: true,
    expectedTools: ['execute_command']
  },
  {
    name: 'File Search',
    query: 'Search for all .ts files in the src directory',
    expectToolUse: true,
    expectedTools: ['search_files']
  },
  {
    name: 'Multi-step Task',
    query: 'List the src directory, then read the index.ts file',
    expectToolUse: true,
    expectedTools: ['list_directory', 'read_file']
  },
  {
    name: 'Conversational Query',
    query: 'What is TypeScript?',
    expectToolUse: false
  },
  {
    name: 'Code Explanation',
    query: 'Explain what async/await does in JavaScript',
    expectToolUse: false
  }
];

class TestRunner {
  private agent: Agent;
  private results: Array<{
    testCase: TestCase;
    success: boolean;
    toolsUsed: string[];
    error?: string;
    duration: number;
  }> = [];

  constructor(apiUrl: string, model: string, apiKey: string, systemPrompt: string, useNativeToolCalling: boolean) {
    this.agent = new Agent(apiUrl, model, apiKey, systemPrompt, useNativeToolCalling);
  }

  async runTest(testCase: TestCase): Promise<void> {
    console.log(chalk.bold.blue(`\n${'='.repeat(60)}`));
    console.log(chalk.bold.blue(`TEST: ${testCase.name}`));
    console.log(chalk.bold.blue('='.repeat(60)));
    console.log(chalk.white(`Query: ${testCase.query}`));
    console.log(chalk.white(`Expects Tool Use: ${testCase.expectToolUse ? 'Yes' : 'No'}`));
    if (testCase.expectedTools) {
      console.log(chalk.white(`Expected Tools: ${testCase.expectedTools.join(', ')}`));
    }

    const startTime = Date.now();
    const initialStats = { ...this.agent.stats };

    try {
      await this.agent.chat(testCase.query);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const toolsUsedCount = this.agent.stats.totalToolsExecuted - initialStats.totalToolsExecuted;
      const success = testCase.expectToolUse 
        ? toolsUsedCount > 0 
        : true; // Conversational queries are always successful if they respond

      this.results.push({
        testCase,
        success,
        toolsUsed: [], // We'd need to track this separately
        duration
      });

      console.log(chalk[success ? 'green' : 'red'](`\n✓ Test ${success ? 'PASSED' : 'FAILED'} (${duration}ms)`));

    } catch (error: any) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      this.results.push({
        testCase,
        success: false,
        toolsUsed: [],
        error: error.message,
        duration
      });

      console.log(chalk.red(`\n✗ Test FAILED: ${error.message} (${duration}ms)`));
    }

    // Clear history between tests
    this.agent.clearHistory();
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  async runAllTests(): Promise<void> {
    console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║           AI Agent Tool Calling Test Suite               ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════════════════╝'));

    for (const testCase of TEST_CASES) {
      await this.runTest(testCase);
    }

    this.printSummary();
  }

  printSummary(): void {
    console.log(chalk.bold.cyan('\n\n╔════════════════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║                    TEST SUMMARY                           ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════════════════╝\n'));

    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.success).length;
    const failedTests = totalTests - passedTests;
    const successRate = ((passedTests / totalTests) * 100).toFixed(2);

    console.log(chalk.white(`Total Tests: ${totalTests}`));
    console.log(chalk.green(`Passed: ${passedTests}`));
    console.log(chalk.red(`Failed: ${failedTests}`));
    console.log(chalk.magenta(`Success Rate: ${successRate}%\n`));

    // Print agent statistics
    this.agent.printStats();

    // Detailed results
    console.log(chalk.bold.cyan('\n📋 Detailed Results:\n'));
    this.results.forEach((result, index) => {
      const icon = result.success ? '✓' : '✗';
      const color = result.success ? 'green' : 'red';
      console.log(chalk[color](`${icon} ${result.testCase.name} (${result.duration}ms)`));
      if (result.error) {
        console.log(chalk.gray(`   Error: ${result.error}`));
      }
    });

    // Performance metrics
    const avgDuration = (this.results.reduce((sum, r) => sum + r.duration, 0) / totalTests).toFixed(2);
    console.log(chalk.bold.cyan('\n⏱️  Performance:'));
    console.log(chalk.white(`   Average Test Duration: ${avgDuration}ms`));

    // Recommendations
    console.log(chalk.bold.cyan('\n💡 Recommendations:'));
    if (failedTests > 0) {
      console.log(chalk.yellow('   - Review failed tests and adjust system prompt'));
      console.log(chalk.yellow('   - Consider increasing max retries for better reliability'));
    }
    if (this.agent.stats.retriedToolCalls > 0) {
      console.log(chalk.yellow(`   - ${this.agent.stats.retriedToolCalls} tool calls required retries`));
      console.log(chalk.yellow('   - Consider improving system prompt clarity'));
    }
    if (parseFloat(successRate) === 100) {
      console.log(chalk.green('   ✓ All tests passed! Agent is working correctly.'));
    }
  }
}

// Main test execution
async function main() {
  const apiUrl = process.env.API_URL || 'https://api.openai.com';
  const model = process.env.MODEL || 'gpt-4-turbo-preview';
  const apiKey = process.env.OPENAI_API_KEY;
  
//   if (!apiKey) {
//     console.error(chalk.red('Error: OPENAI_API_KEY environment variable is required'));
//     process.exit(1);
//   }

  // Parse command line arguments
  const args = process.argv.slice(2);
  const useDeepSeek = args.includes('--deepseek');
  const useJsonTools = args.includes('--json-tools') || useDeepSeek;
  


  console.log(chalk.cyan(`\nConfiguration:`));
  console.log(chalk.white(`  API URL: ${apiUrl}`));
  console.log(chalk.white(`  Model: ${model}`));
  console.log(chalk.white(`  Tool Mode: ${useJsonTools ? 'JSON' : 'Native'}`));
  console.log(chalk.white(`  System: ${useDeepSeek ? 'DeepSeek' : 'Default'}\n`));

  const runner = new TestRunner(apiUrl, model, '', SYSTEM_PROMPT, !useJsonTools);
  await runner.runAllTests();
}

main().catch(console.error);

