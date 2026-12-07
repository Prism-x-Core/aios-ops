const BANNED_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "token", regex: /\btokens?\b/i },
  { label: "context window", regex: /\bcontext\s+window\b/i },
  { label: "GPT-*", regex: /\bgpt[-_\s]?\w*/i },
  { label: "Claude", regex: /\bclaude\b/i },
  { label: "Haiku", regex: /\bhaiku\b/i },
  { label: "Sonnet", regex: /\bsonnet\b/i },
  { label: "o1/o3", regex: /\bo[13]\b/i },
  { label: "LLM", regex: /\bllm\b/i },
  { label: "Gemini/OpenAI/Anthropic", regex: /\b(gemini|openai|anthropic|groq|llama)\b/i },
  { label: "stack trace", regex: /(at\s+\w+\s*\(|Error:\s|Traceback)/i },
];

export interface CopyLintResult {
  ok: boolean;
  violations: string[];
}

export function lintCustomerCopy(text: string): CopyLintResult {
  const violations: string[] = [];
  for (const p of BANNED_PATTERNS) {
    if (p.regex.test(text)) {
      violations.push(p.label);
    }
  }
  return { ok: violations.length === 0, violations };
}
