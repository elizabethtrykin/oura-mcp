import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config as dotenvConfig } from 'dotenv';

// Load .env so OURA_PERSONAL_ACCESS_TOKEN is available to the spawned server.
dotenvConfig();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// These are integration tests that spawn the real server and hit the live Oura
// API. Without a token the server can't start, so skip them instead of failing.
const hasToken = Boolean(process.env.OURA_PERSONAL_ACCESS_TOKEN);
const describeWithToken = hasToken ? describe : describe.skip;

if (!hasToken) {
  console.warn(
    'Skipping OuraProvider integration tests: OURA_PERSONAL_ACCESS_TOKEN is not set (add it to .env).'
  );
}

describeWithToken('OuraProvider', () => {
  let client: Client;
  let transport: StdioClientTransport;

  beforeAll(async () => {
    const serverPath = join(__dirname, '../../build/index.js');

    // The transport spawns the server itself; forward the current environment
    // (including the token loaded from .env above) so the server can start.
    transport = new StdioClientTransport({
      command: 'node',
      args: [serverPath],
      env: {
        ...(process.env as Record<string, string>),
        OURA_PERSONAL_ACCESS_TOKEN: process.env.OURA_PERSONAL_ACCESS_TOKEN ?? '',
      },
    });

    client = new Client(
      {
        name: 'test-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );

    await client.connect(transport);
  });

  afterAll(async () => {
    if (transport) {
      await transport.close();
    }
  });

  it('should list available resources', async () => {
    const { resources } = await client.listResources();
    expect(resources).toContainEqual(
      expect.objectContaining({
        name: 'personal_info',
      })
    );
  });

  it('should list available tools', async () => {
    const { tools } = await client.listTools();
    expect(tools).toContainEqual(
      expect.objectContaining({
        name: 'get_sleep',
      })
    );
  });

  it('should fetch personal info', async () => {
    const resource = await client.readResource({
      uri: 'oura://personal_info'
    });
    expect(resource).toBeDefined();
  });

  it('should get sleep data', async () => {
    const result = await client.callTool({
      name: 'get_sleep',
      arguments: {
        startDate: '2024-03-14',
        endDate: '2024-03-15',
      },
    });
    expect(result).toBeDefined();
  });
}); 