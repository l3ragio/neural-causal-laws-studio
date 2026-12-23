# Neural Causal Laws Studio

Can a system classify every item correctly and still give the wrong answer about its past? Can two attention circuits agree on all 64 inputs yet respond differently to an intervention? These laboratories make the questions executable.

[Open the Studio](https://l3ragio.github.io/neural-causal-laws-studio/) · [Scientific essay](https://l3ragio.github.io/posts/when-causes-become-consequences/) · [Release](https://github.com/l3ragio/neural-causal-laws-studio/releases/tag/v1.0.0)

## Start with a question

| Laboratory | Try this | Evidence |
|---|---|---|
| [FFNN / MNIST](https://l3ragio.github.io/neural-causal-laws-studio/?lab=ffnn&target=7) | Hold the first pixel at 152 and raise the second from 0 to 1. Compare target 7 with target 5. | Exact evaluation of a two-pixel reference and published aggregate comparisons |
| [Recurrent](https://l3ragio.github.io/neural-causal-laws-studio/?lab=rnn&law=10) | Switch from the recalled digit to the error bit. Watch two profiles collapse into one. | Constructed ReLU circuit and a separately labelled historical record |
| [Transformer](https://l3ragio.github.io/neural-causal-laws-studio/?lab=transformer) | Compare a 45° projection with the oblique preset. The totals agree. Click cells to see the differing errors. | Three-token attention construction and exact integer counterfactual enumeration |
| [Atlas](https://l3ragio.github.io/neural-causal-laws-studio/?lab=atlas) | Change a truth cell. Inspect the prime terms and the response rows across a time cut. | All 65,808 Boolean functions on two through four binary properties |
| [Foundations](https://l3ragio.github.io/neural-causal-laws-studio/?lab=foundations) | Add the carrier to the observed outputs. Which models remain indistinguishable? | Constructed finite mechanisms and exact observation classes |

All calculations run in the browser. No inference server, uploaded input, tracking, dataset download or pretrained model is needed. **Copy link** preserves the controls. **Save results** downloads a JSON reading of the displayed experiment. The URL describes the inputs and includes no patient, customer or participant data. Do not put sensitive data into query strings.

The FFNN laboratory shows the 784 → 128 → 10 topology and highlights the connections for a chosen unit. Its ReLU reference and bit-by-bit Boolean circuit compute the same target event on the two-pixel slice. The recurrent laboratory lets you follow either history through all five steps with the shared recurrent connections visible. The Transformer laboratory exposes the selected head’s query–key scores, softmax weights, value products and residual write. Select a unit or jump to its layer to inspect its inputs and output.

**Search the Boolean inputs** enumerates the declared finite domain at each exact distance from the reference input. The FFNN view counts bit flips in two intensity bytes or changes to whole pixel values. The RNN view compares property bits, local digits and final recall. The Transformer view compares the six route facts, route identity and the final verdict. A result loads its configuration into the image and Boolean views where applicable.

The FFNN laboratory shows its exact MNIST test anchor at index 2450 and the linked two-pixel controls. The RNN laboratory displays two sequences of real MNIST digits using a declared corner-pixel encoding of the constructed Boolean properties. The six display samples have their own CC BY-SA 3.0 attribution in the [data notices](public/NOTICE.txt).

**Set up a pixel search** selects image positions, reference intensities and the exact number of changed pixels. The published option evaluates the two-pixel target law. The constructed option compares up to six displayed pixel values with MNIST prototypes using squared Euclidean distance. The result table shows counts per outcome, with before-and-after images for individual variants. The shared link preserves the setup so the recipient can run it again.

Click an image to inspect a pixel. Marked pixels have independent search levels, a reference value and a manual preview. The constructed classifier can start from any of the six included digits. Select a count in the results table to open the corresponding class and distance.

## Quick start

Use Node.js 22.12.0 and Python 3.13.1. From a clean checkout run

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm run typecheck
npm test
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open the root of the local server in a modern browser. A static HTTP server is needed to read the historical observations. The built frontend uses only relative asset paths. No environment file is required. The exact dependency graph is in `package-lock.json`.

## Verify the mathematics

```sh
cd verifiers
python -B -m unittest -v test_atlas test_integrity
python -B atlas.py
python -B independent.py
python -B integrity.py
```

Run Python with assertions enabled. The first enumerator writes three compressed CSVs. The independent program checks every field using a separate construction. Inputs are in lexicographic bit order and bit zero of a law ID gives the output on the all-zero input. The negative cubes returned by `primes` must be complemented with `clause` to get the corresponding necessary clauses. The example in `integrity.py` checks both correctness and equality on matched histories. The colour assignment routine applies to one time cut with complete observations on the declared admissible domain.

## Interpretation and citation

The public implementation adapts the original Studio's feedforward adapter, temporal circuit and atlas, observer comparisons and recovery fingerprint engine. The architecture-specific views use public constructions and aggregate evidence. No private services or training workflows are included. [Adapter guide](docs/ADAPTERS.md) · [Data definitions](docs/EVIDENCE.md) · [Citation file](CITATION.cff).

Read the preprints on [feedforward laws](https://doi.org/10.5281/zenodo.25536339), [recurrent memory](https://doi.org/10.5281/zenodo.25536403) and [Transformer interventions](https://doi.org/10.5281/zenodo.25536466). They are preprints. The finite counts describe functions, not a population distribution over trained networks. Historical procedural blindness remains unresolved under `BLIND_INTEGRITY_PENDING`.

Original software is [Apache-2.0](LICENSE). Original prose, scientific illustrations and authorised aggregate data are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute Davide Bragetti and the relevant preprint when reusing them. See [third-party and dataset notices](public/NOTICE.txt).
