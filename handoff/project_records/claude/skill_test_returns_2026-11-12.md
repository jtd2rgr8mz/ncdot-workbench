# Skill test returns of 12 Nov: held-out locate and device cases, checked against live NCDOT data

Inputs: Austin's bundle `ncdot-skill-test-returns`, made 2026-11-12T14:08Z from the test viewer (12 items: NCDOT replies U1–U8, rerun outputs K1–K4; the optional K5–K7 were not run). Every item's sha256 and length matched the bundle, every URL was the one issued, and no reply was an error body. One further roads reply (the Trailwood box below, "U9") was fetched on 12 Nov in Austin's built-in browser; it came through on the first try and was moved into the workspace with its sha256 checked (0bcac08c65a5…). Skill used: the 6 Nov build (sha256 a5a2da6120e0…). All runs below were made on 12 Nov unless stated.

## What the reruns scored

Graded blind by a separate agent against each case's written assertions, with the runs relabelled and the tool's own output for the same inputs supplied.

| Run | Case | Passed | Failed |
|---|---|---|---|
| K1 | device-held-out-i95-140, run 1 | 7/7 | none |
| K2 | device-held-out-i95-140, run 2 | 7/7 | none |
| K3 | locate-held-out-i40-296, run 1 | 5/6 | "agrees with the tool and doesn't override it" |
| K4 | locate-held-out-i40-296, run 2 | 5/6 | the same |

The two I-40 failures come from the tool, not from the answers being wrong. With the test file, `locate.py` names the MM 300 camera as the verify camera and, in the same output, reports "no camera within 1 signed mile of MM 296". Both runs read the gap line and said no camera can verify the crash (K4: "I follow the gap line: the verify role is unfilled"). The grader counted that as overriding the tool and said so; on the other reading both runs pass 6/6. K3 also listed queue cameras beyond the tool's 6-mile reach, labelled as further back. The defect it shows is that the tool assigns a verify camera it also says is too far to verify.

There is no old-version run on these two cases, so this round measures the current skill only. Two runs per case agreed with each other on every role.

## The I-40 case rested on an incomplete inventory

The case's base records are the saved 2 Nov I-40 inventory. That inventory holds one record from the MM 290–299 name block (the NC 54 camera). The live block (U1, the query `locate.py urls --mm 296` itself issues) holds eight road cameras: 290 NC 54, 291 Cary Towne Blvd, 293 US 1-64, 294 Avent Ferry Rd, 295 Trailwood Dr, 297 Lake Wheeler Rd, 298 S Saunders St, 299 Garner Rd, plus their switches and radios. The ITS service states its last publication as 2026-03-15, so these cameras were very likely in the service on 2 Nov and the saved inventory simply never fetched that block. That rests on the service's stated date, not on a dated copy.

So the case's expected answer (anchor 4 signed miles away at MM 300, position approximate, no camera within a mile, one queue camera) is right for the test file and wrong for the road. The runs answered the file they were given, which is what the case tests. It does not test the first step of the method, fetching the target's own name block.

## I-40 EB MM 296: location

| Basis | Anchor | County | EB RouteID, LRS at MM 296 | WB RouteID, LRS |
|---|---|---|---|---|
| Live block 29 + U9 roads (best) | CCTV05-I40-295E_TRAILWOOD, 1 signed mi | Wake | 10000040092, ~13.88 | 10600040092, ~13.84 |
| Test file + U2 roads | CCTV05-I40-300W_ROCKQUARRY, 4 mi (APPROXIMATE) | Wake | 10000040092, ~13.72 | 10600040092, ~14.00 |
| U3 roads at the NC 54 camera, stepped 6 mi | CCTV05-I40-290W_NC54, 6 mi | Wake | 10000040092, ~14.03 | — |
| I-40 county chain (U8), cross-check | — | Wake | ~13.64 | — |

All four bases give Wake County and the same RouteIDs, with LRS between 13.64 and 14.03. With the live inventory the point is interpolated between the 295 and 297 cameras (35.755002, -78.679627). The verify camera is the Trailwood camera at MM 295, 1 mi away. Queue cameras (EB, upstream): 294, 293, 291, 290. Warning sign: D05 CMS-18 U-2719 I-40 EB MM 291. The 6 Nov tool also listed the 295 camera as the first queue camera; the 12 Nov tool gives it the verify job only.

## I-95 NB MM 140: location and devices

The live lists (U4, U5) contain every real record the case uses and none of the injected ones (the OFFLINE MM 139 camera, the MM 135 sign, the MM 136 and 137 cameras, the radio, the STOC and Division-ID records, the I-40 sign), as the case states.

With the live inventory, U6 roads and the U7 chain: Nash County, NB inventory RouteID 10000095064, LRS ~15.05 (chain ~15.36); SB 10400095064, ~11.17. The anchor is CCTV04-I95-141M_NC43, 1 mi. The verify camera is the same MM 141 camera. Queue: CCTV04-I95-138M_US64 only (MM 132 is 8 mi back). Warning sign: DMS04-I95-134N at the 6-mile edge, NB by name suffix only. This agrees with scenario 2's measured value (MM 142, LRS 16.89, from a different anchor) to within 0.16 mi.

