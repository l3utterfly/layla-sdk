/**
 * resources/decision.ts
 * ---------------------
 * The decision-model resource: `layla.classifier.decision.getStatus()` and
 * `layla.classifier.decision.make()`.
 *
 * A decision model is a small, fast model on the device that answers questions
 * about a text with a probability per option, without generating text. `make`
 * speaks TypeSafe's System One format (`POST /v1/systemone`, served by Jev, Kev,
 * THX-01 and Laya): a request written for any of them works here unchanged, and
 * the answers come back in the same shape.
 */

import type { LaylaApiEvent } from '../interface';
import type {
  LaylaApiEvent_onGetDecisionModelStatusResponse,
  LaylaApiEvent_onMakeDecisionResponse,
  LaylaApiMakeDecision,
  LaylaDecisionAnswer,
  LaylaDecisionQuestion,
} from '../protocol';
import { oneShot, type RequestOptions } from '../internal/one-shot';

/** The decision model the host would answer with. */
export type LaylaDecisionModelStatus = LaylaApiEvent_onGetDecisionModelStatusResponse['data'];

/**
 * A System One request: the `state` the questions are about (a string, or JSON the model reads as
 * text) and the questions, keyed by names of your choosing. `model` is accepted for compatibility
 * and ignored; the host picks its own.
 */
export type LaylaDecisionRequest<
  Q extends Record<string, LaylaDecisionQuestion> = Record<string, LaylaDecisionQuestion>,
> = Omit<LaylaApiMakeDecision['data'], 'questions'> & { questions: Q };

/** The answer type for a question type: `noul`, `choice` or `score`. */
export type LaylaDecisionAnswerFor<Q extends LaylaDecisionQuestion> = Extract<
  LaylaDecisionAnswer,
  { type: Q['type'] }
>;

/** A System One response: one answer per question, keyed by the names they were asked under. */
export type LaylaDecisionResponse<
  Q extends Record<string, LaylaDecisionQuestion> = Record<string, LaylaDecisionQuestion>,
> = Omit<LaylaApiEvent_onMakeDecisionResponse['data'], 'answers'> & {
  answers: { [K in keyof Q]: LaylaDecisionAnswerFor<Q[K]> };
};

export class Decision {
  /**
   * Ask the host whether a decision model can answer now, which one, whether it runs on the
   * device, and how much it takes (`max_options` per question, `max_input_tokens` of question and
   * state together). Check this before `make`, which fails when no decision model is installed.
   * @param options Additional request options.
   */
  getStatus(options: RequestOptions = {}): Promise<LaylaDecisionModelStatus> {
    return oneShot<LaylaDecisionModelStatus>(
      { cmd: 'get_decision_model_status', data: null },
      'on_get_decision_model_status_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onGetDecisionModelStatusResponse).data,
      options.signal,
    );
  }

  /**
   * Ask the decision model every question in `request` about its `state`, in one request.
   * Resolves with the host's answers in TypeSafe's System One shape, or rejects when no decision
   * model is installed or a question is malformed.
   *
   * Keep the state to what the questions need: the model reads at most `max_input_tokens` of
   * question and state together and drops the rest of the state from its end.
   *
   * @param request The System One request: `state` and `questions` (`noul`, `choice` or `score`).
   * @param options Additional request options.
   */
  make<Q extends Record<string, LaylaDecisionQuestion>>(
    request: LaylaDecisionRequest<Q>,
    options: RequestOptions = {},
  ): Promise<LaylaDecisionResponse<Q>> {
    return oneShot<LaylaDecisionResponse<Q>>(
      { cmd: 'make_decision', data: request },
      'on_make_decision_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onMakeDecisionResponse).data as LaylaDecisionResponse<Q>,
      options.signal,
    );
  }
}
