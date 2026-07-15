import type { StructuredAnswer } from "@/types/answer";
import type { KnowledgeDoc } from "@/types/document";
import type { LLMProvider } from "./provider";
import { buildSystemPrompt } from "@/lib/prompt/system-prompt";
import { parseStructuredAnswer } from "./parse";

const API_URL = "https://api.anthropic.com/v1/messages";

export class AnthropicProvider implements LLMProvider {
  constructor(
    private apiKey: string,
    private model: string = "claude-sonnet-4-6"
  ) {}

  async answer(question: string, context: KnowledgeDoc[]): Promise<StructuredAnswer> {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1500,
        system: buildSystemPrompt(context),
        messages: [{ role: "user", content: question }],
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Anthropic API ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = await res.json();
    const text: string = (data.content ?? [])
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("\n");

    return parseStructuredAnswer(text);
  }
}
