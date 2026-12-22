# 03: Finish the Topic Run metadata card layout

**What to build:** The rest of the Topic Run metadata card adopts the Similarity Run card layout: the coherence chart and the hyperparameters each get their own Badge-headed section, and the card stops rendering itself as a nested Card with an optional header. It becomes a plain divided region with a region label, and its sidebar caller renders it directly. Hyperparameter value rendering does not change.

**Blocked by:** 02 (the card's first section is restructured there)

**Status:** done

- [x] The coherence chart sits in a section headed "Coherence".
- [x] Hyperparameters sit in a section headed "Hyperparameters" with unchanged value rendering.
- [x] The card is a plain divided region labelled "Topic Run metadata"; the Card wrapper, Card header and `hideHeader` prop are gone.
- [x] The sidebar caller renders the card without the removed prop.
- [x] The Topics page test covers the new sections; typecheck and the Topics test suite pass.
