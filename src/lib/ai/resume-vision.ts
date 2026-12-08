import type { LanguageModelV4CallOptions } from "@ai-sdk/provider";
import { APICallError, type LanguageModelMiddleware, type UserModelMessage } from "ai";
import { RESUME_LAYOUT_REVIEW } from "./default-instructions";

const reviewText = `Rendered PDF pages from the latest compileResume result, in page order. ${RESUME_LAYOUT_REVIEW}`;

export function resumeVisionMessage(pageImages: string[]): UserModelMessage {
  return {
    role: "user",
    content: [
      { type: "text", text: reviewText },
      ...pageImages.map((image) => ({
        type: "file" as const,
        mediaType: "image/png",
        data: { type: "data" as const, data: image },
      })),
    ],
  };
}

async function requestWithVisionFallback<T>(
  params: LanguageModelV4CallOptions,
  request: (options: LanguageModelV4CallOptions) => PromiseLike<T>,
): Promise<T> {
  try {
    return await request(params);
  } catch (error) {
    if (
      !APICallError.isInstance(error) ||
      ![400, 404, 415, 422].includes(error.statusCode ?? 0) ||
      !/(image|vision|multimodal)/i.test(error.message) ||
      !/(support|text.only|allowed|unavailable|no endpoints)/i.test(error.message)
    ) {
      throw error;
    }

    const imageMessage = params.prompt.findIndex((message) =>
      message.role === "user" &&
      message.content[0]?.type === "text" && message.content[0].text === reviewText &&
      message.content.some((part) => part.type === "file"),
    );
    if (imageMessage === -1) throw error;

    return await request({
      ...params,
      prompt: params.prompt.map((message, index) => index === imageMessage
        ? {
          role: "user",
          content: [{
            type: "text",
            text: "The configured AI model or endpoint rejected the PDF page images. Use the compile result to verify the build, and tell the user you could not check the layout visually.",
          }],
        }
        : message),
    });
  }
}

export const resumeVisionFallback: LanguageModelMiddleware = {
  wrapGenerate: ({ params, model }) => requestWithVisionFallback(params, (options) => model.doGenerate(options)),
  wrapStream: ({ params, model }) => requestWithVisionFallback(params, (options) => model.doStream(options)),
};
