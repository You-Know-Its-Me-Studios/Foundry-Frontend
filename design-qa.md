# Foundry Visual QA

Source: `references/Foundry-reference.png`, 1484 x 1060. Comparison: `screenshots/reference-comparison-final.png`, source left and implementation right, captured after local Anton and Inter load. `screenshots/heading-before-after.png` records the heading correction. `screenshots/responsive-heading-review.jpg` compares 375, 768, 1280 and 1440 px.

The warm dark surfaces, warm white type, orange actions, condensed display font, thin dividers, square geometry, asymmetric hero and project/person grouping retain the selected direction. The original hero height and artwork crop were corrected during the first implementation. More interline clearance now separates the j dot from the line above. Container-relative sizing and removal of a stale maximum width prevent tablet/desktop orphan lines. The headline is three intentional lines at all four reviewed widths.

The follow-up added readable professional histories and editable record groups without changing the site identity. Public availability has one working window. Long category/preference labels wrap, selected values can be removed by keyboard, mobile filters have a modal panel, and offer actions are separated vertically. Screenshots across public, workspace, recruitment, messages and editor screens were inspected alongside the route/copy inventory in `qa/interface-review.json`.

No unresolved P0/P1/P2 visual finding remains in this phase. Six generated software previews have since been inspected individually and in the rendered card/detail frames at desktop and mobile widths. All show different products with uncropped content; the sample caption sits below detail images, while category badges retain their original card overlay. The expanded discipline/stage/recruitment controls were subsequently captured at 375, 768, 1280 and 1440 px. Long chips wrap, option lists scroll within bounds, the flexibility checkbox aligns with its label, and empty results offer a working reset.

final result: passed
