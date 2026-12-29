import { encode } from "../encode.js";
import { GatewayError } from "../errors.js";
import {
  AvailableStoriesRequest,
  AvailableStoryRequest,
  StoryDataRequest,
  UrlAssetStreamOfferRequest,
} from "../protos/requests.js";
import type { ScreenTarget } from "../types.js";
import type {
  AnswerField,
  GatewayQueries,
  QueryHub,
  QueryOptions,
} from "./types.js";

const QUERY_TIMEOUT_MS = 15_000;
const NOTHING = new Uint8Array();

const createQueries = (
  target: ScreenTarget,
  call: QueryHub["call"],
): GatewayQueries => {
  const ask = async <Field extends AnswerField>(
    name: string,
    field: Field,
    content: Uint8Array,
    { timeoutMs = QUERY_TIMEOUT_MS }: QueryOptions = {},
  ) => {
    const response = await call({ target, name, content, timeoutMs });

    if (response.error) {
      throw new GatewayError(response.error.code, response.error.message);
    }

    const answer = response[field];

    if (!answer) {
      throw new Error(`The player answered ${name} with something else.`);
    }

    return answer;
  };

  return {
    getStoryStatus: (options) =>
      ask("story.status", "storyStatus", NOTHING, options),
    getAvailableStories: async (filter, options) => {
      const content = encode(AvailableStoriesRequest, filter);

      return ask(
        "story.available-stories",
        "availableStories",
        content,
        options,
      );
    },
    getAvailableStory: async (uuid, options) => {
      const content = encode(AvailableStoryRequest, { uuid });

      return ask("story.available-story", "availableStory", content, options);
    },
    getAvailableScenes: (options) =>
      ask("story.available-scenes", "availableScenes", NOTHING, options),
    getCorruptedAssets: (options) =>
      ask("story.corrupted-assets", "corruptedAssets", NOTHING, options),
    getStoryData: async (uuid, version, options) => {
      const content = encode(StoryDataRequest, { uuid, version });

      return ask("story.data", "storyData", content, options);
    },
    getSceneStatus: (options) =>
      ask("scene.status", "currentState", NOTHING, options),
    getInstanceInfo: (options) =>
      ask("instance.info", "instanceInfo", NOTHING, options),
    offerUrlAssetStream: async (offer, options) => {
      const content = encode(UrlAssetStreamOfferRequest, offer);

      return ask(
        "asset.stream-offer",
        "urlAssetStreamAnswer",
        content,
        options,
      );
    },
  };
};

export { createQueries };
