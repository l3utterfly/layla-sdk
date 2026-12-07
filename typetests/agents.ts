import {
  LaylaSDK,
  installLaylaMock,
  type AgentRunProgress,
  type AgentRunResult,
  type LaylaApiEvent_onRunAgentProgress,
  type LaylaApiEvent_onRunAgentResponse,
  type LaylaApiRunAgent,
} from '../src';

const layla = new LaylaSDK();
const byId: Promise<AgentRunResult> = layla.agents.run('summarise', {
  input: 'text',
  params: { length: 'short' },
  signal: new AbortController().signal,
  onProgress: (progress: AgentRunProgress) => {
    const type: 'agent_started' | 'tool_started' | 'tool_progress' | 'tool_finished' = progress.type;
    const index: number | null = progress.tool_index;
    void type;
    void index;
  },
});
const byDefinition: Promise<AgentRunResult> = layla.agents.run({ name: 'Inline', tools: [] });

void byId.then((result) => {
  const output: string = result.output;
  const error: string | null = result.error;
  const image: string | null = result.img_path;
  void output;
  void error;
  void image;
});

const request: LaylaApiRunAgent = { cmd: 'run_agent', data: { agent_id: 'summarise' } };
const response: LaylaApiEvent_onRunAgentResponse['event'] = 'on_run_agent_response';
const progressEvent: LaylaApiEvent_onRunAgentProgress['event'] = 'on_run_agent_progress';

installLaylaMock({
  runAgent: (data, reportProgress) => {
    reportProgress({
      run_id: 'r', agent_id: data.agent_id ?? 'x', agent_name: 'X', type: 'agent_started',
      tool_index: null, tool_id: null, tool_name: null, status: 'Starting', error: null,
    });
    return { run_id: 'r', agent_id: 'x', agent_name: 'X', output: '', error: null, img_path: null };
  },
});

// @ts-expect-error input is text
layla.agents.run('summarise', { input: 42 });
// @ts-expect-error an agent is an id or a definition object
layla.agents.run(7);

void byDefinition;
void request;
void response;
void progressEvent;
