# Architecture adapters

An adapter declares a finite alphabet and domain, a reference law, parameters, activations, readout and allowed interventions. See `src/platform/adapter.ts`. Reject unsupported inputs and represent unavailable operations explicitly. Keep a measured row separate from a constructed forward pass.

* `paper0.ts` enumerates integer pairs on a fixed anchor. The affine margin and ReLU reproduce a target-event boundary. Only the aggregate comparisons concern the historical 784–128–10 classifier.
* `temporalAtlas.ts` computes the prefix one-hot state, conjunction cells, two held registers and the ideal local channel. Its two binary feature groups belong to successive presentation times. Suffix profiles count distinct required codes at that cut. The graph bundles all signed inputs from each feature group.
* `routes.ts` evaluates the query row of the three-token width-nine Transformer using the weights in Paper B S2. Both route tokens and the query take part in normalisation. The query detector is zero. The separate heads select positions and the merged head sums evidence. A subsequent binary decision can discard the count. The fingerprint engine works at separately specified analytical sites.
* `recoveryFingerprint.ts` uses exact integer comparisons for rational patches. Four route classes have multiplicities 49, 7, 7 and 1. Each matrix block has the product of its source and base multiplicities. Replacing A means taking A from the source and B from the base. The best decoder maximises successes independently on each observed pair of site values.
* `causalKnowledge.ts` groups seven finite models by the answers visible to a policy. Its classes depend on the specified probes. They cannot certify completeness beyond those models.

To add a lab, implement pure evaluation and a declared finite input bound, add a typed control in the view, use `useParam` and include its key in the URL filter. Provide an accessible text equivalent for each plot and a numerical reference test. Add a versioned schema and a citation for any further observation.
