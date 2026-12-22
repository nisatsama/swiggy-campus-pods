# Swiggy Campus Pods

### Discover demand. Form pods. Order together.

**An AI-assisted campus food discovery and demand-aggregation platform that helps students discover, create, and join shared food pods based on cuisine, budget, ordering time, group size, and pickup location.**

<p align="center">
  <a href="https://swiggy-campus-pods.ai.studio/"><strong>Live Demo</strong></a> ·
  <a href="https://github.com/nisatsama/swiggy-campus-pods"><strong>Source Code</strong></a>
</p>

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Our Solution](#our-solution)
- [What Makes Campus Pods Different](#what-makes-campus-pods-different)
- [Core Features](#core-features)
- [User Workflow](#user-workflow)
- [System Architecture](#system-architecture)
- [AI-Powered Smart Match](#ai-powered-smart-match)
- [Swiggy MCP Integration Architecture](#swiggy-mcp-integration-architecture)
- [Technology Stack](#technology-stack)
- [Data and State Management](#data-and-state-management)
- [Business Model and Feasibility](#business-model-and-feasibility)
- [Potential Business Impact](#potential-business-impact)
- [Pilot and Execution Strategy](#pilot-and-execution-strategy)
- [Security and Reliability](#security-and-reliability)
- [Current Implementation Status](#current-implementation-status)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [Limitations and Future Roadmap](#limitations-and-future-roadmap)
- [Conclusion](#conclusion)

---

## Overview

Campus Pods explores a different way of thinking about food ordering on college campuses.

Traditional group ordering generally begins with a group of people who already know whom they want to order with.

But what if the problem is not just coordinating an existing group?

What if students have compatible food preferences, budgets, and ordering schedules but do not have a convenient way to discover one another?

**Campus Pods introduces a demand-discovery layer before the ordering process begins.**

Students can:
- Discover existing food pods.
- Create a new pod around their food preferences.
- Find compatible pods using AI-assisted matching.
- Join other students' pods.
- Contribute items to a shared cart.
- View transparent individual payment breakdowns.
- Track a simulated order lifecycle.

The initial pilot concept is designed around Adamas University, Barasat, West Bengal.

**Product vision:** Turn fragmented campus food demand into discoverable, coordinated group demand.

---

## Problem Statement

College students frequently make individual food-ordering decisions even when other students may have similar requirements.

Potential friction points include:

### 1. Fragmented demand

Students may independently want food from the same restaurant during similar time windows, but have no mechanism to discover compatible demand.

### 2. Ordering economics

Delivery fees, minimum-order requirements, and other charges can make some individual orders less attractive.

### 3. Group coordination

Students who want to order together need to coordinate restaurant selection, food preferences, budgets, quantities, and payment contributions.

### 4. Limited group discovery

Existing group-ordering workflows help people coordinate an existing group. They do not necessarily solve the separate problem of discovering compatible participants outside an existing friend circle.

### 5. Unused demand opportunities

When compatible demand remains fragmented, a potential shared-order opportunity may never form.

**Research status:** Public student reviews at Adamas University identify some food-service friction, including queueing and mixed perceptions of affordability. These reviews are secondary, self-selected evidence, not a representative student survey. The demand-aggregation hypotheses still require primary campus validation.

---

## Our Solution

Campus Pods combines discovery, matching, collaboration, and shared-order planning into one workflow.

Instead of asking students to first find friends and then coordinate an order, Campus Pods starts with the requirements of the order itself.

A student specifies:

- Cuisine preference.
- Budget per person.
- Desired ordering window.
- Group size.
- Pickup location.
- Food preferences and other constraints.

The platform then helps the student discover relevant existing pods or restaurant options.

### The core concept

**Individual intent → Compatible demand → Shared pod → Consolidated order**

The objective is to make previously disconnected ordering intentions discoverable and actionable.

---

## What Makes Campus Pods Different?

Campus Pods is designed to complement existing Swiggy Group Ordering rather than replace it.

| Dimension | Conventional group ordering | Campus Pods |
|---|---|---|
| Starting point | Existing host or group | Individual food intent |
| Group formation | Invite people you know | Discover compatible campus peers |
| Discovery | Primarily group coordination | Demand and pod discovery |
| Matching | Group selects an order | AI-assisted preference matching |
| Budget | Shared order coordination | Budget-aware discovery |
| Time | Coordinate an existing group | Match compatible ordering windows |
| Core proposition | Order together | Find people to order together |

### Our differentiation

**1. Demand-first discovery**

A student can start with a cuisine, budget, and time requirement instead of an already formed group.

**2. Context-aware matching**

Smart Match evaluates compatibility across budget, cuisine, group capacity, pickup location, and ordering window.

**3. Campus-oriented coordination**

Pods are designed around campus participants and common pickup locations.

**4. Transparent cost allocation**

Each participant can understand their share of the group order, including applicable shared charges and adjustments.

**5. Incrementality-focused business model**

The product is designed to investigate whether demand aggregation creates additional completed orders rather than simply moving existing individual orders into a shared cart.

---

## Core Features

| Feature | Description |
|---|---|
| Discover Pods | Explore available pods and their requirements. |
| Create Pod | Create a pod with cuisine, budget, time, capacity, and pickup preferences. |
| Join Pod | Join compatible open pods subject to capacity and status checks. |
| Smart Match | Use Gemini or deterministic fallback matching to find relevant pods and restaurants. |
| Restaurant Discovery | Browse restaurants and menus through the catalogue provider abstraction. |
| Shared Cart | Add and manage items associated with individual demo participants. |
| Bill Splitting | Calculate transparent individual contributions. |
| Order Receipt | Generate a simulated receipt with a frozen cart snapshot. |
| Order Tracking | Demonstrate a simulated order lifecycle. |
| My Pods | View and manage participating pods. |
| Campus Insights | Explore demo activity and illustrative pilot metrics. |

---

## User Workflow

The primary product journey is:

**Ask → Match → Join → Add → Split → Collect**

```mermaid
flowchart TD
    A["Student opens Campus Pods"] --> B["Enter food intent"]
    B --> C["Set cuisine, budget, time and group size"]
    C --> D["Smart Match"]
    D --> E{"Compatible pod found?"}
    E -->|Yes| F["Review and join pod"]
    E -->|No| G["Discover restaurants or create a pod"]
    G --> H["Other students discover and join"]
    F --> I["Contribute items to shared cart"]
    H --> I
    I --> J["Calculate individual contributions"]
    J --> K["Review simulated receipt"]
    K --> L["Simulated pickup lifecycle"]
```

### Step-by-step

1. **Ask:** The student describes what they want.
2. **Match:** Gemini-assisted or rule-based matching evaluates available options.
3. **Join:** The student joins a compatible pod or creates one.
4. **Add:** Participants contribute their selected menu items.
5. **Split:** The application calculates each participant's payable amount.
6. **Collect:** The prototype demonstrates the receipt and pickup lifecycle.

---

## System Architecture

Campus Pods uses a React frontend backed by a lightweight Express server.

The server separates AI matching and restaurant catalogue access from the frontend, keeping sensitive API credentials out of browser code.

```mermaid
flowchart TB
    U["Student / Demo User"]
    subgraph Frontend["Frontend Layer"]
        UI["React Application"]
        DISC["Discover and Pod Screens"]
        CART["Shared Cart and Bill Split"]
        MATCHUI["Smart Match Interface"]
        STATE["Pods Context and Local Storage"]
    end

    subgraph Backend["Express Backend"]
        API["REST API"]
        CAT["Catalogue Service"]
        MATCH["Smart Match Service"]
        VALID["Request Validation and Grounding"]
    end

    subgraph Providers["External / Provider Layer"]
        GEM["Google Gemini API"]
        MCP["Swiggy Food MCP Adapter"]
        SEED["Seed Catalogue Provider"]
    end

    U --> UI
    UI --> DISC
    UI --> CART
    UI --> MATCHUI
    DISC --> STATE
    CART --> STATE
    MATCHUI --> API
    API --> MATCH
    API --> CAT
    MATCH --> VALID
    VALID --> GEM
    MATCH --> SEED
    CAT --> MCP
    CAT --> SEED
    STATE --> U
```

### Architecture responsibilities

| Layer | Responsibility |
|---|---|
| React UI | User interaction and screen rendering |
| Pods Context | Application state and pod operations |
| Local Storage | Persisted demo pods, profiles, carts, and receipts |
| Express API | Server-side routing and API boundaries |
| Catalogue Service | Provider selection, catalogue retrieval, and fallback |
| Gemini Matcher | Natural-language matching and structured recommendations |
| Validation Layer | Input sanitization and recommendation grounding |
| MCP Adapter | Read-only Swiggy restaurant and menu discovery architecture |
| Seed Provider | Reliable local demonstration catalogue |

---

## AI-Powered Smart Match

Smart Match is designed to reduce the effort required to discover a compatible pod or restaurant.

A student can submit a natural-language request such as:

> Find vegetarian food options under ₹200 per person for a group of four around dinner time.

The backend processes the request and prepares a candidate context containing available restaurants, eligible pods, budget constraints, menu information, and pickup preferences.

### Matching workflow

```mermaid
flowchart TD
    A["Natural-language request"] --> B["POST /api/match"]
    B --> C["Sanitize and validate input"]
    C --> D["Retrieve catalogue and eligible pods"]
    D --> E{"Gemini available?"}
    E -->|Yes| F["Generate structured recommendations"]
    E -->|No| G["Rule-based matching"]
    F --> H["Validate IDs and ground recommendations"]
    G --> I["Rule-based results"]
    H --> J["Structured match response"]
    I --> J
    J --> K["Display matches and explanations"]
```

### Gemini integration

The backend uses the official Google GenAI JavaScript/TypeScript SDK through `@google/genai`.

The implementation:
- Sends a structured candidate context.
- Uses the `gemini-helium` model identifier configured in the project.
- Requests structured matching output.
- Restricts recommendations to supplied candidate IDs.
- Validates returned restaurant, pod, and menu-item references.
- Uses a deterministic fallback if Gemini is unavailable.

**Important:** Gemini assists with matching. It does not independently establish real-world restaurant availability or validate actual student demand.

---

## Swiggy MCP Integration Architecture

Campus Pods includes a provider-based architecture for future Swiggy Food MCP integration.

The adapter is designed around the official endpoint:

`https://mcp.swiggy.com/food`

### Intended integration capabilities

Read-only discovery tools:
- `search_restaurants`
- `get_restaurant_menu`
- `search_menu`

The adapter includes:
- Streamable HTTP JSON-RPC communication.
- JSON and Server-Sent Events response parsing.
- Bearer-token authentication.
- Configurable request timeout.
- Endpoint validation.
- Restaurant and menu payload normalization.
- Provider error handling.
- Seed catalogue fallback.

### Provider selection

```mermaid
flowchart TD
    A["Frontend catalogue request"] --> B["Express catalogue API"]
    B --> C["Catalogue Provider Factory"]
    C --> D{"MCP credentials and location configured?"}
    D -->|No| E["Seed Catalogue Provider"]
    D -->|Yes| F["Swiggy MCP Adapter"]
    F --> G{"Request successful?"}
    G -->|Yes| H["Normalize MCP response"]
    G -->|No| E
    E --> I["Return demo catalogue"]
    H --> J["Return normalized restaurant data"]
    I --> K["Frontend"]
    J --> K
```

**Current integration status:** The MCP adapter is implemented architecturally but is not live-connected in the deployed demonstration. Authorised Swiggy credentials and location configuration are not available. The deployed prototype uses demo catalogue data.

The current implementation is read-only. It does not place orders, process payments, or trigger real delivery operations.

---

## Technology Stack

| Category | Technology | Purpose |
|---|---|---|
| Frontend | React 19 | Component-based UI |
| Language | TypeScript | Type safety |
| Build tool | Vite 8 | Development and production builds |
| Styling | Tailwind CSS 4 | Responsive styling |
| Icons | Lucide React | Interface icons |
| Backend | Node.js | Server runtime |
| API framework | Express 4 | REST API |
| AI SDK | Google GenAI SDK | Gemini integration |
| AI model | Gemini | Smart Match recommendations |
| Local persistence | Browser Local Storage | Demo state persistence |
| Catalogue integration | Swiggy Food MCP adapter | Read-only discovery architecture |
| Development runtime | tsx | TypeScript server execution |

---

## Data and State Management

The current prototype uses browser Local Storage rather than a shared production database.

The application manages:
- Student demo profiles.
- Pods and membership.
- Restaurant and menu references.
- Shared cart items.
- Individual contribution breakdowns.
- Simulated receipts.
- Simulated receipt lifecycle stages.

### Data reliability measures

The storage implementation includes:
- Schema-versioned state.
- Backward-compatible migrations.
- Input sanitization.
- Duplicate record protection.
- Invalid record recovery.
- Cart and membership consistency checks.
- Receipt snapshot preservation.

The current schema version is 3.

These measures make the browser-based demonstration more resilient, but Local Storage is not a substitute for a server-side transactional database in production.

---

## Business Model and Feasibility

Campus Pods is intended to create value by making compatible demand easier to discover and aggregate.

### Potential value for students

- Easier discovery of shared ordering opportunities.
- More transparent cost allocation.
- Less manual coordination.
- Access to compatible ordering groups.
- Potential reduction in per-person ordering friction where actual order economics support it.

### Potential value for Swiggy

- Additional completed orders from previously fragmented demand.
- More engagement among campus users.
- Increased opportunities for repeat ordering.
- Better discovery of shared demand patterns.
- A potential acquisition and retention channel among student communities.

### Measuring incrementality

A key distinction is necessary:

Not every participant in a pod represents an additional Swiggy order.

A student who would have ordered individually may simply shift into a shared order.

Therefore, the business model distinguishes:

- **Incremental participation:** Demand that results in an order that otherwise would not have happened.
- **Shifted participation:** Existing individual demand that moves into a shared order.

For a scenario model:

Let:

- `N` = eligible student population.
- `A` = activation rate.
- `F` = average pods joined per active student per month.
- `C` = pod completion rate.
- `I` = incremental participation share.

Then:

\[
P = N \times A \times F \times C
\]

\[
\text{Incremental participations} = P \times I
\]

\[
\text{Shifted participations} = P \times (1-I)
\]

An illustrative contribution model is:

\[
\text{Net contribution} =
(\text{Incremental} \times m)
-
(\text{Shifted} \times \Delta)
\]

Where `m` represents contribution margin per incremental participation and `Δ` represents the cannibalisation cost associated with shifted demand.

All scenario inputs require validation. This is a planning model, not a revenue forecast.

---

## Potential Business Impact

The product's potential impact should be measured rather than assumed.

| Stakeholder | Potential impact | Measurement |
|---|---|---|
| Students | Easier group discovery | Pod discovery-to-join conversion |
| Students | Transparent contributions | Bill-split accuracy and satisfaction |
| Restaurants | Consolidated demand opportunities | Completed pod orders |
| Swiggy | Incremental transactions | Incremental completed orders |
| Swiggy | User retention | 7-day and 30-day repeat behaviour |
| Campus operations | More organised pickup | On-time pickup and congestion incidents |

### Key performance indicators

1. Pod creation rate.
2. Pod join rate.
3. Pod fill rate.
4. Pod completion rate.
5. Incremental completed participations.
6. Incremental share of completed demand.
7. Average order value.
8. Repeat participation.
9. On-time fulfilment.
10. Net contribution.
11. Student satisfaction.

The North Star metric is:

**Incremental completed student participations per eligible student per month.**

This metric focuses on genuine additional demand rather than total pod activity alone.

---

## Pilot and Execution Strategy

### Phase 1 — Controlled campus pilot

Proposed starting location: Adamas University, Barasat.

Pilot structure:
- Invited student cohort.
- One approved pickup location.
- A limited set of restaurant partners.
- Defined ordering windows.
- Clear participation and cancellation rules.

### Phase 2 — Measure actual behaviour

Collect baseline data from the pilot cohort and a comparison group.

Measure changes in ordering behaviour, completed orders, repeat participation, fulfilment time, and economics.

The incremental effect can be estimated using:

\[
\text{Incremental effect}
=
\text{Change in pilot cohort}
-
\text{Change in comparison group}
\]

### Phase 3 — Decide whether to scale

Proposed pilot decision thresholds:

| Metric | Proposed threshold |
|---|---:|
| Pod completion | ≥ 60% |
| Incremental share | ≥ 40% |
| On-time fulfilment | ≥ 90% |
| Net contribution | ≥ 0 |

These are proposed management thresholds, not existing Swiggy benchmarks.

### Key risks and mitigations

| Risk | Mitigation |
|---|---|
| Insufficient pod participation | Fixed ordering windows and controlled cohort |
| Demand is not incremental | Baseline and comparison-group analysis |
| Pickup congestion | Staggered collection windows |
| Trust and privacy concerns | Verified campus identity and data minimisation |
| Excessive incentives | Spending caps and contribution tracking |
| Operational delays | Clear cut-off times and fulfilment monitoring |

---

## Security and Reliability

The implementation includes several safeguards:

- Gemini credentials remain server-side.
- MCP credentials are read from server environment variables.
- The MCP adapter restricts allowed tools to read-only discovery operations.
- MCP endpoints are validated before requests.
- API request payloads are sanitized.
- Recommendation IDs are checked against available candidates.
- Error responses avoid exposing internal stack traces.
- Catalogue failures can fall back to seeded data.
- Local Storage records are validated and migrated.

These are prototype-level safeguards. A production deployment would require stronger identity, access control, persistence, monitoring, abuse prevention, and operational security.

---

## Current Implementation Status

Transparency about implementation status is essential.

| Capability | Status |
|---|---|
| Responsive React application | Implemented |
| Discover and Create Pod | Implemented |
| Join and manage pods | Implemented |
| Shared cart | Implemented |
| Bill-splitting calculations | Implemented |
| Gemini Smart Match | Implemented, with rule-based fallback |
| Seed restaurant catalogue | Implemented |
| Swiggy MCP adapter | Architecturally implemented, not live-connected |
| Live Swiggy restaurant data | Not connected |
| Real student identity verification | Not implemented |
| Shared server-side database | Not implemented |
| Real payment processing | Not implemented |
| Real Swiggy order placement | Not implemented |
| Live delivery tracking | Not implemented |
| Simulated receipt and tracking | Implemented |

The live demo demonstrates the product experience using simulated restaurant data, student personas, shared carts, receipts, and order lifecycle stages.

It is a functional product prototype, not a live Swiggy ordering service.

---

## Getting Started

### Prerequisites

- Node.js (compatible with the Vite version in the project).
- npm.
- A Google Gemini API key for AI-powered matching.

### 1. Clone the repository

```bash
git clone https://github.com/nisatsama/swiggy-campus-pods.git
cd swiggy-campus-pods
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

```env
GEMINI_API_KEY=your_gemini_api_key

PORT=3000
```

The Gemini key is optional for running the application because Smart Match includes a rule-based fallback.

### 4. Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 5. Build for production

```bash
npm run build
```

The Express server serves the production build when started with `NODE_ENV=production`.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Express server port; defaults to 3000. |
| `GEMINI_API_KEY` | No | Server-side Gemini API key. Without it, rule-based matching is used. |
| `SWIGGY_MCP_ACCESS_TOKEN` | No | Authorised Swiggy Food MCP bearer token. |
| `SWIGGY_MCP_URL` | No | MCP endpoint; defaults to the official Swiggy Food MCP endpoint. |
| `SWIGGY_MCP_ADDRESS_ID` | No | Configured delivery address identifier. |
| `SWIGGY_MCP_LATITUDE` | No | Delivery location latitude. |
| `SWIGGY_MCP_LONGITUDE` | No | Delivery location longitude. |
| `SWIGGY_MCP_TIMEOUT_MS` | No | MCP request timeout; defaults to 8000 ms. |

Never commit `.env` files, API keys, access tokens, or other credentials.

For MCP discovery, an authorised token and a configured location are both required. The deployed demo does not currently use live Swiggy credentials.

---

## Project Structure

```text
swiggy-campus-pods/
│
├── server/
│   ├── catalog/
│   │   ├── providerFactory.ts
│   │   ├── seedProvider.ts
│   │   ├── swiggyMcpAdapter.ts
│   │   ├── normalizer.ts
│   │   └── types.ts
│   │
│   └── match/
│       ├── matcher.ts
│       └── geminiMatcher.ts
│
├── src/
│   ├── components/
│   │   ├── ErrorBoundary.tsx
│   │   └── ...
│   │
│   ├── context/
│   │   └── PodsContext.tsx
│   │
│   ├── data/
│   │   └── seedData.ts
│   │
│   ├── screens/
│   │   ├── DiscoverScreen.tsx
│   │   ├── CreatePodScreen.tsx
│   │   ├── PodDetailScreen.tsx
│   │   ├── RestaurantsScreen.tsx
│   │   ├── MenuCartScreen.tsx
│   │   ├── SplitBreakdownScreen.tsx
│   │   ├── MyPodsScreen.tsx
│   │   └── InsightsScreen.tsx
│   │
│   ├── utils/
│   │   ├── calculations.ts
│   │   └── storage.ts
│   │
│   ├── App.tsx
│   └── types.ts
│
├── server.ts
├── vite.config.ts
├── package.json
└── README.md
```

*This is a high-level representation of the main application modules, not an exhaustive file listing.*

---

## Limitations and Future Roadmap

Campus Pods is currently a demonstration prototype. The following capabilities would be needed before a real campus launch.

### Near-term improvements

- Obtain authorised Swiggy MCP access.
- Connect real restaurant and menu discovery.
- Introduce real student identity verification.
- Replace browser-only state with a shared backend database.
- Implement transactional pod membership and cart updates.
- Add payment collection and settlement through an approved payment flow.
- Connect actual order placement and fulfilment.
- Add real-time order and pickup status updates.

### Production architecture opportunities

A production-ready implementation could introduce:

- PostgreSQL for persistent application data.
- Redis for caching, sessions, and short-lived coordination state.
- WebSockets or server-sent events for live pod updates.
- Transactional order and payment workflows.
- Role-based access control.
- Observability, audit logs, and rate limiting.
- Analytics for incrementality and retention measurement.

These are future engineering directions, not current capabilities.

---

## Conclusion

Campus Pods explores a problem that sits before conventional group ordering: **discovering the people with whom an order could be shared.**

By combining campus-oriented discovery, AI-assisted matching, collaborative carts, and transparent cost allocation, the concept aims to make fragmented food demand easier to coordinate.

Its potential value to Swiggy depends on a critical question:

**Can discovering compatible campus demand create genuinely incremental completed orders while maintaining positive unit economics and reliable fulfilment?**

The prototype demonstrates the proposed user experience and technical direction. A controlled campus pilot, authorised platform integration, and measured business outcomes would determine whether the concept is commercially viable.

**Start with one campus. Measure genuine incremental demand. Scale only when the economics and operations work.**

---

## Project Links

<p align="center">
  **Live Prototype**

  https://swiggy-campus-pods.ai.studio/

  **GitHub Repository**

  https://github.com/nisatsama/swiggy-campus-pods
</p>

---

*Built as a product and business-case prototype for Swiggy Food for Thought 2.0.*
