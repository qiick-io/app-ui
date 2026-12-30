# AI transparency

<!-- Fleet convention F40, for a product with AI features. Replace the placeholders and review this page whenever an AI feature or provider changes. -->

How <Product> uses AI, so that operators can meet the transparency obligations of the EU AI Act (Regulation (EU) 2024/1689, Art. 50) and tell their users. <Product> ships no model of its own: the operator chooses and configures the provider, and every AI feature is off until they do.

## AI features

| Feature                  | What it does                                         | Who sees the output         | Human in the loop                                    | Risk category (maintainer's assessment)                    |
| ------------------------ | ---------------------------------------------------- | --------------------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| <!-- assistant panel --> | <!-- answers questions about the user's own data --> | <!-- the signed-in user --> | <!-- the user decides what to do with the answer --> | <!-- limited risk (Art. 50); not high-risk (Annex III) --> |

## Providers and data

| Provider (configured by the operator)   | What is sent                                          | Retained by the provider          | Configured with                      |
| --------------------------------------- | ----------------------------------------------------- | --------------------------------- | ------------------------------------ |
| <!-- e.g. the operator's AI gateway --> | <!-- the prompt and the records the feature reads --> | <!-- per the provider's terms --> | <!-- `AI_PROVIDER`, `AI_API_KEY` --> |

The privacy page (`docs/privacy.md`) lists the same destinations as processors.

## How users are told

The provider of an AI system has the duties of Art. 50(1) and (2); who that is for each feature (the maintainer, the model vendor, or the operator who builds on it) is recorded here: <!-- the maintainer's decision -->.

- **Interaction (Art. 50(1)):** every AI surface says that the user is talking to or reading from an AI system. The violet `ai` token set and the AI registry components carry that label in the UI; the label is the disclosure, not the colour.
- **Machine-readable marking (Art. 50(2)):** <!-- how generated text, images or audio are marked in a machine-readable, detectable way (metadata, a stored `is_ai_generated` flag exposed in exports and the API), or why the paragraph does not apply (assistive editing that does not substantially alter the input) -->.
- Generated text is never presented as written by a person and is never sent on the user's behalf without the user confirming it.

## Operator duties

The operator, as deployer, must:

- meet Art. 50(3) and (4) where they apply to their use: tell people exposed to emotion recognition or biometric categorisation, and disclose deep fakes and AI-generated text published to inform the public;
- choose a provider and a configuration that meet their own obligations, and record it in their records of processing;
- keep human review in place for any decision they base on AI output.

This page describes the product; it is not legal advice, and the operator's own use decides which duties apply.

Last reviewed: <YYYY-MM-DD>.
