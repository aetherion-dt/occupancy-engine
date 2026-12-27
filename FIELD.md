# Checking a presence estimate against other offices

Open [Other offices](room.html?lang=en#fieldStudy) to switch rooms, metrics and source. Each model is evaluated on the same timestamps at that site. The light baseline assigns the closer of two training means. This binary baseline differs from the four-channel count model in the one-day replay.

## Measurements and attribution

* S. P. Melgaard et al. (2024), [Six offices at Aalborg University](https://doi.org/10.5281/zenodo.10673763). Use the semicolon-delimited file `dataset__2023_02_27__2023_12_31.csv`. The reference is the camera count. The room active status is a building control signal with persistence, not a count of people.
* L. Candanedo (2016), [Occupancy Detection](https://doi.org/10.24432/C5X01N), UCI Machine Learning Repository. Use `datatraining.txt` and the later `datatest2.txt`. Photographs provide binary labels only. The other test file predates training.

Both datasets are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The browser reads recomputed statistics. Preserve the original input bytes for the checksum checks and keep the derived interval file outside the web root. Use a local directory containing the three files.

```sh
node --test field.test.js
node field-check.js "$DATA" "$WORK/development.json"
node field-check.js "$DATA" "$WORK/intervals.json" --final
node field-summary.js "$WORK/intervals.json" > "$WORK/field-data.js"
cmp field-data.js "$WORK/field-data.js"
```

## How to read the comparison

Monday through Friday, 08:00 inclusive to 18:00 exclusive, in the recorded local clock. Holidays are retained. For Belgium, round :59 to the nearest minute. For Denmark, keep the local date and compare absolute instants for the five-minute cadence. A missing light or CO₂ reading or a break in sampling resets a 15-minute history. Missing labels never stand for vacancy. Samples with incomplete required inputs are withheld from every model at that site.

Train on Danish rooms A–E from 27 February through July 2023 (38,881 labelled rows). Compare candidates in August and September in A–E. Evaluate October through December in all six offices. F is unseen in both fitting and development. In Belgium, train on 4–10 February 2015 (1,894 rows) and evaluate on 11–18 February. The transfer row applies the Belgian environmental tree unchanged to Danish intervals.

The class-balanced tree uses light and CO₂ levels, their 15-minute changes and a five-minute CO₂ change. Danish controls add the light switch, room activity and a recent change in activity. Maximum depth is five with at least 35 rows per leaf. A weighted vote of 0.5 or more indicates presence. Votes are not probabilities. Counts are an exploratory secondary estimate from cumulative trees, with the training class balance restored before determining the median.

| Evaluation | Scored | Light baseline | Activity alone | Light + CO₂ | With controls |
|---|---:|---:|---:|---:|---:|
| Aalborg, six offices | 21,014 | 79.0% | 85.4% | 78.8% | 86.7% |
| Aalborg F | 3,564 | 64.2% | 78.8% | 76.8% | 81.3% |
| Belgian office | 2,657 | 96.4% | — | 87.0% | — |

Balanced accuracy averages recall for occupied and vacant intervals. Danish totals pool timestamps across rooms. Of 46,800 intervals, 25,397 lack a reference and 389 more lack inputs. This uneven coverage matters, especially in B. Intervals from the same day are correlated. These numbers describe the observed windows only.

The Danish tree with controls misses 317 occupied samples and falsely flags 2,818 empty samples. Activity alone misses only 99 but falsely flags 3,466. A lower overall error does not justify automatically turning off lights. Mean absolute count error moves from 0.538 to 0.473 people per sample overall, and from 1.006 to 0.694 on occupied intervals. Count error rises in B, E and F. In Belgium the two-sensor classifier loses to the light baseline. Keep the site-specific comparisons visible.