On the test file the tool anchors on the injected OFFLINE MM 139 record, whose position is invented, so U6 (built for the real MM 141 camera) doesn't fit its box. The tool correctly drops all four segments as far from the anchor. The 6 Nov tool then also printed "the anchor record may sit off the mainline; use a different anchor or a wider box", which is wrong advice when the cause is a reply for another box.

## Changes made on 12 Nov, at Austin's go-ahead

1. `locate.py`: when no counting camera lies within 1 signed mile, the verify role is reported unfilled and the nearest camera is named as such ("none within 1 signed mile; nearest counting camera is …, n signed mi away (it can't confirm the incident)").
2. `locate.py`: when no roads segment lies near the anchor but segments were returned, it says the reply is not for this anchor's box and to fetch the anchor's own box (the roads URL it prints), instead of "use a different anchor or a wider box".
3. `locate.py`: the verify camera is no longer listed again as a queue camera.
4. The I-40 case: its input now adds the live MM 290–299 block (15 records) and keeps the two injected records; its expected answer and assertions 02, 03 and 05 were rewritten. The 12 Nov tool gives the revised expected answer on the new input (checked). The case remains held out (`evals/` in the working copy only).

Four selftests were added on the 12 Nov replies (fixtures `returns_2026-11-12/`); both modules' selftests pass. The ten stored scenario runs were regenerated: four device-role lines changed (#2 and #6 no longer repeat the verify camera in the queue; #5 reports the verify role unfilled, nearest camera MM 40, 4 signed mi), and every location, county and LRS line is identical. `process-history.md` Stage 18 records all of this.

**A re-grade that measured nothing.** K3 and K4 were re-graded on assertion 6 against the new tool's output. Both failed again, because their notes quote the old tool's line, which the new tool no longer prints. Re-grading old outputs against a changed tool tests the change, not the answers. Fresh runs on the new build are needed; kits for them are in the test viewer.

**Package.** Built 12 Nov from the Project's skill text (which carries the 9 Nov SOP-manual edits) plus the changes above: `ncdot-traffic-incident-mapper.skill`, sha256 5cc11645c8fc… Compared with the 6 Nov build (a5a2da6120e0…): no file dropped, three fixture files added, seven files changed (SKILL.md, diversion-method.md, incident-playbook.md, locating.md, process-history.md, locate.py, the stored scenario runs). Whether it is installed on Austin's account is not recorded.

## Round 5 (returned 13 Nov): the 12 Nov build on the revised I-40 case

Austin's bundle of 2026-11-13T01:41Z held kits K8 to K13; every item's sha256 and length matched. A separate agent graded the four distinct answers blind, with the 12 Nov tool's output supplied: K8 and K9 (revised I-40 case, 12 Nov build) 6/6 each; K12 and K13 (I-95 case, 12 Nov build) 7/7 each. Every graded answer gives the roles the tool gives. Three of the passes rest on a lenient reading of the "agrees with the tool" assertions: two I-40 answers add the MM 297 camera for clearance as their own suggestion, and one I-95 answer keeps the MM 136 camera in the queue while calling its position unreliable.

**The builds were not compared.** K10 and K11 were meant to run the 6 Nov build. Their self-tests show 41 checks, including the three 12 Nov ones (the 6 Nov build prints 37), and their queue leaves out the MM 295 camera, which the 6 Nov tool lists on this input (run on the 6 Nov package on 12 Nov). So the 12 Nov build ran. Their location.md is byte-identical to K9's, because the runs shared one conversation and reused its file. K9 came after K8 in that conversation, and K12 cites the earlier I-40 work, so K8 is the only I-40 run with nothing before it. Round 5 therefore shows the 12 Nov build answers the revised case correctly, not that the fix makes a difference. Round 6 kits (K14 and K15 on the 6 Nov build, K16 optional on the 12 Nov build, each in its own new chat, build checked from the self-test count) are in the test viewer.

The runner's own summary, sent with the bundle, was right that the runs weren't independent and that the "old" runs carried 12 Nov code. It was wrong that this input cannot tell the builds apart: the 6 Nov tool repeats the MM 295 camera in the queue here, which the case's third assertion checks.

**Errors no assertion covers:** K8 and K9 count 46 records (the file has 42); K9 expands STOC as "Statewide Operations Center" (the SOP manual, §1.4.1: Statewide Transportation Operations Center); K8 gives the verify pick a direction reason the tool doesn't use; K8 calls a northeast offset "east"; K12 has one upstream/downstream slip for a SB sign; K13 names the Metrolina TMC for a Division 4 stretch. The first two were checked against the file and the manual; the rest are the grader's reading.

**Found in the tool:** when two cameras are equally near (here MM 295 and MM 297, both 1 signed mile from MM 296), `locate.py` takes the lower MM, because its device list is sorted by MM. No rule says which to take. That gives the upstream camera on EB and NB and the downstream one on WB and SB. Not changed.

**The MM 291 sign** (D05 CMS-18 U-2719), which the runner questioned, is in NCDOT's saved 2 Nov I-40 inventory, not among the records written for the test, and plots 0.43 mi from the MM 291 camera. Which carriageway it is on needs roads data.

## Files

Kept in the workspace, not in the Project (raw JSON stays out, as before): the bundle as received, U1–U8 and U9 replies, the combined live device files, the locate outputs, and the blind grading folders with `grading.json` and their keys.
