# UML Diagrams

UML diagrams and system analysis models for UniDocs. Requirements they trace to: [System Requirements Specification](../specifications.md).

All diagrams are text-based [Mermaid](https://mermaid.js.org/) and render directly on GitHub. PNG copies (rendered with Mermaid 11) are in [`png/`](png/) for slides and viewers without Mermaid.

| Diagram | PNG |
| --- | --- |
| Use case | [use-case-diagram.png](png/use-case-diagram.png) |
| Activity | [activity-diagram.png](png/activity-diagram.png) |
| State machines | [request](png/state-machine-diagram-1.png) · [document](png/state-machine-diagram-2.png) · [session](png/state-machine-diagram-3.png) |
| Class diagrams | [domain model](png/class-diagram-1.png) · [service layer](png/class-diagram-2.png) |
| Sequence diagrams | [approve a step](png/sequence-diagram-1.png) · [QR verification](png/sequence-diagram-2.png) |

If a `.md` diagram changes, render the PNG again so the two stay the same.

## Behavioral models — [`behavioral/`](behavioral/)

| Diagram | Content |
| --- | --- |
| [Use case diagram](behavioral/use-case-diagram.md) | 6 human and 3 system actors, 15 use cases with `«include»` / `«extend»`, tabular specifications |
| [Activity diagram](behavioral/activity-diagram.md) | Submit a certificate request (UC-03) in three swimlanes, one per layer |
| [State machine diagrams](behavioral/state-machine-diagram.md) | Lifecycles with guards: (1) certificate request, (2) document, (3) session |

## Structural and data-flow models — [`structural/`](structural/)

| Diagram | Content |
| --- | --- |
| [CRC cards](structural/crc-cards.md) | Class–Responsibility–Collaborator cards for backend entities, business rules, services, guards and providers |
| [Class diagrams](structural/class-diagram.md) | (1) Domain model with typed attributes and multiplicities, (2) service layer with visibility and method signatures |
| [Sequence diagrams](structural/sequence-diagram.md) | HTTP message flow with `alt` / `else` error paths: (1) approve the current workflow step, (2) public QR verification |

## Related

- [Database ERD (Crow's Foot)](../database-erd.md) — database design
- [Architecture](../architecture.md), [API](../api-documentation.md), [Approval workflow](../approval-workflow.md)
