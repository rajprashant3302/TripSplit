"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isAiFeaturesEnabled } from "@/lib/ai/config";
import {
  parseNaturalExpense,
  type NlpMemberOption,
  type ParsedNaturalExpense,
} from "@/lib/ai/nlp-expense-parser";

interface NlpQuickAddBarProps {
  members: NlpMemberOption[];
  eligibleIds: string[];
  onApplyParsed: (parsed: ParsedNaturalExpense) => void;
}

export function NlpQuickAddBar({ members, eligibleIds, onApplyParsed }: NlpQuickAddBarProps) {
  const [text, setText] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  if (!isAiFeaturesEnabled()) {
    return null;
  }

  async function handleParse() {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Enter e.g. "Dinner 2400 paid by Riya split among all"');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);

    // 1. Run deterministic regex parser immediately
    let result = parseNaturalExpense(trimmed, members, eligibleIds);

    // 2. Optionally enhance via server endpoint if any key field wasn't caught
    const missingAny =
      result.amountMinor === null ||
      result.paidByMemberId === null ||
      result.participantIds === null ||
      result.category === null;

    if (missingAny) {
      setLoading(true);
      try {
        const res = await fetch("/api/parse-expense", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed, members, eligibleIds }),
        });
        if (res.ok) {
          const enhanced = (await res.json()) as ParsedNaturalExpense;
          result = enhanced;
        }
      } catch {
        // Keep deterministic regex result if network/AI fails
      } finally {
        setLoading(false);
      }
    }

    const foundAny =
      result.amountMinor !== null ||
      result.title !== null ||
      result.paidByMemberId !== null ||
      result.participantIds !== null ||
      result.category !== null;

    if (!foundAny) {
      setErrorMsg("Could not detect fields. Try adding an amount like 500.");
      return;
    }

    onApplyParsed(result);
    setStatusMsg(
      result.confidence === "ai"
        ? "AI suggestion applied below — review amounts before saving."
        : "Pre-filled fields below — review before saving."
    );
  }

  return (
    <div className="rounded-card border border-primary/20 bg-primary/5 p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor="nlp-quick-add"
          className="flex items-center gap-1.5 text-xs font-semibold text-primary"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Quick-add sentence
        </label>
        <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          AI suggestion
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Input
          id="nlp-quick-add"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleParse();
            }
          }}
          placeholder="Dinner 2400 paid by Riya split among all"
          className="h-11 bg-surface-elevated text-sm text-ink"
        />
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => void handleParse()}
          className="h-11 shrink-0 px-3 text-xs font-semibold"
        >
          {loading ? "Parsing..." : "Fill form"}
        </Button>
      </div>

      {statusMsg ? (
        <p className="mt-1.5 text-[11px] font-medium text-primary">{statusMsg}</p>
      ) : null}
      {errorMsg ? <p className="mt-1.5 text-[11px] font-medium text-negative">{errorMsg}</p> : null}
    </div>
  );
}
