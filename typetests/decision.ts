import {
  LaylaSDK,
  type LaylaApiMakeDecision,
  type LaylaDecisionModelStatus,
  type LaylaDecisionQuestion,
  type LaylaDecisionResponse,
} from '../src';

const layla = new LaylaSDK();

const status: Promise<LaylaDecisionModelStatus> = layla.classifier.decision.getStatus({
  signal: new AbortController().signal,
});

async function decide() {
  // A request written for TypeSafe's POST /v1/systemone, unchanged.
  const result = await layla.classifier.decision.make({
    model: 'jev-latest',
    state: 'Alex: send me a selfie?\nLayla: *snaps a photo and sends it*',
    questions: {
      picture: {
        type: 'noul',
        instructions: 'Should Layla send Alex a picture right now?',
        criteria: { true: 'Alex asked to see something', false: null },
      },
      next: {
        type: 'choice',
        instructions: 'What should Layla do now?',
        criteria: { send_picture: 'send a photo', keep_talking: null },
      },
      mood: {
        type: 'score',
        instructions: 'How is Alex feeling?',
        criteria: ['very negative', 'negative', 'neutral', 'positive', 'very positive'],
      },
      kind: { type: 'choice', instructions: 'Which?', criteria: ['a', 'b'] },
    },
  });

  // Each answer is typed by its question's type.
  const pYes: number = result.answers.picture.noul;
  const choice: string = result.answers.next.choice;
  const choiceProbabilities: Record<string, number> = result.answers.next.probabilities;
  const score: number = result.answers.mood.score;
  const legend: Record<string, string> = result.answers.mood.legend;
  const model: string = result.model;
  const inputTokens: number = result.usage.input_tokens;

  // @ts-expect-error a noul answer has no `choice`
  void result.answers.picture.choice;
  // @ts-expect-error no answer for a question that was not asked
  void result.answers.missing;

  void pYes;
  void choice;
  void choiceProbabilities;
  void score;
  void legend;
  void model;
  void inputTokens;
}

// State may be JSON as well as text.
void layla.classifier.decision.make({
  state: { subject: 'Refund', message: 'Charged twice' },
  questions: { q: { type: 'noul', instructions: 'Is this about billing?' } },
});

// @ts-expect-error the System One type for yes/no questions is `noul`
void layla.classifier.decision.make({ state: 's', questions: { q: { type: 'yesno', instructions: 'Is it?' } } });

// @ts-expect-error a score lists its levels
void layla.classifier.decision.make({ state: 's', questions: { q: { type: 'score', criteria: { low: 'x' } } } });

const anyQuestions: Record<string, LaylaDecisionQuestion> = {};
const general: Promise<LaylaDecisionResponse> = layla.classifier.decision.make({
  state: 's',
  questions: anyQuestions,
});

const command: LaylaApiMakeDecision = {
  cmd: 'make_decision',
  data: { state: 's', questions: { q: { type: 'noul' } } },
};

void status;
void decide;
void general;
void command;
