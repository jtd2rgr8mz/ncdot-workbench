// Check 4 input (run 15 Dec 2026 ~05:00 UTC, built-in browser, tab at gis11): the workbench 1.9.4 fetchNetwork queries,
// reproduced exactly (07_graph_source_2.js: carriageway "main" with maxAllowableOffset 5, incident point by pointAt,
// box of TRIES[0] 15840 ft / TRIES[1] 31680 ft, classes 1,2,3,80,81,82 then 4, devices filtered Encoder|DMS, bridges)
// for all ten scenarios and both tries; plus every interstate piece (RouteClass 1) with the carriageway query's fields
// and generalisation, so the store can answer the "main" query too. Output gzip+base64 with SHA-256, read out in chunks.
// The script text is as sent in the thread transcript of 15 Dec (window.L10); its queries are the ones listed above.
