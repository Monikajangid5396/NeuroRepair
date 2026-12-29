import json
import re

from ai_engine.exceptions import ProviderError

from ai_engine.repository.arithmetic_review import (
    review_simple_arithmetic,
)

from ai_engine.providers.base import (
    BaseModelProvider,
)

from ai_engine.conversation.context_manager import (
    ContextManager,
)

from ai_engine.conversation.prompt_builder import (
    PromptBuilder,
)

from ai_engine.conversation.exceptions import (
    ContextBudgetError,
)

from ai_engine.repository.indexer import (
    RepositoryIndex,
)

from ai_engine.repository.context_pruner import (
    AdaptiveContextPruner,
)

from ai_engine.repository.answer_schemas import (
    EvidenceReference,
    RepositoryAnswer,
)

from ai_engine.repository.prompts import (
    REPOSITORY_SYSTEM_PROMPT,
    INSUFFICIENT_EVIDENCE,
)


class RepositoryAssistant:
    """Read-only, evidence-grounded repository assistant."""

    def __init__(
        self,
        index: RepositoryIndex,
        provider: BaseModelProvider,
        max_context_bytes: int = 2400,
    ):

        if (
            type(max_context_bytes) is not int
            or not 256 <= max_context_bytes <= 65536
        ):

            raise ValueError(
                "Invalid repository context budget."
            )

        self.index = index
        self.provider = provider

        self.max_context_bytes = (
            max_context_bytes
        )

        self.context_manager = ContextManager()

        self._builder = PromptBuilder(
            self.context_manager,
            REPOSITORY_SYSTEM_PROMPT,
        )

    @staticmethod
    def _payload(
        question,
        chunks,
    ):

        evidence = []

        for number, chunk in enumerate(
            chunks,
            start=1,
        ):

            evidence.append({
                "id": f"E{number}",
                "path": chunk.relative_path,
                "start_line": chunk.start_line,
                "end_line": chunk.end_line,
                "source": chunk.content,
            })

        if any(
            chunk.reason == "file_scope"
            for chunk in chunks
        ):

            question += (
                "\n\nComplete-file review instructions:\n"
                "Review every function in the supplied source. "
                "For each function, write one concise bullet "
                "describing its purpose and potential defects. "
                "Inspect arithmetic operations, zero denominators, "
                "invalid types, missing validation, and boundary cases. "
                "Distinguish definite runtime errors from possible "
                "business-rule issues. "
                "Do not invent unsupported defects. "
                "End every function bullet with the actual supporting "
                "evidence citation, such as [E1]. "
                "Do not claim that code was tested. "
                "Only say insufficient evidence if the supplied "
                "source cannot support an answer. "
                "Do not append an insufficient-evidence statement "
                "after a supported analysis."
            )

        if any(
            chunk.reason == "file_scope"
            for chunk in chunks
        ):

            question += (
                "\n\nComplete-file review instructions:\n"
                "Review every function in the supplied source. "
                "For each function, write one concise bullet "
                "describing its purpose and potential defects. "
                "Inspect arithmetic operations, zero denominators, "
                "invalid types, missing validation, and boundary cases. "
                "Distinguish definite runtime errors from possible "
                "business-rule issues. "
                "Do not invent unsupported defects. "
                "End every function bullet with the actual supporting "
                "evidence citation, such as [E1]. "
                "Do not claim that code was tested. "
                "Only say insufficient evidence if the supplied "
                "source cannot support an answer. "
                "Do not append an insufficient-evidence statement "
                "after a supported analysis."
            )

        return json.dumps(
            {
                "question": question,
                "evidence": evidence,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )

    @staticmethod
    def _references(chunks):

        return tuple(
            EvidenceReference(
                evidence_id=f"E{number}",
                relative_path=chunk.relative_path,
                start_line=chunk.start_line,
                end_line=chunk.end_line,
                reason=chunk.reason,
            )
            for number, chunk in enumerate(
                chunks,
                start=1,
            )
        )

    @staticmethod
    def _empty_answer():

        return RepositoryAnswer(
            answer=INSUFFICIENT_EVIDENCE,
            evidence=(),
            cited_evidence_ids=(),
            context_bytes=0,
            selected_context_budget=0,
            model_result=None,
        )

    def ask(
        self,
        question: str,
        *,
        retrieval_query: str | None = None,
        preferred_symbol=None,
    ) -> RepositoryAnswer:

        if (
            not isinstance(question, str)
            or not question.strip()
        ):

            raise ValueError(
                "Repository question cannot be empty."
            )

        if len(question) > 1000:

            raise ValueError(
                "Repository question is too long."
            )

        search_query = (
            question
            if retrieval_query is None
            else retrieval_query
        )

        if (
            not isinstance(search_query, str)
            or not search_query.strip()
            or len(search_query) > 1000
        ):
            raise ValueError(
                "Invalid repository retrieval query."
            )

        # Ensure the question alone fits the prompt budget.

        self._builder.build(
            current_message=self._payload(
                question,
                (),
            ),
            history=(),
        )

        budget = min(
            self.max_context_bytes,
            self.context_manager.input_budget,
        )

        selection = None

        messages = None

        selected_budget = 0

        while budget >= 256:

            pruner = AdaptiveContextPruner(
                budget_bytes=budget,
                max_chunks=6,
            )

            candidate = pruner.select(
                self.index,
                search_query,
                **(
                    {"preferred_symbol": preferred_symbol}
                    if preferred_symbol is not None
                    else {}
                ),
            )

            if not candidate.chunks:

                break

            payload = self._payload(
                question,
                candidate.chunks,
            )

            try:

                messages = self._builder.build(
                    current_message=payload,
                    history=(),
                )

            except ContextBudgetError:

                budget -= max(
                    128,
                    budget // 5,
                )

                continue

            selection = candidate

            selected_budget = budget

            break

        if (
            selection is None
            or messages is None
        ):

            return self._empty_answer()

        references = self._references(
            selection.chunks
        )

        static_answer = review_simple_arithmetic(
            question,
            selection.chunks,
        )

        if static_answer is not None:

            return RepositoryAnswer(
                answer=static_answer,
                evidence=references,
                cited_evidence_ids=("E1",),
                context_bytes=selection.rendered_bytes,
                selected_context_budget=selected_budget,
                model_result=None,
            )

        result = self.provider.chat(
            messages
        )

        if (
            not result.done
            or result.done_reason == "length"
            or not result.answer.strip()
        ):

            raise ProviderError(
                "INVALID_RESPONSE",
                "Repository analysis was incomplete."
            )

        answer = result.answer.strip()

        citations = tuple(
            dict.fromkeys(
                re.findall(
                    r"\[(E[0-9]+)\]",
                    answer,
                )
            )
        )

        allowed_ids = {
            reference.evidence_id
            for reference in references
        }

        if any(
            citation not in allowed_ids
            for citation in citations
        ):

            raise ProviderError(
                "INVALID_RESPONSE",
                "The AI cited unknown repository evidence."
            )

        if (
            not citations
            and answer != INSUFFICIENT_EVIDENCE
        ):

            raise ProviderError(
                "INVALID_RESPONSE",
                "Repository answer has no evidence citations."
            )

        return RepositoryAnswer(
            answer=answer,
            evidence=references,
            cited_evidence_ids=citations,
            context_bytes=selection.rendered_bytes,
            selected_context_budget=selected_budget,
            model_result=result,
        )
