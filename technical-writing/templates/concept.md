# Template: Technical concept

Load when writing a concept, architecture doc, or ADR.

## Structure

1. **Context** — what exists, why it falls short.
2. **Goal** — what should hold after the change. Measurable when possible.
3. **Solution** — the chosen approach, described compactly.
4. **Alternatives** — what was rejected, with reason.
5. **Impact** — what changes for other teams, systems, users.
6. **Open points** — what is still unresolved.

## Guidance

- Goal must be testable or observable. "Improve performance" is not a goal. "P95 below 200 ms for `/api/orders`" is.
- Alternatives section is not optional. A concept without rejected alternatives reads like a decision made without thought.
- Impact lists actual systems and teams, not categories. "Affects the billing-service and the on-call team" beats "affects several services".
- Open points are tracked items, not vague worries. Each one names the question and who needs to answer it.
- Avoid "phases" and "milestones" unless they exist in a real plan. They invite filler.
