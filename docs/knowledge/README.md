# KlimaKoIQ engineering knowledge base

The core product is an evolving, evidence-qualified engineering decision-support system, not an LLM trained on licensed books. Preserve deterministic numerical calculations and separate governing code from investigation guidance.

## Initial corpus and release

The private corpus audit on 2026-11-30 covers 43 distinct supplied text files: 41 core items and two supplementary ASHRAE climate-standard documents. The 5,226,294 words were indexed. The chapter locator found 79 anchored section/chapter boundaries and 77 candidate boundaries; 958 reading blocks remain unsegmented, plus 12 front-matter/unassigned units. 41 extracts are substantive but completeness is unverified, one is short and one is title-only. Counts do not measure comprehension or regulatory coverage. The private index and source files stay outside Git, and must be regenerated or retained by the maintainer.

## Review lifecycle

1. **Inventory** — record bibliographic identity, edition, SHA-256, source provenance and permitted use. Duplicate bytes are not another book. Request full authorized replacement for short/corrupt extracts.
2. **Segment** — confirm each TOC entry against body boundaries and appendix structure; retain unresolved text as unassigned blocks rather than inventing chapters. Do not count a heading as a reviewed chapter.
3. **Analyze** — read the chapter; produce original explanations of physical relationships, equations, assumptions, units, input coverage, scope, edge cases, and decision criteria. Explicitly record whether review covers an entire chapter or selected sections.
4. **Reconcile** — compare source editions, cross-check independent references and applicable code authority; track conflicts and supersession. Don't convert textbook recommendations into mandatory provisions.
5. **Implement** — create a stable method ID in method-register.json; attach original calculation code and evidence IDs to the existing dashboard, reports and exports. Hold results when required data are missing. Existing code and tests can be mapped, but not called newly validated unless executed.
6. **Validate** — add dimension checks, analytical cases, independent hand calculations, realistic weather cases, missing-data and boundary tests across CZ 0–8 and A/B/C. Require review for numerical rule changes. An EPW file alone is insufficient for complete Appendix G compliance, plant sizing, storm return periods, or lifecycle optimization.
7. **Release** — publish only derived notes, original algorithms, test cases, and permitted source identifiers. Store licensed extracts, detailed reading logs and search indexes privately. New chapters and newer editions enter the same pipeline without erasing historical provenance.

## Method records

The initial register contains six reviewed method groups, three mapped to existing regression-tested implementations, two with partial screening only, and one analyzed but not implemented. This is a scoped start, not a complete chapter review. The next priorities are complete Standard 90.1 Appendix G system-selection/control review; full Standard 169 source reconciliation; HVAC fundamentals and plant balance; envelope heat/moisture; natural ventilation and controls; time series and uncertainty. The full corpus remains in the private review queue.

### Required release invariants

- No unsupported climate-zone or code classification; preserve station identity and governing edition separately.
- No universal equipment preference without hourly weather evidence and the relevant project inputs.
- Every method has a source/section, review scope, interpretation, inputs, application, limits, code/test mapping and status.
- Missing or incomplete source material is never treated as verified.
- No automatic promotion of retrieved passages into production rules. No copied books or licensed tables committed to public GitHub.
- No automatic user-data uploads, model training or new paid service is needed for this offline workflow.

Run `node scripts/validate-knowledge.cjs` to validate registry structure and code/test pointers. This checks traceability, not scientific correctness. Review code and run the full regression suite before merging a new engineering method.
